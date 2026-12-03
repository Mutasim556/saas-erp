<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\ExpiryWriteOff;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Services\ExpiryWriteOffService;

class ExpiryWriteOffController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ExpiryWriteOffService $expiryWriteOffService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true) ? $request->integer('per_page', 10) : 10;

        $tab = (string) $request->query('tab', 'all');
        $search = trim((string) $request->query('search', ''));
        $warehouseId = (string) $request->query('warehouse_id', 'all');

        $query = ExpiryWriteOff::query()
            ->where('business_id', $businessId)
            ->with(['warehouse:id,name', 'requestedBy:id,name'])
            ->withCount('lines')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('write_off_number', 'like', "%{$search}%")
                    ->orWhereHas('lines.product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%"))
                    ->orWhereHas('lines.variant', fn ($vq) => $vq->where('sku', 'like', "%{$search}%"));
            });
        }

        if ($warehouseId !== 'all' && $warehouseId !== '') {
            $query->where('warehouse_id', (int) $warehouseId);
        }

        if ($tab !== 'all' && $tab !== '') {
            $query->where('document_status', $tab);
        }

        $writeOffs = $query->paginate($perPage)->withQueryString();

        $all = ExpiryWriteOff::query()->where('business_id', $businessId);
        $kpis = [
            'total_requests' => (clone $all)->count(),
            'pending_approval' => (clone $all)->where('approval_status', 'draft')->count(),
            'approved' => (clone $all)->where('document_status', 'approved')->count(),
            'completed' => (clone $all)->where('document_status', 'posted')->count(),
            'total_posted_loss' => number_format((float) (clone $all)->sum('total_posted_loss'), 2, '.', ''),
            'restricted_expired_locations' => RestrictedStockBalance::query()
                ->where('business_id', $businessId)
                ->where('condition_type', 'expired')
                ->where('quantity', '>', 0)
                ->count(),
        ];

        return Inertia::render('Grocery::ExpiryWriteOffs/Index', [
            'writeOffs' => $writeOffs,
            'kpis' => $kpis,
            'filters' => [
                'tab' => $tab,
                'search' => $search,
                'warehouse_id' => $warehouseId,
                'per_page' => $perPage,
            ],
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::ExpiryWriteOffs/Create', [
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name']),
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->with(['product:id,name,name_bn,code', 'baseUnit:id,name,short_name'])
                ->orderBy('sku')
                ->get(['id', 'product_id', 'base_unit_id', 'sku', 'name']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'warehouse_id' => ['required', 'integer'],
            'disposal_method' => ['nullable', 'string', 'max:120'],
            'disposal_location' => ['nullable', 'string', 'max:191'],
            'disposal_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.variant_id' => ['required', 'integer'],
            'lines.*.batch_id' => ['nullable', 'integer'],
            'lines.*.entered_quantity' => ['required', 'numeric', 'gt:0'],
            'lines.*.conversion_factor' => ['nullable', 'numeric', 'gt:0'],
            'lines.*.unit_cost' => ['nullable', 'numeric', 'min:0'],
            'lines.*.reason' => ['nullable', 'string', 'max:191'],
        ]);

        return response()->json([
            'write_off' => $this->expiryWriteOffService->createDraft($businessId, $request->user()->id, $validated),
        ], 201);
    }

    public function show(Request $request, ExpiryWriteOff $expiryWriteOff): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $expiryWriteOff->business_id === $businessId, 404);

        $expiryWriteOff->load([
            'warehouse:id,name',
            'requestedBy:id,name',
            'approvedBy:id,name',
            'postedBy:id,name',
            'lines.product:id,name,name_bn',
            'lines.variant:id,sku,name',
            'lines.batch:id,batch_code,manufacturer_batch_number,expiry_date',
            'lines.unit:id,short_name',
            'auditLogs.actor:id,name',
        ]);

        return response()->json(['write_off' => $expiryWriteOff]);
    }

    public function approve(Request $request, ExpiryWriteOff $expiryWriteOff): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $expiryWriteOff->business_id === $businessId, 404);

        return response()->json(['write_off' => $this->expiryWriteOffService->approve($expiryWriteOff, $request->user()->id)]);
    }

    public function reject(Request $request, ExpiryWriteOff $expiryWriteOff): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $expiryWriteOff->business_id === $businessId, 404);

        return response()->json(['write_off' => $this->expiryWriteOffService->reject($expiryWriteOff, $request->user()->id, $request->input('notes'))]);
    }

    public function returnToSupplier(Request $request, ExpiryWriteOff $expiryWriteOff): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $expiryWriteOff->business_id === $businessId, 404);

        $validated = $request->validate([
            'line_id' => ['required', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'purchase_return_id' => ['nullable', 'integer'],
        ]);

        return response()->json([
            'write_off' => $this->expiryWriteOffService->returnToSupplier(
                $expiryWriteOff,
                (int) $validated['line_id'],
                (float) $validated['quantity'],
                $request->user()->id,
                $validated['purchase_return_id'] ?? null,
            ),
        ]);
    }

    public function postWriteOff(Request $request, ExpiryWriteOff $expiryWriteOff): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $expiryWriteOff->business_id === $businessId, 404);

        $validated = $request->validate([
            'line_id' => ['required', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
        ]);

        return response()->json([
            'write_off' => $this->expiryWriteOffService->postWriteOff(
                $expiryWriteOff,
                (int) $validated['line_id'],
                (float) $validated['quantity'],
                $request->user()->id,
            ),
        ]);
    }
}
