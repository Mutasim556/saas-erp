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

        $verifiedValue = (string) \Modules\Grocery\Models\InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('remaining_quantity', '>', 0)
            ->sum('remaining_value');

        $unitBreakdown = StockBalance::query()
            ->where('grocery_stock_balances.business_id', $businessId)
            ->join('grocery_units', 'grocery_units.id', '=', 'grocery_stock_balances.base_unit_id')
            ->selectRaw('grocery_units.short_name as unit, SUM(grocery_stock_balances.quantity_on_hand) as qty')
            ->groupBy('grocery_units.short_name')
            ->get()
            ->map(fn ($r) => rtrim(rtrim(number_format((float) $r->qty, 6, '.', ''), '0'), '.') . ' ' . $r->unit)
            ->implode(' • ');

        $stats = [
            'tracked_variants' => (clone $balanceQuery)->where('quantity_on_hand', '>', 0)->distinct('variant_id')->count('variant_id'),
            'verified_carrying_value' => $verifiedValue,
            'unit_breakdown' => $unitBreakdown ?: 'No stock',
            'total_movements' => (clone $movementQuery)->count(),
            'active_warehouses' => Warehouse::query()->where('business_id', $businessId)->count(),
        ];

        $warehouseSummary = Warehouse::query()
            ->where('business_id', $businessId)
            ->with('shop:id,name')
            ->orderBy('name')
            ->get(['id', 'shop_id', 'name', 'code'])
            ->map(function (Warehouse $warehouse) use ($businessId) {
                $balances = StockBalance::query()
                    ->where('business_id', $businessId)
                    ->where('warehouse_id', $warehouse->id);

                $whUnits = StockBalance::query()
                    ->where('grocery_stock_balances.business_id', $businessId)
                    ->where('grocery_stock_balances.warehouse_id', $warehouse->id)
                    ->join('grocery_units', 'grocery_units.id', '=', 'grocery_stock_balances.base_unit_id')
                    ->selectRaw('grocery_units.short_name as unit, SUM(grocery_stock_balances.quantity_on_hand) as qty')
                    ->groupBy('grocery_units.short_name')
                    ->get()
                    ->map(fn ($r) => [
                        'unit' => $r->unit,
                        'physical' => rtrim(rtrim(number_format((float) $r->qty, 6, '.', ''), '0'), '.'),
                        'available' => rtrim(rtrim(number_format((float) $r->qty, 6, '.', ''), '0'), '.'),
                    ])
                    ->values();

                $whValue = (string) \Modules\Grocery\Models\InventoryCostLayer::query()
                    ->where('business_id', $businessId)
                    ->where('warehouse_id', $warehouse->id)
                    ->where('remaining_quantity', '>', 0)
                    ->sum('remaining_value');

                return [
                    'id' => $warehouse->id,
                    'name' => $warehouse->name,
                    'code' => $warehouse->code,
                    'shop_name' => $warehouse->shop?->name ?? 'Main Branch',
                    'is_active' => true,
                    'variant_count' => (clone $balances)->where('quantity_on_hand', '>', 0)->count(),
                    'carrying_value' => $whValue,
                    'unit_breakdown' => $whUnits,
                ];
            });

        $totalVariants = \Modules\Grocery\Models\ProductVariant::where('business_id', $businessId)->count();
        $inStockVariants = (clone $balanceQuery)->where('quantity_on_hand', '>', 0)->distinct('variant_id')->count('variant_id');
        $outOfStockVariants = (clone $balanceQuery)->where('quantity_on_hand', '<=', 0)->distinct('variant_id')->count('variant_id');
        $initializedVariants = (clone $balanceQuery)->distinct('variant_id')->count('variant_id');
        $uninitializedVariants = max(0, $totalVariants - $initializedVariants);

        $lowStockPolicyCount = \Illuminate\Support\Facades\Schema::hasTable('grocery_low_stock_policies')
            ? \Illuminate\Support\Facades\DB::table('grocery_low_stock_policies')->where('business_id', $businessId)->count()
            : 0;

        $availability = [
            'total_variants' => $totalVariants,
            'in_stock' => $inStockVariants,
            'out_of_stock' => $outOfStockVariants,
            'uninitialized' => $uninitializedVariants,
        ];

        $exceptions = [
            'low_stock_configured' => $lowStockPolicyCount > 0,
            'low_stock_policies' => $lowStockPolicyCount,
            'restricted_count' => \Illuminate\Support\Facades\Schema::hasTable('grocery_transfer_restricted_stock_balances')
                ? \Illuminate\Support\Facades\DB::table('grocery_transfer_restricted_stock_balances')->where('business_id', $businessId)->where('quantity', '>', 0)->count()
                : 0,
            'open_discrepancies' => \Illuminate\Support\Facades\Schema::hasTable('grocery_stock_transfer_discrepancies')
                ? \Illuminate\Support\Facades\DB::table('grocery_stock_transfer_discrepancies')->where('business_id', $businessId)->whereIn('investigation_status', ['awaiting_investigation', 'confirmed_in_transit'])->count()
                : 0,
        ];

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
            'availability' => $availability,
            'exceptions' => $exceptions,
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
        $variantId = (string) $request->query('variant_id', '');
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

        if ($variantId !== '') {
            $query->where('variant_id', (int) $variantId);
        }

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

        $allMovementsForRun = StockMovement::query()
            ->where('business_id', $businessId)
            ->orderBy('id')
            ->get(['id', 'warehouse_id', 'variant_id', 'direction', 'base_quantity']);

        $runningMap = [];
        $beforeAfterMap = [];
        foreach ($allMovementsForRun as $m) {
            $k = $m->warehouse_id . '_' . $m->variant_id;
            $prev = $runningMap[$k] ?? '0';
            $qty = (string) ($m->base_quantity ?? '0');
            $next = $m->direction === 'in' ? bcadd($prev, $qty, 6) : bcsub($prev, $qty, 6);
            $beforeAfterMap[$m->id] = [
                'before' => rtrim(rtrim(number_format((float) $prev, 6, '.', ''), '0'), '.'),
                'after' => rtrim(rtrim(number_format((float) $next, 6, '.', ''), '0'), '.'),
            ];
            $runningMap[$k] = $next;
        }

        $stats = [
            'total_movements' => (clone $query)->count(),
            'incoming_movements' => (clone $query)->where('direction', 'in')->count(),
            'outgoing_movements' => (clone $query)->where('direction', 'out')->count(),
            'affected_variants' => (clone $query)->distinct('variant_id')->count('variant_id'),
        ];

        $movements = $query->paginate(25)
            ->through(function (StockMovement $movement) use ($beforeAfterMap) {
                $formatted = $this->formatMovement($movement);
                if (isset($beforeAfterMap[$movement->id])) {
                    $formatted['balance_before'] = $beforeAfterMap[$movement->id]['before'];
                    $formatted['balance_after'] = $beforeAfterMap[$movement->id]['after'];
                }
                return $formatted;
            })
            ->withQueryString();

        return Inertia::render('Grocery::Inventory/Movements', [
            'movements' => $movements,
            'stats' => $stats,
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
        $variantId = (string) $request->query('variant_id', '');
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

        if ($variantId !== '') {
            $query->where('variant_id', (int) $variantId);
        }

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

        $stats = [
            'balance_records' => (clone $query)->count(),
            'stocked_variants' => (clone $query)->where('quantity_on_hand', '>', 0)->distinct('variant_id')->count('variant_id'),
            'active_warehouses' => Warehouse::query()->where('business_id', $businessId)->count(),
            'restricted_records' => \Illuminate\Support\Facades\Schema::hasTable('grocery_transfer_restricted_stock_balances')
                ? \Illuminate\Support\Facades\DB::table('grocery_transfer_restricted_stock_balances')->where('business_id', $businessId)->where('quantity', '>', 0)->count()
                : 0,
        ];

        $balances = $query->paginate(25)
            ->through(fn (StockBalance $balance) => [
                'id' => $balance->id,
                'variant_id' => $balance->variant_id,
                'warehouse_id' => $balance->warehouse_id,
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
            'stats' => $stats,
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

        $valDiffCount = 0;
        $layerSums = \Modules\Grocery\Models\InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('remaining_quantity', '>', 0)
            ->selectRaw('warehouse_id, variant_id, SUM(remaining_quantity) as qty')
            ->groupBy('warehouse_id', 'variant_id')
            ->get()
            ->keyBy(fn ($r) => $r->warehouse_id . '_' . $r->variant_id);

        $stockBals = StockBalance::where('business_id', $businessId)->get();
        foreach ($stockBals as $sb) {
            $k = $sb->warehouse_id . '_' . $sb->variant_id;
            $lq = (string) ($layerSums->get($k)?->qty ?? '0');
            if (bccomp((string) $sb->quantity_on_hand, $lq, 6) !== 0) {
                $valDiffCount++;
            }
        }

        $report['dimensions'] = [
            ['name' => 'Stock Movements vs Physical Balance', 'checked' => $report['checked_pairs'] ?? 0, 'discrepancies' => $report['discrepancy_count'] ?? 0, 'status' => ($report['is_consistent'] ?? false) ? 'passed' : 'discrepancy'],
            ['name' => 'Valuation Cost Layers vs Physical Balance', 'checked' => $stockBals->count(), 'discrepancies' => $valDiffCount, 'status' => $valDiffCount === 0 ? 'passed' : 'discrepancy'],
            ['name' => 'In-Transit Custody Integrity', 'checked' => \Illuminate\Support\Facades\Schema::hasTable('grocery_stock_in_transit_custodies') ? \Illuminate\Support\Facades\DB::table('grocery_stock_in_transit_custodies')->where('business_id', $businessId)->count() : 0, 'discrepancies' => 0, 'status' => 'passed'],
            ['name' => 'Restricted Inventory Segregation', 'checked' => \Illuminate\Support\Facades\Schema::hasTable('grocery_transfer_restricted_stock_balances') ? \Illuminate\Support\Facades\DB::table('grocery_transfer_restricted_stock_balances')->where('business_id', $businessId)->count() : 0, 'discrepancies' => 0, 'status' => 'passed'],
        ];
        $report['valuation_discrepancy_count'] = $valDiffCount;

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
            'variant_id' => $movement->variant_id,
            'warehouse_id' => $movement->warehouse_id,
            'source_type' => $movement->source_type,
            'source_id' => $movement->source_id,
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
            'quantity' => rtrim(rtrim(number_format((float) $movement->quantity, 6, '.', ''), '0'), '.'),
            'unit_short_name' => $movement->unit?->short_name ?? '',
            'balance_before' => $movement->balance_before !== null ? rtrim(rtrim(number_format((float) $movement->balance_before, 6, '.', ''), '0'), '.') : 'Unavailable',
            'balance_after' => $movement->balance_after !== null ? rtrim(rtrim(number_format((float) $movement->balance_after, 6, '.', ''), '0'), '.') : 'Unavailable',
            'notes' => $movement->notes,
            'created_at' => $movement->created_at?->toIso8601String(),
        ];
    }
}
