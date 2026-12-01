<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\OpeningStockStatus;
use Modules\Grocery\Models\OpeningStock;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\OpeningStockService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OpeningStockController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected OpeningStockService $openingStockService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $warehouseId = (string) $request->query('warehouse_id', 'all');
        $status = (string) $request->query('status', 'all');

        $query = OpeningStock::query()
            ->where('business_id', $businessId)
            ->with(['warehouse:id,name,code,shop_id', 'warehouse.shop:id,name', 'creator:id,name', 'poster:id,name'])
            ->withCount('items')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('reference_number', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%");
            });
        }

        if ($warehouseId !== '' && $warehouseId !== 'all') {
            $query->where('warehouse_id', (int) $warehouseId);
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $documents = $query->paginate(20)->withQueryString();

        $all = OpeningStock::query()->where('business_id', $businessId);
        $stats = [
            'total' => (clone $all)->count(),
            'draft' => (clone $all)->where('status', OpeningStockStatus::Draft->value)->count(),
            'posted' => (clone $all)->where('status', OpeningStockStatus::Posted->value)->count(),
            'reversed' => (clone $all)->where('status', OpeningStockStatus::Reversed->value)->count(),
        ];

        return Inertia::render('Grocery::OpeningStock/Index', [
            'documents' => $documents,
            'stats' => $stats,
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'warehouse_id' => $warehouseId ?: 'all',
                'status' => $status ?: 'all',
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::OpeningStock/Create', [
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->with('shop:id,name')->orderBy('name')->get(['id', 'name', 'code', 'shop_id']),
            'variants' => $this->availableVariants($businessId),
            'nextReference' => $this->openingStockService->generateReferenceNumber($businessId),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'warehouse_id' => ['required', 'integer'],
            'opening_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.opening_unit_cost' => ['nullable', 'numeric', 'gte:0'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $openingStock = $this->openingStockService->createDraft($businessId, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.opening-stock.show', $openingStock->id)
            ->with('success', "Opening stock draft {$openingStock->reference_number} created.");
    }

    public function show(Request $request, OpeningStock $openingStock): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingStock->business_id === $businessId, 404);

        $openingStock->load([
            'warehouse:id,name,code,shop_id',
            'warehouse.shop:id,name',
            'creator:id,name',
            'poster:id,name',
            'canceller:id,name',
            'reverser:id,name',
            'items.variant.product:id,name,code',
            'items.baseUnit:id,name,short_name',
            'items.variantUnit.unit:id,name,short_name',
            'items.stockMovement:id,quantity,balance_before,balance_after,created_at',
        ]);

        $validation = $this->openingStockService->validateDocument($openingStock);

        return Inertia::render('Grocery::OpeningStock/Show', [
            'document' => $openingStock,
            'validation' => $validation,
        ]);
    }

    public function edit(Request $request, OpeningStock $openingStock): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingStock->business_id === $businessId, 404);
        abort_unless($openingStock->status === OpeningStockStatus::Draft, 403, 'Only draft documents can be edited.');

        $openingStock->load(['items.variant.product:id,name,code', 'items.baseUnit:id,name,short_name']);

        return Inertia::render('Grocery::OpeningStock/Edit', [
            'document' => $openingStock,
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->with('shop:id,name')->orderBy('name')->get(['id', 'name', 'code', 'shop_id']),
            'variants' => $this->availableVariants($businessId),
        ]);
    }

    public function update(Request $request, OpeningStock $openingStock): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingStock->business_id === $businessId, 404);

        $validated = $request->validate([
            'warehouse_id' => ['required', 'integer'],
            'opening_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.opening_unit_cost' => ['nullable', 'numeric', 'gte:0'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $this->openingStockService->updateDraft($openingStock, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.opening-stock.show', $openingStock->id)
            ->with('success', "Opening stock draft {$openingStock->reference_number} updated.");
    }

    public function post(Request $request, OpeningStock $openingStock): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingStock->business_id === $businessId, 404);

        $idempotencyKey = $request->input('idempotency_key');
        $this->openingStockService->post($openingStock, $request->user()->id, is_string($idempotencyKey) ? $idempotencyKey : null);

        return redirect()
            ->route('grocery.opening-stock.show', $openingStock->id)
            ->with('success', "Opening stock {$openingStock->reference_number} posted to inventory.");
    }

    public function cancel(Request $request, OpeningStock $openingStock): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingStock->business_id === $businessId, 404);

        $this->openingStockService->cancelDraft($openingStock, $request->user()->id);

        return redirect()
            ->route('grocery.opening-stock.show', $openingStock->id)
            ->with('success', "Opening stock draft {$openingStock->reference_number} cancelled.");
    }

    public function reverse(Request $request, OpeningStock $openingStock): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingStock->business_id === $businessId, 404);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        $this->openingStockService->reverse($openingStock, $request->user()->id, $validated['reason']);

        return redirect()
            ->route('grocery.opening-stock.show', $openingStock->id)
            ->with('success', "Opening stock {$openingStock->reference_number} reversed.");
    }

    public function export(Request $request, OpeningStock $openingStock): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingStock->business_id === $businessId, 404);

        $openingStock->load(['warehouse', 'items.variant.product', 'items.baseUnit']);

        $filename = "{$openingStock->reference_number}-opening-stock.csv";

        return response()->streamDownload(function () use ($openingStock) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Reference',
                'Warehouse',
                'Opening Date',
                'Status',
                'Product',
                'Variant',
                'SKU',
                'Quantity',
                'Base Quantity',
                'Base Unit',
                'Unit Cost (BDT)',
                'Total Cost (BDT)',
            ]);

            foreach ($openingStock->items as $item) {
                fputcsv($handle, [
                    $openingStock->reference_number,
                    $openingStock->warehouse?->name ?? '',
                    $openingStock->opening_date?->format('Y-m-d') ?? '',
                    $openingStock->status->value,
                    $item->variant?->product?->name ?? '',
                    $item->variant?->name ?? '',
                    $item->variant?->sku ?? '',
                    $item->quantity,
                    $item->base_quantity,
                    $item->baseUnit?->short_name ?? '',
                    $item->opening_unit_cost ?? 'UNKNOWN',
                    $item->opening_total_cost ?? 'UNKNOWN',
                ]);
            }

            fclose($handle);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    protected function availableVariants(int $businessId): array
    {
        return ProductVariant::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->with(['product:id,name,name_bn,code', 'baseUnit:id,name,short_name', 'variantUnits.unit:id,name,short_name'])
            ->orderBy('sku')
            ->get(['id', 'product_id', 'base_unit_id', 'name', 'sku', 'track_batches', 'track_expiry'])
            ->map(fn (ProductVariant $v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'name' => $v->name,
                'product_name' => $v->product?->name ?? '',
                'product_name_bn' => $v->product?->name_bn ?? '',
                'product_code' => $v->product?->code ?? '',
                'base_unit_id' => $v->base_unit_id,
                'base_unit_name' => $v->baseUnit?->short_name ?? '',
                'track_batches' => (bool) $v->track_batches,
                'track_expiry' => (bool) $v->track_expiry,
                'variant_units' => $v->variantUnits->map(fn ($vu) => [
                    'id' => $vu->id,
                    'unit_name' => $vu->unit?->short_name ?? $vu->unit?->name ?? '',
                    'conversion_factor' => (string) $vu->conversion_factor,
                ])->values(),
            ])
            ->values()
            ->all();
    }
}
