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
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\InventoryValuationMovement;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Services\InventoryValuationService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ValuationController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected InventoryValuationService $valuationService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $warehouseId = (string) $request->query('warehouse_id', 'all');
        $search = trim((string) $request->query('search', ''));
        $completeness = (string) $request->query('completeness', 'all');

        $balanceQuery = InventoryValuationBalance::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name,name_bn,code', 'variant.baseUnit:id,short_name', 'warehouse:id,name,code'])
            ->when($warehouseId !== 'all' && $warehouseId !== '', fn ($q) => $q->where('warehouse_id', (int) $warehouseId))
            ->when($completeness !== 'all' && $completeness !== '', fn ($q) => $q->where('cost_completeness_status', $completeness))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(fn ($sub) => $sub
                    ->whereHas('variant', fn ($v) => $v->where('sku', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))
                    ->orWhereHas('variant.product', fn ($p) => $p->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%")));
            });

        $balances = $balanceQuery->get();

        $stockBalances = \Modules\Grocery\Models\StockBalance::query()
            ->where('business_id', $businessId)
            ->when($warehouseId !== 'all' && $warehouseId !== '', fn ($q) => $q->where('warehouse_id', (int) $warehouseId))
            ->get()
            ->keyBy(fn ($r) => $r->warehouse_id . '_' . $r->variant_id);

        $layerSums = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('remaining_quantity', '>', 0)
            ->when($warehouseId !== 'all' && $warehouseId !== '', fn ($q) => $q->where('warehouse_id', (int) $warehouseId))
            ->selectRaw('warehouse_id, variant_id, SUM(remaining_quantity) as layer_qty, SUM(remaining_value) as layer_val')
            ->groupBy('warehouse_id', 'variant_id')
            ->get()
            ->keyBy(fn ($r) => $r->warehouse_id . '_' . $r->variant_id);

        $knownTotal = '0.000000';
        $discrepancyCount = 0;
        foreach ($balances as $b) {
            $key = $b->warehouse_id . '_' . $b->variant_id;
            $layerSum = $layerSums->get($key);
            if ($layerSum && bccomp((string) $b->known_inventory_value, '0', 6) === 0 && bccomp((string) $layerSum->layer_val, '0', 6) > 0) {
                $b->known_inventory_value = (string) $layerSum->layer_val;
                $b->valued_quantity = (string) $layerSum->layer_qty;
                if (bccomp((string) $layerSum->layer_qty, '0', 6) > 0) {
                    $b->weighted_average_cost = bcdiv((string) $layerSum->layer_val, (string) $layerSum->layer_qty, 6);
                }
            }
            $physQty = (string) ($stockBalances->get($key)?->quantity_on_hand ?? '0');
            $diffQty = bcsub($physQty, (string) $b->valued_quantity, 6);
            $b->setAttribute('physical_quantity', $physQty);
            $b->setAttribute('quantity_discrepancy', $diffQty);
            $b->setAttribute('reconciliation_status', bccomp($diffQty, '0', 6) === 0 ? 'matched' : 'discrepancy');
            if (bccomp($diffQty, '0', 6) !== 0) {
                $discrepancyCount++;
            }
            $knownTotal = bcadd($knownTotal, (string) $b->known_inventory_value, 6);
        }

        $stats = [
            'known_inventory_value' => $knownTotal,
            'fully_valued' => $balances->where('cost_completeness_status', 'fully_valued')->count(),
            'partially_valued' => $balances->where('cost_completeness_status', 'partially_valued')->count(),
            'unvalued' => $balances->where('cost_completeness_status', 'unvalued')->count(),
            'active_layers' => InventoryCostLayer::query()->where('business_id', $businessId)->where('remaining_quantity', '>', 0)->count(),
            'discrepancies' => $discrepancyCount,
        ];

        $layers = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name', 'warehouse:id,name', 'batch:id,batch_code'])
            ->latest('id')
            ->limit(50)
            ->get();

        $movements = InventoryValuationMovement::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name', 'warehouse:id,name', 'creator:id,name'])
            ->latest('id')
            ->limit(50)
            ->get();

        $hasValuedHistory = InventoryValuationMovement::query()->where('business_id', $businessId)->exists();

        return Inertia::render('Grocery::Valuation/Index', [
            'balances' => $balances,
            'stats' => $stats,
            'layers' => $layers,
            'movements' => $movements,
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'costingMethod' => $this->valuationService->resolveMethod($businessId)->value,
            'hasValuedHistory' => $hasValuedHistory,
            'filters' => [
                'warehouse_id' => $warehouseId ?: 'all',
                'search' => $search,
                'completeness' => $completeness ?: 'all',
            ],
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $hasValuedHistory = InventoryValuationMovement::query()->where('business_id', $businessId)->exists();

        if ($hasValuedHistory) {
            return back()->with('error', 'Costing method cannot be changed after valued inventory history exists.');
        }

        $validated = $request->validate([
            'costing_method' => ['required', 'in:weighted_average,fifo'],
        ]);

        InventoryCostingSetting::updateOrCreate(
            ['business_id' => $businessId],
            [
                'costing_method' => $validated['costing_method'],
                'updated_by' => $request->user()->id,
            ],
        );

        return redirect()
            ->route('grocery.valuation.index')
            ->with('success', 'Inventory costing method updated.');
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $balances = InventoryValuationBalance::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name', 'variant.baseUnit:id,short_name', 'warehouse:id,name'])
            ->get();

        return response()->streamDownload(function () use ($balances) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, [
                'Product',
                'Variant',
                'SKU',
                'Warehouse',
                'Costing Method',
                'Valued Quantity',
                'Unresolved Quantity',
                'Known Inventory Value (BDT)',
                'Completeness',
            ]);

            foreach ($balances as $b) {
                fputcsv($handle, [
                    $b->variant?->product?->name ?? '',
                    $b->variant?->name ?? '',
                    $b->variant?->sku ?? '',
                    $b->warehouse?->name ?? '',
                    $b->costing_method,
                    $b->valued_quantity,
                    $b->unresolved_cost_quantity,
                    $b->known_inventory_value,
                    $b->cost_completeness_status,
                ]);
            }

            fclose($handle);
        }, 'inventory-valuation-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function pdf(Request $request)
    {
        Gate::authorize('create', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $balances = InventoryValuationBalance::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name', 'variant.baseUnit:id,short_name', 'warehouse:id,name'])
            ->get();

        $layerSums = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('remaining_quantity', '>', 0)
            ->selectRaw('warehouse_id, variant_id, SUM(remaining_quantity) as layer_qty, SUM(remaining_value) as layer_val')
            ->groupBy('warehouse_id', 'variant_id')
            ->get()
            ->keyBy(fn ($r) => $r->warehouse_id . '_' . $r->variant_id);

        $knownTotal = '0.000000';
        foreach ($balances as $b) {
            $ls = $layerSums->get($b->warehouse_id . '_' . $b->variant_id);
            if ($ls && bccomp((string) $b->known_inventory_value, '0', 6) === 0 && bccomp((string) $ls->layer_val, '0', 6) > 0) {
                $b->known_inventory_value = (string) $ls->layer_val;
                $b->valued_quantity = (string) $ls->layer_qty;
                if (bccomp((string) $ls->layer_qty, '0', 6) > 0) {
                    $b->weighted_average_cost = bcdiv((string) $ls->layer_val, (string) $ls->layer_qty, 6);
                }
            }
            $knownTotal = bcadd($knownTotal, (string) $b->known_inventory_value, 6);
        }

        $html = view('grocery::receipts.inventory-valuation', [
            'balances' => $balances,
            'knownTotal' => $knownTotal,
            'costingMethod' => $this->valuationService->resolveMethod($businessId)->value,
        ])->render();

        $mpdf = new \Mpdf\Mpdf(['mode' => 'utf-8', 'format' => 'A4']);
        $mpdf->WriteHTML($html);

        return response($mpdf->Output('inventory-valuation-report.pdf', 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="inventory-valuation-report.pdf"',
        ]);
    }
}
