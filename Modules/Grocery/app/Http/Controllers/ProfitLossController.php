<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Services\ProfitLossReportingService;

class ProfitLossController extends Controller
{
    public function __construct(
        private readonly ProfitLossReportingService $profitLossService,
    ) {}

    public function workspace(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only([
            'date_from',
            'date_to',
            'shop_id',
            'warehouse_id',
            'per_page',
        ]);
        $perPage = min(100, max(10, (int) ($filters['per_page'] ?? 10)));

        $dashboard = $this->profitLossService->dashboard($businessId, $filters);
        $expenses = $this->profitLossService->expenses($businessId, $filters, $perPage);
        $inventoryLosses = $this->profitLossService->inventoryLosses($businessId, $filters, $perPage);

        $shops = Shop::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name']);

        $warehouses = Warehouse::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('Grocery::ProfitLoss/Index', [
            'activeTab' => $tab,
            'filters' => array_merge($filters, ['per_page' => $perPage]),
            'dashboard' => $dashboard,
            'expenses' => $expenses,
            'inventoryLosses' => $inventoryLosses,
            'shops' => $shops,
            'warehouses' => $warehouses,
        ]);
    }

    public function export(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only(['date_from', 'date_to', 'shop_id', 'warehouse_id']);
        $k = $this->profitLossService->dashboard($businessId, $filters)['kpis'];

        $csv = "Line Item,Amount (BDT)\n";
        $csv .= "Gross Sales,{$k['gross_sales']}\n";
        $csv .= "Sales Discounts,-{$k['sales_discounts']}\n";
        $csv .= "Return Revenue Adjustments,-{$k['return_revenue_impact']}\n";
        $csv .= "Net Sales Revenue,{$k['net_sales_revenue']}\n";
        $csv .= "Net Cost of Goods Sold,-{$k['net_cogs']}\n";
        $csv .= "Gross Profit,{$k['gross_profit']}\n";
        $csv .= "Operating Expenses,-{$k['operating_expenses']}\n";
        $csv .= "Inventory Losses,-{$k['inventory_losses']}\n";
        $csv .= "Operating Profit,{$k['operating_profit']}\n";
        $csv .= "Net Profit,{$k['net_profit']}\n";

        return Response::make($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="profit-loss-statement.csv"',
        ]);
    }

    public function pdf(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only(['date_from', 'date_to', 'shop_id', 'warehouse_id']);
        $dashboard = $this->profitLossService->dashboard($businessId, $filters);

        return response()->view('grocery::receipts.profit-loss-statement', [
            'dashboard' => $dashboard,
            'filters' => $filters,
            'generatedAt' => now()->timezone('Asia/Dhaka')->format('d M Y, h:i A'),
            'generatedBy' => $request->user()->name,
        ]);
    }
}
