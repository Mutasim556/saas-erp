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
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockAlert;
use Modules\Grocery\Models\StockPolicy;
use Modules\Grocery\Services\LowStockMonitoringService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LowStockController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected LowStockMonitoringService $monitoringService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $businessId = $business->id;

        $activeAlerts = StockAlert::query()
            ->where('business_id', $businessId)
            ->whereIn('status', ['active', 'acknowledged'])
            ->with(['variant.product:id,name,code', 'variant.baseUnit:id,short_name', 'policy'])
            ->latest('last_evaluated_at')
            ->get();

        $alertHistory = StockAlert::query()
            ->where('business_id', $businessId)
            ->where('status', 'resolved')
            ->with(['variant.product:id,name,code', 'variant.baseUnit:id,short_name'])
            ->latest('resolved_at')
            ->limit(50)
            ->get();

        $policies = StockPolicy::query()
            ->where('business_id', $businessId)
            ->with(['variant.product:id,name,code', 'variant.baseUnit:id,short_name', 'shop:id,name', 'warehouse:id,name'])
            ->latest('id')
            ->get();

        $stats = [
            'monitored_policies' => $policies->where('monitoring_enabled', true)->count(),
            'active_alerts' => $activeAlerts->count(),
            'critical_alerts' => $activeAlerts->whereIn('severity', ['critical_stock', 'out_of_stock'])->count(),
            'low_stock_alerts' => $activeAlerts->where('severity', 'low_stock')->count(),
        ];

        return Inertia::render('Grocery::LowStock/Index', [
            'activeAlerts' => $activeAlerts,
            'alertHistory' => $alertHistory,
            'policies' => $policies,
            'stats' => $stats,
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->with(['product:id,name', 'baseUnit:id,short_name'])
                ->orderBy('sku')
                ->get(['id', 'product_id', 'base_unit_id', 'name', 'sku']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
        ]);
    }

    public function storePolicy(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'scope_type' => ['required', 'in:business,shop,warehouse'],
            'shop_id' => ['nullable', 'integer'],
            'warehouse_id' => ['nullable', 'integer'],
            'safety_stock' => ['nullable', 'numeric', 'gte:0'],
            'minimum_stock' => ['nullable', 'numeric', 'gte:0'],
            'reorder_point' => ['nullable', 'numeric', 'gte:0'],
            'target_stock' => ['nullable', 'numeric', 'gte:0'],
            'maximum_stock' => ['nullable', 'numeric', 'gte:0'],
            'minimum_order_quantity' => ['nullable', 'numeric', 'gt:0'],
            'lead_time_days' => ['nullable', 'integer', 'min:0', 'max:365'],
        ]);

        StockPolicy::create([
            'business_id' => $businessId,
            'variant_id' => (int) $validated['variant_id'],
            'scope_type' => $validated['scope_type'],
            'shop_id' => $validated['scope_type'] === 'shop' ? (int) $validated['shop_id'] : null,
            'warehouse_id' => $validated['scope_type'] === 'warehouse' ? (int) $validated['warehouse_id'] : null,
            'safety_stock' => $validated['safety_stock'] ?? null,
            'minimum_stock' => $validated['minimum_stock'] ?? null,
            'reorder_point' => $validated['reorder_point'] ?? null,
            'target_stock' => $validated['target_stock'] ?? null,
            'maximum_stock' => $validated['maximum_stock'] ?? null,
            'minimum_order_quantity' => $validated['minimum_order_quantity'] ?? null,
            'lead_time_days' => (int) ($validated['lead_time_days'] ?? 0),
            'monitoring_enabled' => true,
            'notification_enabled' => true,
            'status' => 'active',
            'created_by' => $request->user()->id,
            'updated_by' => $request->user()->id,
        ]);

        return redirect()
            ->route('grocery.low-stock.index')
            ->with('success', 'Stock policy created.');
    }

    public function evaluate(Request $request): RedirectResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $res = $this->monitoringService->evaluateBusiness($business);

        return redirect()
            ->route('grocery.low-stock.index')
            ->with('success', "Evaluated {$res['evaluated']} policies ({$res['created']} new alerts, {$res['resolved']} resolved).");
    }

    public function acknowledge(Request $request, StockAlert $alert): RedirectResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $alert->business_id === $businessId, 404);

        $alert->update([
            'status' => 'acknowledged',
            'acknowledged_by' => $request->user()->id,
            'acknowledged_at' => now(),
        ]);

        return redirect()
            ->route('grocery.low-stock.index')
            ->with('success', 'Alert acknowledged.');
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $alerts = StockAlert::query()
            ->where('business_id', $businessId)
            ->whereIn('status', ['active', 'acknowledged'])
            ->with(['variant.product:id,name', 'variant.baseUnit:id,short_name'])
            ->get();

        return response()->streamDownload(function () use ($alerts) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, [
                'Product',
                'Variant',
                'SKU',
                'Scope',
                'Severity',
                'Monitored Quantity',
                'Threshold',
                'Recommended Replenishment',
                'Unit',
                'Status',
            ]);

            foreach ($alerts as $a) {
                fputcsv($handle, [
                    $a->variant?->product?->name ?? '',
                    $a->variant?->name ?? '',
                    $a->variant?->sku ?? '',
                    "{$a->monitoring_scope_type} #{$a->monitoring_scope_id}",
                    $a->severity,
                    $a->monitored_quantity,
                    $a->applicable_threshold,
                    $a->recommended_quantity,
                    $a->variant?->baseUnit?->short_name ?? '',
                    $a->status,
                ]);
            }

            fclose($handle);
        }, 'low-stock-alerts-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
