<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Services\FinancialPositionReportingService;

class FinancialPositionController extends Controller
{
    public function __construct(
        private readonly FinancialPositionReportingService $positionService,
    ) {}

    public function workspace(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only(['shop_id', 'warehouse_id', 'as_of_date']);
        $summary = $this->positionService->summary($businessId, $filters);

        $shops = Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']);
        $warehouses = Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']);

        return Inertia::render('Grocery::FinancialPosition/Index', [
            'activeTab' => $tab,
            'filters' => $filters,
            'summary' => $summary,
            'shops' => $shops,
            'warehouses' => $warehouses,
        ]);
    }

    public function export(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $k = $this->positionService->summary($businessId, $request->only(['shop_id', 'warehouse_id']))['kpis'];

        $csv = "Classification,Amount (BDT)\n";
        $csv .= "Liquid Funds,{$k['liquid_funds']}\n";
        $csv .= "Customer Receivables,{$k['customer_receivables']}\n";
        $csv .= "Inventory Carrying Value,{$k['inventory_value']}\n";
        $csv .= "Supplier Advances,{$k['supplier_advances']}\n";
        $csv .= "Total Current Assets,{$k['total_current_assets']}\n";
        $csv .= "Supplier Payables,{$k['supplier_payables']}\n";
        $csv .= "Expense Obligations,{$k['expense_obligations']}\n";
        $csv .= "Customer Advances,{$k['customer_advances']}\n";
        $csv .= "Total Current Liabilities,{$k['total_current_liabilities']}\n";
        $csv .= "Working Capital,{$k['working_capital']}\n";
        $csv .= "Known Net Assets,{$k['net_assets']}\n";

        return Response::make($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="financial-position.csv"',
        ]);
    }

    public function pdf(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $summary = $this->positionService->summary($businessId, $request->only(['shop_id', 'warehouse_id']));

        return response()->view('grocery::receipts.financial-position-statement', [
            'summary' => $summary,
            'generatedAt' => now()->timezone('Asia/Dhaka')->format('d M Y, h:i A'),
            'generatedBy' => $request->user()->name,
        ]);
    }
}
