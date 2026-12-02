<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockCount;
use Modules\Grocery\Models\StockCountItem;
use Modules\Grocery\Services\StockCountService;
use Mpdf\Mpdf;

class StockCountController extends Controller
{
    public function __construct(
        private readonly StockCountService $countService
    ) {}

    private function businessId(Request $request): int
    {
        return (int) ($request->attributes->get('active_business_id') ?? $request->user()->businesses()->value('businesses.id'));
    }

    public function index(Request $request)
    {
        $businessId = $this->businessId($request);
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 10)
            : 10;

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $warehouseId = $request->query('warehouse_id') ? (int) $request->query('warehouse_id') : null;
        $method = (string) $request->query('count_method', 'all');
        $isBlind = (string) $request->query('is_blind', 'all');
        $dateFrom = (string) $request->query('date_from', '');
        $dateTo = (string) $request->query('date_to', '');

        $query = StockCount::query()
            ->with(['warehouse:id,name,code', 'shop:id,name', 'createdBy:id,name'])
            ->withCount([
                'items',
                'items as counted_items_count' => fn ($q) => $q->whereNotNull('counted_quantity'),
                'items as discrepancy_items_count' => fn ($q) => $q->whereNotNull('discrepancy_quantity')->where('discrepancy_quantity', '!=', 0),
                'items as recount_items_count' => fn ($q) => $q->where('recount_required', true),
            ])
            ->where('business_id', $businessId)
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(fn ($q) => $q->where('count_number', 'like', "%{$search}%")
                ->orWhere('title', 'like', "%{$search}%")
                ->orWhere('notes', 'like', "%{$search}%"));
        }
        if ($status !== '' && $status !== 'all') {
            $query->where('document_status', $status);
        }
        if ($warehouseId) {
            $query->where('warehouse_id', $warehouseId);
        }
        if ($method !== '' && $method !== 'all') {
            $query->where('count_method', $method);
        }
        if ($isBlind === '1' || $isBlind === '0') {
            $query->where('is_blind', $isBlind === '1');
        }
        if ($dateFrom !== '') {
            $query->whereDate('scheduled_date', '>=', $dateFrom);
        }
        if ($dateTo !== '') {
            $query->whereDate('scheduled_date', '<=', $dateTo);
        }

        $counts = $query->paginate($perPage)->withQueryString();

        $completedCount = StockCount::where('business_id', $businessId)->where('document_status', 'completed')->count();
        $accuracy = null;
        if ($completedCount > 0) {
            $completedIds = StockCount::where('business_id', $businessId)->where('document_status', 'completed')->pluck('id');
            $totalLines = StockCountItem::whereIn('stock_count_id', $completedIds)->count();
            if ($totalLines > 0) {
                $matchedLines = StockCountItem::whereIn('stock_count_id', $completedIds)
                    ->where(fn ($q) => $q->whereNull('discrepancy_quantity')->orWhere('discrepancy_quantity', 0))
                    ->count();
                $accuracy = round(($matchedLines / $totalLines) * 100, 1);
            }
        }

        $kpis = [
            'total_counts' => StockCount::where('business_id', $businessId)->count(),
            'draft' => StockCount::where('business_id', $businessId)->where('document_status', 'draft')->count(),
            'in_progress' => StockCount::where('business_id', $businessId)->where('document_status', 'in_progress')->count(),
            'pending_review' => StockCount::where('business_id', $businessId)->where('document_status', 'pending_review')->count(),
            'recount_required' => StockCount::where('business_id', $businessId)->where('document_status', 'recount_required')->count(),
            'completed' => $completedCount,
            'accuracy' => $accuracy,
        ];

        return Inertia::render('Grocery::StockCounts/Index', [
            'counts' => $counts,
            'kpis' => $kpis,
            'warehouses' => Warehouse::where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'warehouse_id' => $warehouseId ? (string) $warehouseId : '',
                'count_method' => $method ?: 'all',
                'is_blind' => $isBlind ?: 'all',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function create(Request $request)
    {
        $businessId = $this->businessId($request);

        $warehouses = Warehouse::where('business_id', $businessId)
            ->with('shop:id,name')
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'type', 'status', 'shop_id'])
            ->map(function ($wh) use ($businessId) {
                $wh->stocked_variants_count = StockBalance::where('business_id', $businessId)
                    ->where('warehouse_id', $wh->id)
                    ->where('quantity_on_hand', '>', 0)
                    ->count();
                $wh->active_batches_count = BatchStockBalance::where('business_id', $businessId)
                    ->where('warehouse_id', $wh->id)
                    ->where('quantity_on_hand', '>', 0)
                    ->count();
                return $wh;
            });

        return Inertia::render('Grocery::StockCounts/Create', [
            'nextNumber' => $this->countService->generateNextNumber($businessId),
            'shops' => Shop::where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'warehouses' => $warehouses,
            'categories' => Category::where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'brands' => Brand::where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'employees' => User::whereHas('businesses', fn ($q) => $q->where('businesses.id', $businessId))->orderBy('name')->get(['id', 'name', 'email']),
            'variants' => ProductVariant::with(['product:id,name,name_bn,category_id,brand_id', 'baseUnit:id,name,short_name,allow_decimal'])
                ->where('business_id', $businessId)
                ->orderBy('sku')
                ->limit(300)
                ->get(['id', 'product_id', 'sku', 'name', 'base_unit_id', 'track_batches']),
        ]);
    }

    public function store(Request $request)
    {
        $businessId = $this->businessId($request);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'warehouse_id' => ['required', 'integer'],
            'shop_id' => ['nullable', 'integer'],
            'count_method' => ['required', 'in:full_warehouse,cycle_count,category,brand,selected_products,batch_wise'],
            'movement_policy' => ['required', 'in:controlled_freeze,movement_aware'],
            'is_blind' => ['boolean'],
            'scheduled_date' => ['required', 'date'],
            'notes' => ['nullable', 'string'],
            'variant_ids' => ['nullable', 'array'],
            'category_ids' => ['nullable', 'array'],
            'brand_ids' => ['nullable', 'array'],
        ]);

        if (empty($validated['variant_ids']) && $validated['count_method'] === 'category' && ! empty($validated['category_ids'])) {
            $validated['variant_ids'] = ProductVariant::where('business_id', $businessId)
                ->whereHas('product', fn ($q) => $q->whereIn('category_id', $validated['category_ids']))
                ->pluck('id')
                ->all();
        }
        if (empty($validated['variant_ids']) && $validated['count_method'] === 'brand' && ! empty($validated['brand_ids'])) {
            $validated['variant_ids'] = ProductVariant::where('business_id', $businessId)
                ->whereHas('product', fn ($q) => $q->whereIn('brand_id', $validated['brand_ids']))
                ->pluck('id')
                ->all();
        }

        $count = $this->countService->createCount($businessId, $validated, $request->user()->id);

        return redirect()->route('grocery.stock-counts.index')->with('success', "Stock count {$count->count_number} created.");
    }

    public function show(Request $request, StockCount $stockCount)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockCount->business_id === $businessId, 404);

        $stockCount->load([
            'warehouse:id,name,code',
            'shop:id,name',
            'createdBy:id,name',
            'items.variant.product:id,name,name_bn',
            'items.variant.baseUnit:id,name,short_name,allow_decimal',
            'auditLogs.actor:id,name',
        ]);

        // Enforce blind count data protection on backend
        if ($stockCount->is_blind && in_array($stockCount->document_status, ['draft', 'scheduled', 'in_progress'], true)) {
            $stockCount->items->each(function ($item) {
                $item->makeHidden(['expected_quantity_snapshot', 'discrepancy_quantity']);
            });
        }

        if ($request->wantsJson()) {
            return response()->json(['stockCount' => $stockCount]);
        }

        return Inertia::render('Grocery::StockCounts/Count', [
            'stockCount' => $stockCount,
        ]);
    }

    public function start(Request $request, StockCount $stockCount)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockCount->business_id === $businessId, 404);

        return response()->json(['stockCount' => $this->countService->startCount($stockCount, $request->user()->id)]);
    }

    public function recordCount(Request $request, StockCount $stockCount)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockCount->business_id === $businessId, 404);

        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.item_id' => ['required', 'integer'],
            'items.*.counted_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.notes' => ['nullable', 'string'],
        ]);

        return response()->json(['stockCount' => $this->countService->recordCounts($stockCount, $validated['items'], $request->user()->id)]);
    }

    public function requestRecount(Request $request, StockCount $stockCount)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockCount->business_id === $businessId, 404);

        $validated = $request->validate([
            'item_id' => ['required', 'integer'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        return response()->json(['item' => $this->countService->requestRecount($stockCount, (int) $validated['item_id'], $validated['reason'], $request->user()->id)]);
    }

    public function approveAndGenerateAdjustment(Request $request, StockCount $stockCount)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockCount->business_id === $businessId, 404);

        return response()->json($this->countService->approveAndGenerateAdjustment($stockCount, $request->user()->id));
    }

    public function complete(Request $request, StockCount $stockCount)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockCount->business_id === $businessId, 404);

        return response()->json(['stockCount' => $this->countService->completeCount($stockCount, $request->user()->id)]);
    }

    public function pdf(Request $request, StockCount $stockCount)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockCount->business_id === $businessId, 404);

        $stockCount->load(['warehouse', 'items.variant.product']);

        $html = view('grocery::receipts.stock-count', ['stockCount' => $stockCount])->render();
        $mpdf = new Mpdf(['mode' => 'utf-8', 'format' => 'A4']);
        $mpdf->WriteHTML($html);

        return response($mpdf->Output("{$stockCount->count_number}.pdf", 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"{$stockCount->count_number}.pdf\"",
        ]);
    }
}
