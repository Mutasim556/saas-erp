<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockTransfer;
use Modules\Grocery\Services\StockTransferService;
use Mpdf\Mpdf;

class StockTransferController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected StockTransferService $transferService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $sourceWarehouseId = $request->query('source_warehouse_id') ? (int) $request->query('source_warehouse_id') : null;
        $destinationWarehouseId = $request->query('destination_warehouse_id') ? (int) $request->query('destination_warehouse_id') : null;
        $dateFrom = (string) $request->query('date_from', '');
        $dateTo = (string) $request->query('date_to', '');

        $query = StockTransfer::query()
            ->where('business_id', $business->id)
            ->with([
                'sourceShop:id,name',
                'sourceWarehouse:id,name,code',
                'destinationShop:id,name',
                'destinationWarehouse:id,name,code',
                'requestedBy:id,name',
                'approvedBy:id,name',
            ])
            ->withCount(['items', 'dispatches', 'receipts', 'discrepancies'])
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(fn ($q) => $q->where('transfer_number', 'like', "%{$search}%")
                ->orWhere('transfer_reason', 'like', "%{$search}%")
                ->orWhere('notes', 'like', "%{$search}%")
                ->orWhereHas('items.product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%"))
                ->orWhereHas('items.variant', fn ($vq) => $vq->where('sku', 'like', "%{$search}%")));
        }

        if ($sourceWarehouseId) {
            $query->where('source_warehouse_id', $sourceWarehouseId);
        }
        if ($destinationWarehouseId) {
            $query->where('destination_warehouse_id', $destinationWarehouseId);
        }
        if ($dateFrom !== '') {
            $query->whereDate('requested_date', '>=', $dateFrom);
        }
        if ($dateTo !== '') {
            $query->whereDate('requested_date', '<=', $dateTo);
        }

        if ($status !== '' && $status !== 'all') {
            if ($status === 'pending_approval' || $status === 'submitted') {
                $query->whereIn('document_status', ['submitted', 'pending_approval']);
            } elseif ($status === 'in_transit') {
                $query->where('physical_status', 'in_transit');
            } elseif ($status === 'partially_received') {
                $query->where('physical_status', 'partially_received');
            } elseif ($status === 'completed') {
                $query->whereIn('physical_status', ['received', 'closed']);
            } elseif ($status === 'discrepancies') {
                $query->whereHas('discrepancies', fn ($dq) => $dq->where('investigation_status', 'open'));
            } elseif ($status === 'rejected_cancelled') {
                $query->whereIn('document_status', ['rejected', 'cancelled']);
            } else {
                $query->where('document_status', $status);
            }
        }

        $transfers = $query->paginate($perPage)->withQueryString();

        $agg = StockTransfer::query()
            ->where('business_id', $business->id)
            ->selectRaw("
                COUNT(*) as total,
                SUM(CASE WHEN document_status = 'draft' THEN 1 ELSE 0 END) as draft,
                SUM(CASE WHEN document_status IN ('submitted', 'pending_approval') THEN 1 ELSE 0 END) as pending_approval,
                SUM(CASE WHEN document_status = 'approved' THEN 1 ELSE 0 END) as approved,
                SUM(CASE WHEN physical_status = 'in_transit' THEN 1 ELSE 0 END) as in_transit,
                SUM(CASE WHEN physical_status = 'partially_received' THEN 1 ELSE 0 END) as partially_received,
                SUM(CASE WHEN physical_status IN ('received', 'closed') THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN document_status IN ('rejected', 'cancelled') THEN 1 ELSE 0 END) as rejected_cancelled
            ")
            ->first();

        $openDiscrepancies = StockTransfer::query()
            ->where('business_id', $business->id)
            ->whereHas('discrepancies', fn ($dq) => $dq->where('investigation_status', 'open'))
            ->count();

        return Inertia::render('Grocery::StockTransfers/Index', [
            'transfers' => $transfers,
            'warehouses' => Warehouse::query()
                ->where('business_id', $business->id)
                ->with('shop:id,name')
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'shop_id']),
            'kpis' => [
                'total' => (int) ($agg->total ?? 0),
                'draft' => (int) ($agg->draft ?? 0),
                'pending_approval' => (int) ($agg->pending_approval ?? 0),
                'approved' => (int) ($agg->approved ?? 0),
                'in_transit' => (int) ($agg->in_transit ?? 0),
                'partially_received' => (int) ($agg->partially_received ?? 0),
                'completed' => (int) ($agg->completed ?? 0),
                'discrepancies' => $openDiscrepancies,
                'rejected_cancelled' => (int) ($agg->rejected_cancelled ?? 0),
            ],
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'source_warehouse_id' => $sourceWarehouseId ? (string) $sourceWarehouseId : '',
                'destination_warehouse_id' => $destinationWarehouseId ? (string) $destinationWarehouseId : '',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'per_page' => $perPage,
            ],
        ]);
    }

    private function transferFormOptions(int $businessId): array
    {
        return [
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'warehouses' => Warehouse::query()
                ->where('business_id', $businessId)
                ->with('shop:id,name')
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'type', 'status', 'is_sellable', 'shop_id']),
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->with([
                    'product:id,name,name_bn,category_id,brand_id,image',
                    'product.category:id,name',
                    'product.brand:id,name',
                    'baseUnit:id,name,short_name,allow_decimal,decimal_precision',
                    'variantUnits.unit:id,name,short_name,allow_decimal,decimal_precision',
                ])
                ->orderBy('sku')
                ->limit(300)
                ->get(['id', 'product_id', 'sku', 'name', 'base_unit_id', 'track_batches', 'track_expiry', 'image']),
        ];
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);

        return Inertia::render('Grocery::StockTransfers/Create', array_merge(
            $this->transferFormOptions($business->id),
            [
                'nextNumber' => $this->transferService->generateNextNumber($business->id),
                'preselectedVariantId' => $request->query('variant_id') ? (string) $request->query('variant_id') : '',
                'preselectedSourceWarehouseId' => $request->query('source_warehouse_id') ? (string) $request->query('source_warehouse_id') : '',
            ],
        ));
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);

        $validated = $request->validate([
            'source_shop_id' => ['nullable', 'integer'],
            'source_warehouse_id' => ['required', 'integer'],
            'destination_shop_id' => ['nullable', 'integer'],
            'destination_warehouse_id' => ['required', 'integer'],
            'requested_date' => ['required', 'date'],
            'expected_dispatch_date' => ['nullable', 'date'],
            'expected_arrival_date' => ['nullable', 'date'],
            'transfer_reason' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.requested_quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.conversion_numerator' => ['nullable', 'numeric', 'gt:0'],
            'items.*.conversion_denominator' => ['nullable', 'numeric', 'gt:0'],
            'items.*.sales_unit_id' => ['nullable', 'integer'],
            'items.*.batch_id' => ['nullable', 'integer'],
        ]);

        $transfer = $this->transferService->createDraft($business->id, $request->user()->id, $validated);
        if ($request->boolean('submit_now')) {
            $this->transferService->submit($transfer, $request->user()->id);
        }

        return redirect()->route('grocery.stock-transfers.index')->with('success', "Transfer {$transfer->transfer_number} saved.");
    }

    public function show(Request $request, StockTransfer $stockTransfer): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $stockTransfer->load([
            'sourceShop:id,name',
            'sourceWarehouse:id,name,code',
            'destinationShop:id,name',
            'destinationWarehouse:id,name,code',
            'requestedBy:id,name',
            'approvedBy:id,name',
            'items.product:id,name,name_bn',
            'items.variant:id,sku,name,base_unit_id',
            'items.variant.baseUnit:id,name,short_name',
            'dispatches.items',
            'receipts.items',
            'discrepancies',
            'auditLogs.actor:id,name',
        ]);

        return response()->json(['transfer' => $stockTransfer]);
    }

    public function edit(Request $request, StockTransfer $stockTransfer): Response
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $stockTransfer->load(['items.product:id,name,name_bn', 'items.variant:id,sku,name,base_unit_id']);

        return Inertia::render('Grocery::StockTransfers/Edit', array_merge(
            $this->transferFormOptions($business->id),
            ['transfer' => $stockTransfer],
        ));
    }

    public function update(Request $request, StockTransfer $stockTransfer): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $validated = $request->validate([
            'source_shop_id' => ['nullable', 'integer'],
            'source_warehouse_id' => ['required', 'integer'],
            'destination_shop_id' => ['nullable', 'integer'],
            'destination_warehouse_id' => ['required', 'integer'],
            'requested_date' => ['required', 'date'],
            'expected_dispatch_date' => ['nullable', 'date'],
            'expected_arrival_date' => ['nullable', 'date'],
            'transfer_reason' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.requested_quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.conversion_numerator' => ['nullable', 'numeric', 'gt:0'],
            'items.*.conversion_denominator' => ['nullable', 'numeric', 'gt:0'],
            'items.*.sales_unit_id' => ['nullable', 'integer'],
            'items.*.batch_id' => ['nullable', 'integer'],
        ]);

        $this->transferService->updateDraft($stockTransfer, $request->user()->id, $validated);

        return redirect()->route('grocery.stock-transfers.index')->with('success', "Transfer {$stockTransfer->transfer_number} updated.");
    }

    public function submit(Request $request, StockTransfer $stockTransfer): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $updated = $this->transferService->submit($stockTransfer, $request->user()->id);

        return response()->json(['transfer' => $updated]);
    }

    public function approve(Request $request, StockTransfer $stockTransfer): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $version = $request->filled('version') ? (int) $request->input('version') : null;
        $updated = $this->transferService->approve($stockTransfer, $request->user()->id, $version);

        return response()->json(['transfer' => $updated]);
    }

    public function reject(Request $request, StockTransfer $stockTransfer): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $updated = $this->transferService->reject($stockTransfer, $request->user()->id, $request->input('reason'));

        return response()->json(['transfer' => $updated]);
    }

    public function cancel(Request $request, StockTransfer $stockTransfer): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $updated = $this->transferService->cancel($stockTransfer, $request->user()->id, $request->input('reason'));

        return response()->json(['transfer' => $updated]);
    }

    public function lookupStock(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $variantId = (int) $request->query('variant_id');
        $srcWh = (int) ($request->query('source_warehouse_id') ?: $request->query('warehouse_id'));
        $dstWh = (int) $request->query('destination_warehouse_id');
        $baseQty = (string) $request->query('base_quantity', '1');
        if (! is_numeric($baseQty) || bccomp($baseQty, '0', 6) <= 0) {
            $baseQty = '1';
        }

        if ($variantId <= 0 || $srcWh <= 0) {
            return response()->json(['message' => 'Source warehouse and variant are required.'], 422);
        }

        $variant = ProductVariant::query()
            ->where('business_id', $business->id)
            ->with('baseUnit:id,name,short_name')
            ->find($variantId);

        if (! $variant) {
            return response()->json(['message' => 'Variant not found in active business.'], 404);
        }

        $srcBal = StockBalance::query()
            ->with('baseUnit:id,short_name')
            ->where('business_id', $business->id)
            ->where('warehouse_id', $srcWh)
            ->where('variant_id', $variantId)
            ->first();

        $dstBal = ($dstWh > 0 && $dstWh !== $srcWh)
            ? StockBalance::query()
                ->where('business_id', $business->id)
                ->where('warehouse_id', $dstWh)
                ->where('variant_id', $variantId)
                ->first()
            : null;

        $srcPhysical = (string) ($srcBal?->quantity_on_hand ?? '0');
        $srcReserved = (string) ($srcBal?->reserved_quantity ?? '0');
        $srcRestricted = (string) ($srcBal?->restricted_quantity ?? '0');
        $srcSaleable = bcsub($srcPhysical, $srcReserved, 6);
        if (bccomp($srcSaleable, '0', 6) < 0) {
            $srcSaleable = '0';
        }

        $dstPhysical = (string) ($dstBal?->quantity_on_hand ?? '0');
        $dstReserved = (string) ($dstBal?->reserved_quantity ?? '0');
        $dstSaleable = bcsub($dstPhysical, $dstReserved, 6);
        if (bccomp($dstSaleable, '0', 6) < 0) {
            $dstSaleable = '0';
        }

        $cost = $this->transferService->estimateProvisionalCost($business->id, $srcWh, $variantId, $baseQty, 'fifo');

        $batches = [];
        if ($variant->track_batches) {
            $batches = BatchStockBalance::query()
                ->with('batch:id,batch_number,lot_number,expiry_date')
                ->where('business_id', $business->id)
                ->where('warehouse_id', $srcWh)
                ->where('variant_id', $variantId)
                ->where('quantity_on_hand', '>', 0)
                ->limit(25)
                ->get()
                ->map(fn ($b) => [
                    'id' => $b->batch_id,
                    'batch_number' => $b->batch?->batch_number ?? "Batch #{$b->batch_id}",
                    'lot_number' => $b->batch?->lot_number,
                    'expiry_date' => $b->batch?->expiry_date,
                    'remaining_quantity' => $b->quantity_on_hand,
                ]);
        }

        return response()->json([
            'source_physical' => $srcPhysical,
            'source_reserved' => $srcReserved,
            'source_restricted' => $srcRestricted,
            'source_saleable' => $srcSaleable,
            'available_quantity' => $srcSaleable,
            'physical_quantity' => $srcPhysical,
            'destination_physical' => $dstPhysical,
            'destination_saleable' => $dstSaleable,
            'unit_short_name' => $srcBal?->baseUnit?->short_name ?? $variant->baseUnit?->short_name ?? 'pcs',
            'unit_cost' => $cost['unit_cost'] ?? '0',
            'provisional_total_cost' => $cost['total_cost'] ?? '0',
            'cost_status' => $cost['cost_status'] ?? 'unknown',
            'batches' => $batches,
        ]);
    }

    public function pdf(Request $request, StockTransfer $stockTransfer): HttpResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $stockTransfer->business_id === $business->id, 404);

        $stockTransfer->load([
            'sourceShop:id,name',
            'sourceWarehouse:id,name',
            'destinationShop:id,name',
            'destinationWarehouse:id,name',
            'requestedBy:id,name',
            'approvedBy:id,name',
            'items.product:id,name,name_bn',
            'items.variant:id,sku,name',
        ]);

        $html = view('grocery::receipts.stock-transfer', [
            'transfer' => $stockTransfer,
            'business' => $business,
        ])->render();

        $mpdf = new Mpdf([
            'format' => 'A4',
            'mode' => 'utf-8',
            'autoScriptToLang' => true,
            'autoLangToFont' => true,
            'tempDir' => storage_path('app/mpdf-temp'),
        ]);
        $mpdf->WriteHTML($html);

        return response($mpdf->Output('', 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$stockTransfer->transfer_number.'-Stock-Transfer-Request.pdf"',
        ]);
    }
}
