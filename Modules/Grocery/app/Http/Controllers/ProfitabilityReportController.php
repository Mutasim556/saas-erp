<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\ProfitabilityReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfitabilityReportController extends Controller
{
    public function __construct(
        protected ProfitabilityReportService $reportService
    ) {
    }

    public function index(Request $request, string $tab = 'overview'): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $this->reportService->normalizeFilters($request->all(), $tab);
        $activeTab = $filters['tab'];

        $data = match ($activeTab) {
            'products' => $this->reportService->products($businessId, $filters),
            'categories-brands' => $this->reportService->categoriesBrands($businessId, $filters),
            'shops' => $this->reportService->shops($businessId, $filters),
            'sales-channels' => $this->reportService->salesChannels($businessId, $filters),
            'customers' => $this->reportService->customers($businessId, $filters),
            'cost-prices' => $this->reportService->costPrices($businessId, $filters),
            'discounts-returns' => $this->reportService->discountsReturns($businessId, $filters),
            'margin-alerts' => $this->reportService->marginAlerts($businessId, $filters),
            'reconciliation' => $this->reportService->reconciliation($businessId, $filters),
            default => $this->reportService->overview($businessId, $filters),
        };

        return Inertia::render('Grocery::Reports/Profitability/Index', [
            'filters' => $filters,
            'filterOptions' => $this->reportService->filterOptions($businessId),
            'reportData' => $data,
        ]);
    }

    public function preview(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $this->reportService->normalizeFilters($request->all());
        $overview = $this->reportService->overview($businessId, $filters);
        $products = $this->reportService->products($businessId, array_merge($filters, ['per_page' => 100]));

        return response()->view('grocery::receipts.profitability-report', [
            'filters' => $filters,
            'overview' => $overview,
            'rows' => $products['rows'],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $this->reportService->normalizeFilters($request->all());
        $products = $this->reportService->products($businessId, array_merge($filters, ['per_page' => 100]));

        $filename = 'profitability-report-' . now()->format('Y-m-d-His') . '.csv';

        return response()->streamDownload(function () use ($products) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Product',
                'SKU',
                'Category',
                'Brand',
                'Sold Qty',
                'Net Revenue',
                'Historical COGS',
                'Gross Profit',
                'Gross Margin %',
                'Markup %',
                'Status',
            ]);

            foreach ($products['rows'] as $row) {
                fputcsv($handle, [
                    $row['product_name'],
                    $row['sku'],
                    $row['category_name'],
                    $row['brand_name'],
                    $row['sold_qty'],
                    number_format((float) $row['net_revenue'], 2, '.', ''),
                    number_format((float) $row['historical_cogs'], 2, '.', ''),
                    number_format((float) $row['gross_profit'], 2, '.', ''),
                    number_format((float) $row['gross_margin'], 2, '.', ''),
                    number_format((float) $row['markup'], 2, '.', ''),
                    $row['status'],
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function resolveBusinessId(Request $request): int
    {
        if (function_exists('current_business_id') && current_business_id()) {
            return (int) current_business_id();
        }
        $sessionId = $request->session()->get('current_business_id');
        if ($sessionId) {
            return (int) $sessionId;
        }
        $user = $request->user();
        if ($user && method_exists($user, 'businesses')) {
            return (int) ($user->businesses()->first()?->id ?? 0);
        }

        return 0;
    }
}
