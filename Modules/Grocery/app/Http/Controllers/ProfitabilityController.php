<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Services\ProfitabilityReportingService;

class ProfitabilityController extends Controller
{
    public function __construct(
        private readonly ProfitabilityReportingService $profitabilityService,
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
            'search',
            'per_page',
        ]);
        $perPage = min(100, max(10, (int) ($filters['per_page'] ?? 10)));

        $dashboard = $this->profitabilityService->dashboard($businessId, $filters);
        $products = $this->profitabilityService->productProfitability($businessId, $filters, $perPage);
        $categories = $this->profitabilityService->categoryProfitability($businessId, $filters, $perPage);
        $invoices = $this->profitabilityService->invoiceProfitability($businessId, $filters, $perPage);
        $returns = $this->profitabilityService->returnImpacts($businessId, $filters, $perPage);

        $shops = Shop::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name']);

        $warehouses = Warehouse::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('Grocery::Profitability/Index', [
            'activeTab' => $tab,
            'filters' => array_merge($filters, ['per_page' => $perPage]),
            'dashboard' => $dashboard,
            'products' => $products,
            'categories' => $categories,
            'invoices' => $invoices,
            'returns' => $returns,
            'shops' => $shops,
            'warehouses' => $warehouses,
        ]);
    }

    public function export(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only(['date_from', 'date_to', 'shop_id', 'warehouse_id', 'search']);
        $rows = $this->profitabilityService->productProfitability($businessId, $filters, 500)->items();

        $csv = "Product,SKU,Net Qty,Gross Sales,Discounts,Net Sales,Historical COGS,Gross Profit\n";
        foreach ($rows as $row) {
            $name = str_replace('"', '""', (string) ($row->product_name ?? ''));
            $csv .= "\"{$name}\",\"{$row->sku}\",{$row->net_qty},{$row->gross_sales},{$row->discounts},{$row->net_sales},{$row->cogs},{$row->gross_profit}\n";
        }

        return Response::make($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="gross-profit-report.csv"',
        ]);
    }

    public function pdf(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only(['date_from', 'date_to', 'shop_id', 'warehouse_id']);
        $dashboard = $this->profitabilityService->dashboard($businessId, $filters);

        return response()->view('grocery::receipts.profitability-statement', [
            'dashboard' => $dashboard,
            'filters' => $filters,
            'generatedAt' => now()->timezone('Asia/Dhaka')->format('d M Y, h:i A'),
            'generatedBy' => $request->user()->name,
        ]);
    }
}
