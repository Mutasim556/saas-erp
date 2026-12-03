<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\DamageReason;
use Modules\Grocery\Models\DamageReport;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\DamagedStockService;

class DamagedStockController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected DamagedStockService $damagedStockService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true) ? $request->integer('per_page', 10) : 10;

        $tab = (string) $request->query('tab', 'all');
        $search = trim((string) $request->query('search', ''));
        $warehouseId = (string) $request->query('warehouse_id', 'all');

        $query = DamageReport::query()
            ->where('business_id', $businessId)
            ->with(['warehouse:id,name', 'reportedBy:id,name'])
            ->withCount('lines')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('damage_number', 'like', "%{$search}%")
                    ->orWhere('source_reference', 'like', "%{$search}%")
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

        $reports = $query->paginate($perPage)->withQueryString();

        $all = DamageReport::query()->where('business_id', $businessId);
        $kpis = [
            'total_reports' => (clone $all)->count(),
            'awaiting_inspection' => (clone $all)->whereIn('document_status', ['draft', 'reported'])->count(),
            'quarantined' => (clone $all)->where('document_status', 'quarantined')->count(),
            'inspected' => (clone $all)->where('document_status', 'inspected')->count(),
            'closed' => (clone $all)->where('document_status', 'closed')->count(),
            'written_off_value' => number_format((float) (clone $all)->sum('total_written_off_value'), 2, '.', ''),
            'unresolved_carrying_value' => number_format((float) (clone $all)->whereNotIn('document_status', ['closed', 'cancelled'])->sum('total_carrying_value'), 2, '.', ''),
        ];

        return Inertia::render('Grocery::DamagedStock/Index', [
            'reports' => $reports,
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

        return Inertia::render('Grocery::DamagedStock/Create', [
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'shop_id']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->with(['product:id,name,name_bn,code', 'baseUnit:id,name,short_name'])
                ->orderBy('sku')
                ->get(['id', 'product_id', 'base_unit_id', 'sku', 'name']),
            'reasons' => DamageReason::query()->where('business_id', $businessId)->where('is_active', true)->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'warehouse_id' => ['required', 'integer'],
            'shop_id' => ['nullable', 'integer'],
            'source_type' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'quarantine_immediately' => ['nullable', 'boolean'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.variant_id' => ['required', 'integer'],
            'lines.*.entered_quantity' => ['required', 'numeric', 'gt:0'],
            'lines.*.conversion_factor' => ['nullable', 'numeric', 'gt:0'],
            'lines.*.damage_reason_id' => ['nullable', 'integer'],
            'lines.*.severity' => ['nullable', 'string', 'max:32'],
            'lines.*.unit_cost' => ['nullable', 'numeric', 'min:0'],
            'lines.*.is_existing_restricted_stock' => ['nullable', 'boolean'],
        ]);

        $report = $this->damagedStockService->createDraft($businessId, $request->user()->id, $validated);
        if (! empty($validated['quarantine_immediately'])) {
            $report = $this->damagedStockService->quarantine($report, $request->user()->id);
        }

        return response()->json(['report' => $report], 201);
    }

    public function show(Request $request, DamageReport $damageReport): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $damageReport->business_id === $businessId, 404);

        $damageReport->load([
            'warehouse:id,name',
            'shop:id,name',
            'reportedBy:id,name',
            'inspectedBy:id,name',
            'approvedBy:id,name',
            'lines.product:id,name,name_bn',
            'lines.variant:id,sku,name',
            'lines.unit:id,short_name',
            'lines.batch:id,batch_code,manufacturer_batch_number',
            'lines.reason:id,name,name_bn',
            'attachments',
            'auditLogs.actor:id,name',
        ]);

        return response()->json(['report' => $damageReport]);
    }

    public function quarantine(Request $request, DamageReport $damageReport): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $damageReport->business_id === $businessId, 404);

        return response()->json(['report' => $this->damagedStockService->quarantine($damageReport, $request->user()->id)]);
    }

    public function inspect(Request $request, DamageReport $damageReport): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $damageReport->business_id === $businessId, 404);

        $validated = $request->validate([
            'inspection_findings' => ['nullable', 'string', 'max:1000'],
            'lines' => ['nullable', 'array'],
            'lines.*.id' => ['required', 'integer'],
            'lines.*.verified_quantity' => ['required', 'numeric', 'min:0'],
            'lines.*.severity' => ['nullable', 'string', 'max:32'],
            'lines.*.is_recovery_eligible' => ['nullable', 'boolean'],
        ]);

        return response()->json(['report' => $this->damagedStockService->inspect($damageReport, $request->user()->id, $validated)]);
    }

    public function approve(Request $request, DamageReport $damageReport): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $damageReport->business_id === $businessId, 404);

        return response()->json(['report' => $this->damagedStockService->approve($damageReport, $request->user()->id)]);
    }

    public function recover(Request $request, DamageReport $damageReport): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $damageReport->business_id === $businessId, 404);

        $validated = $request->validate([
            'line_id' => ['required', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
        ]);

        return response()->json(['report' => $this->damagedStockService->recover($damageReport, (int) $validated['line_id'], (float) $validated['quantity'], $request->user()->id)]);
    }

    public function returnToSupplier(Request $request, DamageReport $damageReport): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $damageReport->business_id === $businessId, 404);

        $validated = $request->validate([
            'line_id' => ['required', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'purchase_return_id' => ['nullable', 'integer'],
        ]);

        return response()->json(['report' => $this->damagedStockService->returnToSupplier($damageReport, (int) $validated['line_id'], (float) $validated['quantity'], $request->user()->id, $validated['purchase_return_id'] ?? null)]);
    }

    public function writeOff(Request $request, DamageReport $damageReport): JsonResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $damageReport->business_id === $businessId, 404);

        $validated = $request->validate([
            'line_id' => ['required', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
        ]);

        return response()->json(['report' => $this->damagedStockService->writeOff($damageReport, (int) $validated['line_id'], (float) $validated['quantity'], $request->user()->id)]);
    }
}
