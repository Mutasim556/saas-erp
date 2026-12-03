<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\RepackingOrder;
use Modules\Grocery\Models\RepackingTemplate;
use Modules\Grocery\Services\RepackingService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RepackingController extends Controller
{
    public function __construct(
        protected RepackingService $repackingService
    ) {}

    protected function businessId(Request $request): int
    {
        return (int) ($request->session()->get('active_business_id')
            ?? $request->user()?->businesses()->value('businesses.id')
            ?? 1);
    }

    public function index(Request $request): Response
    {
        $businessId = $this->businessId($request);

        $perPage = in_array((int) $request->input('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->input('per_page', 10)
            : 10;

        $query = RepackingOrder::where('business_id', $businessId)
            ->with(['warehouse:id,name', 'template:id,name,code', 'creator:id,name'])
            ->withCount(['sourceLines', 'outputLines']);

        if ($status = $request->input('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        if ($warehouseId = $request->input('warehouse_id')) {
            $query->where('warehouse_id', $warehouseId);
        }

        if ($templateId = $request->input('template_id')) {
            $query->where('template_id', $templateId);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('repack_ref', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%")
                    ->orWhereHas('sourceLines.product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"))
                    ->orWhereHas('outputLines.product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            });
        }

        $orders = $query->orderByDesc('id')->paginate($perPage)->withQueryString();

        $all = RepackingOrder::where('business_id', $businessId);

        $kpis = [
            'total_orders' => (clone $all)->count(),
            'in_progress' => (clone $all)->where('status', 'in_progress')->count(),
            'pending_approval' => (clone $all)->whereIn('status', ['draft', 'pending_approval'])->count(),
            'completed_orders' => (clone $all)->where('status', 'posted')->count(),
            'finished_value' => round((float) (clone $all)->where('status', 'posted')->sum('total_finished_value'), 2),
            'waste_loss' => round((float) (clone $all)->where('status', 'posted')->sum('total_waste_loss'), 2),
        ];

        return Inertia::render('Grocery::Repacking/Index', [
            'orders' => $orders,
            'kpis' => $kpis,
            'warehouses' => Warehouse::where('business_id', $businessId)->select('id', 'name')->orderBy('name')->get(),
            'templates' => RepackingTemplate::where('business_id', $businessId)->where('is_active', true)->select('id', 'code', 'name')->orderBy('name')->get(),
            'filters' => [
                'status' => $request->input('status', 'all'),
                'warehouse_id' => $request->input('warehouse_id', ''),
                'template_id' => $request->input('template_id', ''),
                'search' => $request->input('search', ''),
                'per_page' => $perPage,
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $businessId = $this->businessId($request);

        $products = Product::where('business_id', $businessId)
            ->with(['variants:id,product_id,name,sku', 'baseUnit:id,name,short_name'])
            ->select('id', 'name', 'name_bn', 'code', 'base_unit_id')
            ->orderBy('name')
            ->get();

        $batches = Batch::where('business_id', $businessId)
            ->with('variant:id,product_id')
            ->select('id', 'variant_id', 'batch_code', 'expiry_date')
            ->orderBy('expiry_date')
            ->get()
            ->map(fn ($b) => [
                'id' => $b->id,
                'product_id' => $b->variant?->product_id,
                'variant_id' => $b->variant_id,
                'batch_number' => $b->batch_code,
                'expiry_date' => $b->expiry_date,
            ]);

        $selectedTemplate = null;
        if ($tplId = $request->input('template_id')) {
            $selectedTemplate = RepackingTemplate::where('business_id', $businessId)->find($tplId);
        }

        return Inertia::render('Grocery::Repacking/Create', [
            'warehouses' => Warehouse::where('business_id', $businessId)->select('id', 'name')->orderBy('name')->get(),
            'templates' => RepackingTemplate::where('business_id', $businessId)->where('is_active', true)->get(),
            'selectedTemplate' => $selectedTemplate,
            'products' => $products,
            'batches' => $batches,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $this->businessId($request);

        $validated = $request->validate([
            'warehouse_id' => 'required|integer|exists:warehouses,id',
            'template_id' => 'nullable|integer|exists:grocery_repacking_templates,id',
            'repack_date' => 'required|date',
            'notes' => 'nullable|string|max:2000',
            'submit_for_approval' => 'boolean',
            'source_lines' => 'required|array|min:1',
            'source_lines.*.product_id' => 'required|integer|exists:grocery_products,id',
            'source_lines.*.variant_id' => 'nullable|integer',
            'source_lines.*.batch_id' => 'nullable|integer',
            'source_lines.*.quantity' => 'required|numeric|gt:0',
            'source_lines.*.reusable_remainder' => 'nullable|numeric|min:0',
            'source_lines.*.normal_waste' => 'nullable|numeric|min:0',
            'source_lines.*.abnormal_waste' => 'nullable|numeric|min:0',
            'source_lines.*.unit_cost' => 'nullable|numeric|min:0',
            'output_lines' => 'required|array|min:1',
            'output_lines.*.product_id' => 'required|integer|exists:grocery_products,id',
            'output_lines.*.variant_id' => 'nullable|integer',
            'output_lines.*.package_size' => 'required|numeric|gt:0',
            'output_lines.*.expected_packets' => 'nullable|numeric|min:0',
            'output_lines.*.actual_packets' => 'required|numeric|gt:0',
            'output_lines.*.expiry_date' => 'nullable|date',
            'packaging_lines' => 'nullable|array',
            'packaging_lines.*.product_id' => 'required|integer|exists:grocery_products,id',
            'packaging_lines.*.variant_id' => 'nullable|integer',
            'packaging_lines.*.required_quantity' => 'nullable|numeric|min:0',
            'packaging_lines.*.consumed_quantity' => 'required|numeric|min:0',
            'packaging_lines.*.wasted_quantity' => 'nullable|numeric|min:0',
            'packaging_lines.*.unit_cost' => 'nullable|numeric|min:0',
            'cost_lines' => 'nullable|array',
            'cost_lines.*.category' => 'required|string|max:60',
            'cost_lines.*.description' => 'required|string|max:200',
            'cost_lines.*.amount' => 'required|numeric|min:0',
            'cost_lines.*.is_capitalized' => 'boolean',
        ]);

        $order = $this->repackingService->createOrder($businessId, (int) $request->user()->id, $validated);

        return redirect()->route('grocery.repacking.index')
            ->with('success', "Repacking order {$order->repack_ref} created successfully.");
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);

        $order = RepackingOrder::where('business_id', $businessId)
            ->with([
                'warehouse:id,name',
                'template:id,code,name',
                'creator:id,name',
                'approver:id,name',
                'poster:id,name',
                'sourceLines.product:id,name,name_bn,code',
                'sourceLines.variant:id,name,sku',
                'sourceLines.batch:id,batch_code,expiry_date',
                'outputLines.product:id,name,name_bn,code',
                'outputLines.variant:id,name,sku',
                'packagingLines.product:id,name,code',
                'costLines',
                'auditLogs.performer:id,name',
            ])
            ->findOrFail($id);

        return response()->json(['order' => $order]);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $order = RepackingOrder::where('business_id', $businessId)->findOrFail($id);
        $updated = $this->repackingService->approve($order, (int) $request->user()->id, $request->input('notes'));

        return response()->json(['order' => $updated, 'message' => 'Repacking order approved.']);
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $order = RepackingOrder::where('business_id', $businessId)->findOrFail($id);
        $validated = $request->validate(['reason' => 'required|string|max:1000']);
        $updated = $this->repackingService->reject($order, (int) $request->user()->id, $validated['reason']);

        return response()->json(['order' => $updated, 'message' => 'Repacking order rejected.']);
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $order = RepackingOrder::where('business_id', $businessId)->findOrFail($id);
        $updated = $this->repackingService->cancel($order, (int) $request->user()->id, $request->input('reason'));

        return response()->json(['order' => $updated, 'message' => 'Repacking order cancelled.']);
    }

    public function post(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $order = RepackingOrder::where('business_id', $businessId)->findOrFail($id);
        $updated = $this->repackingService->post($order, (int) $request->user()->id);

        return response()->json(['order' => $updated, 'message' => 'Repacking order posted to inventory.']);
    }

    public function templates(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $templates = RepackingTemplate::where('business_id', $businessId)
            ->with(['sourceProduct:id,name,code', 'finishedProduct:id,name,code'])
            ->orderBy('name')
            ->get()
            ->map(function ($t) use ($businessId) {
                $t->usage_count = RepackingOrder::where('business_id', $businessId)
                    ->where('template_id', $t->id)
                    ->count();
                return $t;
            });

        $products = Product::where('business_id', $businessId)
            ->select('id', 'name', 'name_bn', 'code')
            ->orderBy('name')
            ->get();

        return response()->json([
            'templates' => $templates,
            'products' => $products,
        ]);
    }

    public function storeTemplate(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'name' => 'required|string|max:150',
            'name_bn' => 'nullable|string|max:150',
            'source_product_id' => 'required|integer|exists:grocery_products,id',
            'finished_product_id' => 'required|integer|exists:grocery_products,id',
            'package_size' => 'required|numeric|gt:0',
            'expected_output_qty' => 'required|numeric|gt:0',
        ]);

        $template = RepackingTemplate::create([
            ...$validated,
            'business_id' => $businessId,
            'code' => strtoupper(trim($validated['code'])),
            'created_by' => $request->user()?->id,
        ]);

        return response()->json(['template' => $template, 'message' => 'Template created.']);
    }

    public function destroyTemplate(Request $request, int $templateId): JsonResponse
    {
        $businessId = $this->businessId($request);
        $template = RepackingTemplate::where('business_id', $businessId)->findOrFail($templateId);
        $template->delete();

        return response()->json(['message' => 'Template deleted.']);
    }

    public function reports(Request $request): Response|StreamedResponse
    {
        $businessId = $this->businessId($request);
        $dateFrom = $request->input('date_from', '');
        $dateTo = $request->input('date_to', '');
        $warehouseId = $request->input('warehouse_id', '');
        $templateId = $request->input('template_id', '');

        $baseOrders = RepackingOrder::where('business_id', $businessId)
            ->where('status', 'posted')
            ->when($dateFrom, fn ($q) => $q->whereDate('repack_date', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('repack_date', '<=', $dateTo))
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($templateId, fn ($q) => $q->where('template_id', $templateId));

        $totalSourceContent = (float) (clone $baseOrders)->sum('total_source_content');
        $totalFinishedContent = (float) (clone $baseOrders)->sum('total_finished_content');
        $yieldPct = $totalSourceContent > 0 ? round(($totalFinishedContent / $totalSourceContent) * 100, 1) : null;

        $kpis = [
            'posted_orders' => (clone $baseOrders)->count(),
            'source_value' => round((float) (clone $baseOrders)->sum('total_source_cost'), 2),
            'packaging_processing_cost' => round(
                (float) (clone $baseOrders)->sum('total_packaging_cost') + (float) (clone $baseOrders)->sum('total_processing_cost'),
                2
            ),
            'finished_value' => round((float) (clone $baseOrders)->sum('total_finished_value'), 2),
            'material_yield' => $yieldPct,
            'abnormal_waste_loss' => round((float) (clone $baseOrders)->sum('total_waste_loss'), 2),
        ];

        $byWarehouse = DB::table('grocery_repacking_orders as o')
            ->join('warehouses as w', 'w.id', '=', 'o.warehouse_id')
            ->where('o.business_id', $businessId)
            ->where('o.status', 'posted')
            ->whereNull('o.deleted_at')
            ->when($dateFrom, fn ($q) => $q->whereDate('o.repack_date', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('o.repack_date', '<=', $dateTo))
            ->when($warehouseId, fn ($q) => $q->where('o.warehouse_id', $warehouseId))
            ->when($templateId, fn ($q) => $q->where('o.template_id', $templateId))
            ->selectRaw('w.name as warehouse_name, COUNT(o.id) as order_count, SUM(o.total_source_content) as source_qty, SUM(o.total_finished_content) as finished_qty, SUM(o.total_waste_content) as waste_qty, SUM(o.total_finished_value) as finished_value')
            ->groupBy('w.name')
            ->orderByDesc('finished_value')
            ->get();

        $topFinished = DB::table('grocery_repacking_output_lines as l')
            ->join('grocery_repacking_orders as o', 'o.id', '=', 'l.repacking_order_id')
            ->join('grocery_products as p', 'p.id', '=', 'l.product_id')
            ->where('o.business_id', $businessId)
            ->where('o.status', 'posted')
            ->whereNull('o.deleted_at')
            ->when($dateFrom, fn ($q) => $q->whereDate('o.repack_date', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('o.repack_date', '<=', $dateTo))
            ->when($warehouseId, fn ($q) => $q->where('o.warehouse_id', $warehouseId))
            ->when($templateId, fn ($q) => $q->where('o.template_id', $templateId))
            ->selectRaw('p.name as product_name, p.code as sku, SUM(l.actual_packets) as total_packets, SUM(l.total_content) as total_content, SUM(l.allocated_carrying_value) as total_value')
            ->groupBy('p.id', 'p.name', 'p.code')
            ->orderByDesc('total_value')
            ->limit(20)
            ->get();

        $costAnalysis = (clone $baseOrders)
            ->select('id', 'repack_ref', 'repack_date', 'total_source_cost', 'total_packaging_cost', 'total_processing_cost', 'total_waste_loss', 'total_finished_value')
            ->orderByDesc('id')
            ->limit(20)
            ->get();

        if ($request->input('export') === 'csv') {
            return response()->streamDownload(function () use ($topFinished) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Product', 'Code', 'Total Packets', 'Total Content', 'Carrying Value (BDT)']);
                foreach ($topFinished as $row) {
                    fputcsv($out, [$row->product_name, $row->sku, $row->total_packets, $row->total_content, $row->total_value]);
                }
                fclose($out);
            }, 'repacking-analytics-' . now('Asia/Dhaka')->format('Ymd') . '.csv');
        }

        return Inertia::render('Grocery::Repacking/Reports', [
            'kpis' => $kpis,
            'byWarehouse' => $byWarehouse,
            'topFinished' => $topFinished,
            'costAnalysis' => $costAnalysis,
            'warehouses' => Warehouse::where('business_id', $businessId)->select('id', 'name')->orderBy('name')->get(),
            'templates' => RepackingTemplate::where('business_id', $businessId)->select('id', 'code', 'name')->orderBy('name')->get(),
            'filters' => [
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'warehouse_id' => $warehouseId,
                'template_id' => $templateId,
            ],
        ]);
    }
}
