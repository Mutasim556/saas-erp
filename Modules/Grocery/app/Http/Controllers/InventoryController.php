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
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Services\StockBalanceReconciliationService;

class InventoryController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected StockBalanceReconciliationService $reconciliationService,
    ) {}

    /**
     * Display the read-only inventory overview dashboard.
     */
    public function overview(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        $balanceQuery = StockBalance::query()->where('business_id', $businessId);
        $movementQuery = StockMovement::query()->where('business_id', $businessId);

        $totalOnHand = (string) ((clone $balanceQuery)->sum('quantity_on_hand') ?? '0');

        $stats = [
            'tracked_variants' => (clone $balanceQuery)->distinct('variant_id')->count('variant_id'),
            'total_on_hand' => $totalOnHand,
            'total_reserved' => '0',
            'total_available' => $totalOnHand,
            'total_movements' => (clone $movementQuery)->count(),
            'active_warehouses' => Warehouse::query()->where('business_id', $businessId)->count(),
        ];

        $warehouseSummary = Warehouse::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name', 'code'])
            ->map(function (Warehouse $warehouse) use ($businessId) {
                $balances = StockBalance::query()
                    ->where('business_id', $businessId)
                    ->where('warehouse_id', $warehouse->id);

                $whOnHand = (string) ((clone $balances)->sum('quantity_on_hand') ?? '0');

                return [
                    'id' => $warehouse->id,
                    'name' => $warehouse->name,
                    'code' => $warehouse->code,
                    'is_active' => true,
                    'variant_count' => (clone $balances)->count(),
                    'total_on_hand' => $whOnHand,
                    'total_available' => $whOnHand,
                ];
            });

        $recentMovements = StockMovement::query()
            ->where('business_id', $businessId)
            ->with([
                'warehouse:id,name,code',
                'variant:id,product_id,sku,name',
                'variant.product:id,name,code',
                'unit:id,name,short_name',
            ])
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(fn (StockMovement $movement) => $this->formatMovement($movement));

        return Inertia::render('Grocery::Inventory/Overview', [
            'stats' => $stats,
            'warehouseSummary' => $warehouseSummary,
            'recentMovements' => $recentMovements,
        ]);
    }

    /**
     * Display the read-only, filterable stock movement ledger.
     */
    public function movements(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $warehouseId = (string) $request->query('warehouse_id', 'all');
        $movementType = (string) $request->query('movement_type', 'all');
        $direction = (string) $request->query('direction', 'all');
        $dateFrom = (string) $request->query('date_from', '');
        $dateTo = (string) $request->query('date_to', '');

        $query = StockMovement::query()
            ->where('business_id', $businessId)
            ->with([
                'warehouse:id,name,code',
                'variant:id,product_id,sku,name',
                'variant.product:id,name,code',
                'unit:id,name,short_name',
            ])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('notes', 'like', "%{$search}%")
                    ->orWhereHas('variant', fn ($v) => $v->where('sku', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))
                    ->orWhereHas('variant.product', fn ($p) => $p->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            });
        }

        if ($warehouseId !== '' && $warehouseId !== 'all') {
            $query->where('warehouse_id', (int) $warehouseId);
        }

        if ($movementType !== '' && $movementType !== 'all') {
            $query->where('movement_type', $movementType);
        }

        if ($direction !== '' && $direction !== 'all') {
            $query->where('direction', $direction);
        }

        if ($dateFrom !== '') {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo !== '') {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        $movements = $query->paginate(25)
            ->through(fn (StockMovement $movement) => $this->formatMovement($movement))
            ->withQueryString();

        return Inertia::render('Grocery::Inventory/Movements', [
            'movements' => $movements,
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'movementTypes' => collect(StockMovementType::cases())->map(fn (StockMovementType $type) => [
                'value' => $type->value,
                'label' => $type->label(),
            ])->values(),
            'directions' => [
                ['value' => 'in', 'label' => 'IN'],
                ['value' => 'out', 'label' => 'OUT'],
            ],
            'filters' => [
                'search' => $search,
                'warehouse_id' => $warehouseId ?: 'all',
                'movement_type' => $movementType ?: 'all',
                'direction' => $direction ?: 'all',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
            ],
        ]);
    }

    /**
     * Display the read-only, filterable physical stock balances.
     */
    public function balances(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $warehouseId = (string) $request->query('warehouse_id', 'all');
        $stockStatus = (string) $request->query('stock_status', 'all');

        $query = StockBalance::query()
            ->where('business_id', $businessId)
            ->with([
                'warehouse:id,name,code',
                'variant:id,product_id,sku,name,base_unit_id',
                'variant.product:id,name,code',
                'variant.baseUnit:id,name,short_name',
            ])
            ->latest('updated_at');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->whereHas('variant', fn ($v) => $v->where('sku', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))
                    ->orWhereHas('variant.product', fn ($p) => $p->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            });
        }

        if ($warehouseId !== '' && $warehouseId !== 'all') {
            $query->where('warehouse_id', (int) $warehouseId);
        }

        if ($stockStatus === 'in_stock') {
            $query->where('quantity_on_hand', '>', 0);
        } elseif ($stockStatus === 'out_of_stock') {
            $query->where('quantity_on_hand', '<=', 0);
        }

        $balances = $query->paginate(25)
            ->through(fn (StockBalance $balance) => [
                'id' => $balance->id,
                'warehouse' => $balance->warehouse ? [
                    'id' => $balance->warehouse->id,
                    'name' => $balance->warehouse->name,
                    'code' => $balance->warehouse->code,
                ] : null,
                'product_name' => $balance->variant?->product?->name ?? 'Unknown Product',
                'product_code' => $balance->variant?->product?->code ?? '',
                'variant_name' => $balance->variant?->name ?? 'Default',
                'variant_sku' => $balance->variant?->sku ?? '',
                'unit_short_name' => $balance->variant?->baseUnit?->short_name ?? '',
                'on_hand_quantity' => (string) $balance->quantity_on_hand,
                'reserved_quantity' => '0',
                'available_quantity' => (string) $balance->quantity_on_hand,
                'last_movement_at' => $balance->last_movement_at?->toIso8601String(),
            ])
            ->withQueryString();

        return Inertia::render('Grocery::Inventory/Balances', [
            'balances' => $balances,
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'filters' => [
                'search' => $search,
                'warehouse_id' => $warehouseId ?: 'all',
                'stock_status' => $stockStatus ?: 'all',
            ],
        ]);
    }

    /**
     * Display the stock reconciliation diagnostic page.
     */
    public function reconciliation(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $report = session('reconciliation_report') ?? $this->reconciliationService->reconcile($businessId);

        return Inertia::render('Grocery::Inventory/Reconciliation', [
            'report' => $report,
        ]);
    }

    /**
     * Run stock balance reconciliation for the active business.
     */
    public function runReconciliation(Request $request): RedirectResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $report = $this->reconciliationService->reconcile($businessId);

        return redirect()
            ->route('grocery.inventory.reconciliation')
            ->with('reconciliation_report', $report)
            ->with('success', $report['is_consistent']
                ? 'Stock balances are consistent with the movement ledger.'
                : 'Reconciliation completed with discrepancies detected.');
    }

    /**
     * Format a stock movement record for frontend display.
     *
     * @return array<string, mixed>
     */
    protected function formatMovement(StockMovement $movement): array
    {
        return [
            'id' => $movement->id,
            'warehouse_name' => $movement->warehouse?->name ?? 'Unknown Warehouse',
            'warehouse_code' => $movement->warehouse?->code ?? '',
            'product_name' => $movement->variant?->product?->name ?? 'Unknown Product',
            'variant_name' => $movement->variant?->name ?? 'Default',
            'variant_sku' => $movement->variant?->sku ?? '',
            'movement_type' => $movement->movement_type instanceof StockMovementType
                ? $movement->movement_type->value
                : (string) $movement->movement_type,
            'movement_type_label' => $movement->movement_type instanceof StockMovementType
                ? $movement->movement_type->label()
                : (string) $movement->movement_type,
            'direction' => (string) $movement->direction,
            'quantity' => (string) $movement->quantity,
            'unit_short_name' => $movement->unit?->short_name ?? '',
            'balance_before' => (string) $movement->balance_before,
            'balance_after' => (string) $movement->balance_after,
            'notes' => $movement->notes,
            'created_at' => $movement->created_at?->toIso8601String(),
        ];
    }
}
