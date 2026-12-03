<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\WasteReason;
use Modules\Grocery\Models\WasteReport;
use Modules\Grocery\Services\WastageService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WastageController extends Controller
{
    public function __construct(
        protected WastageService $wastageService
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
        $this->wastageService->seedDefaultReasons($businessId, $request->user()?->id);

        $perPage = in_array((int) $request->input('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->input('per_page', 10)
            : 10;

        $query = WasteReport::where('business_id', $businessId)
            ->with(['warehouse:id,name', 'reporter:id,name'])
            ->withCount('lines');

        if ($status = $request->input('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        if ($warehouseId = $request->input('warehouse_id')) {
            $query->where('warehouse_id', $warehouseId);
        }

        if ($reasonId = $request->input('waste_reason_id')) {
            $query->whereHas('lines', fn ($q) => $q->where('waste_reason_id', $reasonId));
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('waste_ref', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%")
                    ->orWhereHas('lines.product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            });
        }

        $reports = $query->orderByDesc('id')->paginate($perPage)->withQueryString();

        $allReports = WasteReport::where('business_id', $businessId);
        $restrictedQty = (float) RestrictedStockBalance::where('business_id', $businessId)
            ->where('condition_type', 'wastage')
            ->sum('quantity');

        $kpis = [
            'total_reports' => (clone $allReports)->count(),
            'pending_approval' => (clone $allReports)->whereIn('status', ['draft', 'pending_approval'])->count(),
            'restricted_qty' => round($restrictedQty, 3),
            'recovered_qty' => round((float) (clone $allReports)->sum('total_recovered_quantity'), 3),
            'disposed_qty' => round((float) (clone $allReports)->sum('total_disposed_quantity'), 3),
            'total_loss_value' => round((float) (clone $allReports)->where('status', 'posted')->sum('total_loss_value'), 2),
        ];

        return Inertia::render('Grocery::Wastage/Index', [
            'reports' => $reports,
            'kpis' => $kpis,
            'warehouses' => Warehouse::where('business_id', $businessId)->select('id', 'name')->orderBy('name')->get(),
            'reasons' => WasteReason::where('business_id', $businessId)->where('is_active', true)->select('id', 'code', 'name', 'name_bn')->orderBy('name')->get(),
            'filters' => [
                'status' => $request->input('status', 'all'),
                'warehouse_id' => $request->input('warehouse_id', ''),
                'waste_reason_id' => $request->input('waste_reason_id', ''),
                'search' => $request->input('search', ''),
                'per_page' => $perPage,
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $businessId = $this->businessId($request);
        $this->wastageService->seedDefaultReasons($businessId, $request->user()?->id);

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

        return Inertia::render('Grocery::Wastage/Create', [
            'warehouses' => Warehouse::where('business_id', $businessId)->select('id', 'name')->orderBy('name')->get(),
            'reasons' => WasteReason::where('business_id', $businessId)->where('is_active', true)->select('id', 'code', 'name', 'name_bn', 'category')->orderBy('name')->get(),
            'products' => $products,
            'batches' => $batches,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $this->businessId($request);

        $validated = $request->validate([
            'warehouse_id' => 'required|integer|exists:grocery_warehouses,id',
            'waste_mode' => 'required|in:existing_physical_waste,confirmed_physical_loss',
            'report_date' => 'required|date',
            'notes' => 'nullable|string|max:2000',
            'submit_for_approval' => 'boolean',
            'idempotency_key' => 'nullable|string|max:100',
            'lines' => 'required|array|min:1',
            'lines.*.product_id' => 'required|integer|exists:grocery_products,id',
            'lines.*.variant_id' => 'nullable|integer',
            'lines.*.batch_id' => 'nullable|integer',
            'lines.*.waste_reason_id' => 'nullable|integer|exists:grocery_waste_reasons,id',
            'lines.*.quantity' => 'required|numeric|gt:0',
            'lines.*.notes' => 'nullable|string|max:500',
        ]);

        $report = $this->wastageService->createReport($businessId, (int) $request->user()->id, $validated);

        return redirect()->route('grocery.wastage.index')
            ->with('success', "Waste report {$report->waste_ref} created successfully.");
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);

        $report = WasteReport::where('business_id', $businessId)
            ->with([
                'warehouse:id,name',
                'reporter:id,name',
                'approver:id,name',
                'poster:id,name',
                'lines.product:id,name,name_bn,sku',
                'lines.variant:id,name,sku',
                'lines.batch:id,batch_code,expiry_date',
                'lines.reason:id,code,name,name_bn',
                'auditLogs.performer:id,name',
            ])
            ->findOrFail($id);

        return response()->json(['report' => $report]);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $report = WasteReport::where('business_id', $businessId)->findOrFail($id);

        $updated = $this->wastageService->approve($report, (int) $request->user()->id, $request->input('notes'));

        return response()->json(['report' => $updated, 'message' => 'Waste report approved.']);
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $report = WasteReport::where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'reason' => 'required|string|max:1000',
        ]);

        $updated = $this->wastageService->reject($report, (int) $request->user()->id, $validated['reason']);

        return response()->json(['report' => $updated, 'message' => 'Waste report rejected.']);
    }

    public function post(Request $request, int $id): JsonResponse
    {
        $businessId = $this->businessId($request);
        $report = WasteReport::where('business_id', $businessId)->findOrFail($id);

        $updated = $this->wastageService->post($report, (int) $request->user()->id);

        return response()->json(['report' => $updated, 'message' => 'Waste report posted to inventory.']);
    }

    public function resolveLine(Request $request, int $id, int $lineId): JsonResponse
    {
        $businessId = $this->businessId($request);
        $report = WasteReport::where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'recover_quantity' => 'required|numeric|min:0',
            'dispose_quantity' => 'required|numeric|min:0',
            'notes' => 'nullable|string|max:500',
        ]);

        $updated = $this->wastageService->resolveLine(
            $report,
            $lineId,
            (int) $request->user()->id,
            (float) $validated['recover_quantity'],
            (float) $validated['dispose_quantity'],
            $validated['notes'] ?? null
        );

        return response()->json(['report' => $updated, 'message' => 'Restricted wastage line updated.']);
    }

    public function reasons(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $this->wastageService->seedDefaultReasons($businessId, $request->user()?->id);

        $reasons = WasteReason::where('business_id', $businessId)
            ->orderBy('name')
            ->get();

        return response()->json(['reasons' => $reasons]);
    }

    public function storeReason(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);

        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'name' => 'required|string|max:120',
            'name_bn' => 'nullable|string|max:150',
            'category' => 'required|string|max:50',
            'description' => 'nullable|string|max:500',
        ]);

        $reason = WasteReason::create([
            'business_id' => $businessId,
            'code' => strtoupper(trim($validated['code'])),
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?? null,
            'category' => $validated['category'],
            'description' => $validated['description'] ?? null,
            'is_system' => false,
            'is_active' => true,
            'created_by' => $request->user()?->id,
        ]);

        return response()->json(['reason' => $reason, 'message' => 'Waste reason created.']);
    }

    public function updateReason(Request $request, int $reasonId): JsonResponse
    {
        $businessId = $this->businessId($request);
        $reason = WasteReason::where('business_id', $businessId)->findOrFail($reasonId);

        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'name_bn' => 'nullable|string|max:150',
            'category' => 'required|string|max:50',
            'description' => 'nullable|string|max:500',
            'is_active' => 'boolean',
        ]);

        $reason->update($validated);

        return response()->json(['reason' => $reason, 'message' => 'Waste reason updated.']);
    }

    public function destroyReason(Request $request, int $reasonId): JsonResponse
    {
        $businessId = $this->businessId($request);
        $reason = WasteReason::where('business_id', $businessId)->findOrFail($reasonId);

        if ($reason->is_system) {
            return response()->json(['message' => 'System waste reasons cannot be deleted.'], 422);
        }

        $reason->delete();

        return response()->json(['message' => 'Waste reason deleted.']);
    }

    public function reports(Request $request): Response|StreamedResponse
    {
        $businessId = $this->businessId($request);

        $byReason = DB::table('grocery_waste_report_lines as l')
            ->join('grocery_waste_reports as r', 'r.id', '=', 'l.waste_report_id')
            ->leftJoin('grocery_waste_reasons as wr', 'wr.id', '=', 'l.waste_reason_id')
            ->where('r.business_id', $businessId)
            ->where('r.status', 'posted')
            ->whereNull('r.deleted_at')
            ->selectRaw('COALESCE(wr.name, "Unspecified") as reason_name, COUNT(l.id) as line_count, SUM(l.quantity) as total_qty, SUM(l.recovered_quantity) as recovered_qty, SUM(l.disposed_quantity) as disposed_qty, SUM(l.line_loss_value) as total_loss')
            ->groupBy('wr.name')
            ->orderByDesc('total_loss')
            ->get();

        $byWarehouse = DB::table('grocery_waste_reports as r')
            ->join('grocery_warehouses as w', 'w.id', '=', 'r.warehouse_id')
            ->where('r.business_id', $businessId)
            ->where('r.status', 'posted')
            ->whereNull('r.deleted_at')
            ->selectRaw('w.name as warehouse_name, COUNT(r.id) as report_count, SUM(r.total_quantity) as total_qty, SUM(r.total_recovered_quantity) as recovered_qty, SUM(r.total_disposed_quantity) as disposed_qty, SUM(r.total_loss_value) as total_loss')
            ->groupBy('w.name')
            ->orderByDesc('total_loss')
            ->get();

        $topProducts = DB::table('grocery_waste_report_lines as l')
            ->join('grocery_waste_reports as r', 'r.id', '=', 'l.waste_report_id')
            ->join('grocery_products as p', 'p.id', '=', 'l.product_id')
            ->where('r.business_id', $businessId)
            ->where('r.status', 'posted')
            ->whereNull('r.deleted_at')
            ->selectRaw('p.name as product_name, p.code as sku, SUM(l.quantity) as total_qty, SUM(l.disposed_quantity) as disposed_qty, SUM(l.line_loss_value) as total_loss')
            ->groupBy('p.id', 'p.name', 'p.code')
            ->orderByDesc('total_loss')
            ->limit(20)
            ->get();

        if ($request->input('export') === 'csv') {
            return response()->streamDownload(function () use ($topProducts) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Product', 'SKU', 'Total Wasted Qty', 'Disposed Qty', 'Total Loss (BDT)']);
                foreach ($topProducts as $row) {
                    fputcsv($out, [$row->product_name, $row->sku, $row->total_qty, $row->disposed_qty, $row->total_loss]);
                }
                fclose($out);
            }, 'wastage-analytics-' . now('Asia/Dhaka')->format('Ymd') . '.csv');
        }

        return Inertia::render('Grocery::Wastage/Reports', [
            'byReason' => $byReason,
            'byWarehouse' => $byWarehouse,
            'topProducts' => $topProducts,
        ]);
    }
}
