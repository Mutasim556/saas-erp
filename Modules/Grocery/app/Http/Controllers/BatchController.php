<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockMovementBatchAllocation;
use Modules\Grocery\Services\BatchService;

class BatchController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected BatchService $batchService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 10)
            : 10;
        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $variantId = (string) $request->query('variant_id', 'all');
        $warehouseId = (string) $request->query('warehouse_id', 'all');
        $stockFilter = (string) $request->query('stock_filter', 'all');

        $query = Batch::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name,name_bn,code', 'variant.baseUnit:id,short_name'])
            ->withCount('balances')
            ->withSum('balances', 'quantity_on_hand')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('batch_code', 'like', "%{$search}%")
                    ->orWhere('manufacturer_batch_number', 'like', "%{$search}%")
                    ->orWhereHas('variant', fn ($v) => $v->where('sku', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))
                    ->orWhereHas('variant.product', fn ($p) => $p->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%"));
            });
        }

        if ($status === 'with_stock') {
            $query->whereHas('balances', fn ($b) => $b->where('quantity_on_hand', '>', 0));
        } elseif ($status === 'near_expiry') {
            $today = now('Asia/Dhaka')->toDateString();
            $nearEnd = now('Asia/Dhaka')->addDays(30)->toDateString();
            $query->whereNotNull('expiry_date')->whereDate('expiry_date', '>=', $today)->whereDate('expiry_date', '<=', $nearEnd);
        } elseif ($status === 'expired') {
            $today = now('Asia/Dhaka')->toDateString();
            $query->whereNotNull('expiry_date')->whereDate('expiry_date', '<', $today);
        } elseif ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($variantId !== '' && $variantId !== 'all') {
            $query->where('variant_id', (int) $variantId);
        }
        if ($warehouseId !== '' && $warehouseId !== 'all') {
            $query->whereHas('balances', fn ($b) => $b->where('warehouse_id', (int) $warehouseId));
        }
        if ($stockFilter === 'positive') {
            $query->whereHas('balances', fn ($b) => $b->where('quantity_on_hand', '>', 0));
        } elseif ($stockFilter === 'zero') {
            $query->whereDoesntHave('balances', fn ($b) => $b->where('quantity_on_hand', '>', 0));
        }

        $batches = $query->paginate($perPage)->withQueryString();

        $today = now('Asia/Dhaka')->toDateString();
        $nearEnd = now('Asia/Dhaka')->addDays(30)->toDateString();
        $all = Batch::query()->where('business_id', $businessId);
        $stats = [
            'total' => (clone $all)->count(),
            'active' => (clone $all)->where('status', BatchStatus::Active->value)->count(),
            'blocked' => (clone $all)->where('status', BatchStatus::Blocked->value)->count(),
            'with_stock' => BatchStockBalance::query()->where('business_id', $businessId)->where('quantity_on_hand', '>', 0)->distinct('batch_id')->count('batch_id'),
            'near_expiry' => (clone $all)->whereNotNull('expiry_date')->whereDate('expiry_date', '>=', $today)->whereDate('expiry_date', '<=', $nearEnd)->count(),
            'expired' => (clone $all)->whereNotNull('expiry_date')->whereDate('expiry_date', '<', $today)->count(),
        ];

        return Inertia::render('Grocery::Batch/Index', [
            'batches' => $batches,
            'stats' => $stats,
            'variants' => ProductVariant::query()->where('business_id', $businessId)->with('product:id,name')->orderBy('sku')->get(['id', 'product_id', 'sku', 'name']),
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'variant_id' => $variantId ?: 'all',
                'warehouse_id' => $warehouseId ?: 'all',
                'stock_filter' => $stockFilter ?: 'all',
                'per_page' => $perPage,
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $batchCounts = Batch::query()
            ->where('business_id', $businessId)
            ->selectRaw('variant_id, COUNT(*) as cnt')
            ->groupBy('variant_id')
            ->pluck('cnt', 'variant_id');

        $variants = ProductVariant::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->with([
                'product:id,name,name_bn,code,product_type,category_id,brand_id',
                'product.category:id,name',
                'product.brand:id,name',
                'baseUnit:id,name,short_name',
                'batches' => fn ($q) => $q->select('id', 'variant_id', 'batch_code', 'manufacturer_batch_number', 'manufacturing_date', 'expiry_date', 'status')->latest('id')->limit(20),
            ])
            ->orderBy('sku')
            ->get(['id', 'product_id', 'base_unit_id', 'sku', 'name', 'track_batches', 'track_expiry'])
            ->map(function ($v) use ($batchCounts) {
                $v->existing_batches_count = (int) ($batchCounts[$v->id] ?? 0);
                return $v;
            });

        return Inertia::render('Grocery::Batch/Create', [
            'variants' => $variants,
            'nextBatchCode' => $this->batchService->generateBatchCode($businessId),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $variant = ProductVariant::query()
            ->where('business_id', $businessId)
            ->find($request->input('variant_id'));

        $expiryRules = ($variant && $variant->track_expiry)
            ? ['required', 'date']
            : ['nullable', 'date'];

        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'manufacturer_batch_number' => ['nullable', 'string', 'max:120'],
            'manufacturing_date' => ['nullable', 'date', 'before_or_equal:expiry_date'],
            'expiry_date' => $expiryRules,
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $batch = $this->batchService->registerBatch($businessId, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.batches.index', ['highlight' => $batch->id])
            ->with('success', "Batch {$batch->batch_code} registered.");
    }

    public function show(Request $request, Batch $batch): Response|\Illuminate\Http\JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $batch->business_id === $businessId, 404);

        $batch->load([
            'variant.product:id,name,name_bn,code',
            'variant.baseUnit:id,name,short_name',
            'creator:id,name',
            'balances.warehouse:id,name,code',
            'balances.baseUnit:id,short_name',
        ]);

        $allocations = StockMovementBatchAllocation::query()
            ->where('business_id', $businessId)
            ->where('batch_id', $batch->id)
            ->with(['stockMovement.warehouse:id,name', 'baseUnit:id,short_name'])
            ->latest('id')
            ->limit(25)
            ->get();

        if ($request->wantsJson()) {
            return response()->json([
                'batch' => $batch,
                'allocations' => $allocations,
            ]);
        }

        return Inertia::render('Grocery::Batch/Show', [
            'batch' => $batch,
            'allocations' => $allocations,
        ]);
    }

    public function edit(Request $request, Batch $batch): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $batch->business_id === $businessId, 404);

        $batch->load(['variant.product:id,name,code', 'variant.baseUnit:id,short_name']);

        return Inertia::render('Grocery::Batch/Edit', [
            'batch' => $batch,
        ]);
    }

    public function update(Request $request, Batch $batch): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $batch->business_id === $businessId, 404);

        $validated = $request->validate([
            'manufacturer_batch_number' => ['nullable', 'string', 'max:120'],
            'manufacturing_date' => ['nullable', 'date'],
            'expiry_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $this->batchService->updateMetadata($batch, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.batches.show', $batch->id)
            ->with('success', "Batch {$batch->batch_code} updated.");
    }

    public function block(Request $request, Batch $batch): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $batch->business_id === $businessId, 404);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        $this->batchService->block($batch, $request->user()->id, $validated['reason']);

        return redirect()
            ->route('grocery.batches.show', $batch->id)
            ->with('success', "Batch {$batch->batch_code} blocked.");
    }

    public function unblock(Request $request, Batch $batch): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $batch->business_id === $businessId, 404);

        $this->batchService->unblock($batch, $request->user()->id);

        return redirect()
            ->route('grocery.batches.show', $batch->id)
            ->with('success', "Batch {$batch->batch_code} unblocked.");
    }

    public function archive(Request $request, Batch $batch): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $batch->business_id === $businessId, 404);

        $this->batchService->archive($batch, $request->user()->id);

        return redirect()
            ->route('grocery.batches.show', $batch->id)
            ->with('success', "Batch {$batch->batch_code} archived.");
    }
}
