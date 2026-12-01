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
        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $variantId = (string) $request->query('variant_id', 'all');

        $query = Batch::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name,code', 'variant.baseUnit:id,short_name'])
            ->withSum('balances', 'quantity_on_hand')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('batch_code', 'like', "%{$search}%")
                    ->orWhere('manufacturer_batch_number', 'like', "%{$search}%")
                    ->orWhereHas('variant', fn ($v) => $v->where('sku', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))
                    ->orWhereHas('variant.product', fn ($p) => $p->where('name', 'like', "%{$search}%"));
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($variantId !== '' && $variantId !== 'all') {
            $query->where('variant_id', (int) $variantId);
        }

        $batches = $query->paginate(20)->withQueryString();

        $all = Batch::query()->where('business_id', $businessId);
        $stats = [
            'total' => (clone $all)->count(),
            'active' => (clone $all)->where('status', BatchStatus::Active->value)->count(),
            'blocked' => (clone $all)->where('status', BatchStatus::Blocked->value)->count(),
            'with_stock' => BatchStockBalance::query()->where('business_id', $businessId)->where('quantity_on_hand', '>', 0)->distinct('batch_id')->count('batch_id'),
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
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::Batch/Create', [
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->with(['product:id,name,code', 'baseUnit:id,short_name'])
                ->orderBy('sku')
                ->get(['id', 'product_id', 'base_unit_id', 'sku', 'name', 'track_expiry']),
            'nextBatchCode' => $this->batchService->generateBatchCode($businessId),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'manufacturer_batch_number' => ['nullable', 'string', 'max:120'],
            'manufacturing_date' => ['nullable', 'date'],
            'expiry_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $batch = $this->batchService->registerBatch($businessId, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.batches.show', $batch->id)
            ->with('success', "Batch {$batch->batch_code} registered.");
    }

    public function show(Request $request, Batch $batch): Response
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
