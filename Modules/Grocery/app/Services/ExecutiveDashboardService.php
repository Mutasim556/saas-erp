<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\SaleInvoice;

class ExecutiveDashboardService
{
    public function __construct(
        private readonly ProfitLossReportingService $profitLossService,
        private readonly ProfitabilityReportingService $profitabilityService,
        private readonly FinancialPositionReportingService $positionService,
        private readonly CashFlowReportingService $cashFlowService,
    ) {}

    public function overview(int $businessId, array $filters = []): array
    {
        $from = $filters['date_from'] ?? now()->timezone('Asia/Dhaka')->startOfMonth()->toDateString();
        $to = $filters['date_to'] ?? now()->timezone('Asia/Dhaka')->toDateString();
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;

        $scope = array_merge($filters, ['date_from' => $from, 'date_to' => $to]);
        $pl = $this->profitLossService->dashboard($businessId, $scope)['kpis'];
        $pos = $this->positionService->summary($businessId, $scope)['kpis'];
        $cf = $this->cashFlowService->summary($businessId, $scope)['kpis'];

        $salesCount = SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->whereDate('invoice_date', '>=', $from)
            ->whereDate('invoice_date', '<=', $to)
            ->count();

        $purchaseCount = PurchaseInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->whereDate('invoice_date', '>=', $from)
            ->whereDate('invoice_date', '<=', $to)
            ->count();

        $activeProducts = Product::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->count();

        $dailyTrend = SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->whereDate('invoice_date', '>=', $from)
            ->whereDate('invoice_date', '<=', $to)
            ->selectRaw('DATE(invoice_date) as date, SUM(net_sales_excluding_tax) as net_sales, SUM(total_cogs) as cogs, SUM(total_gross_profit) as gross_profit')
            ->groupByRaw('DATE(invoice_date)')
            ->orderBy('date')
            ->get();

        $topProducts = $this->profitabilityService->productProfitability($businessId, $scope, 5)->items();

        $recentSales = SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->limit(5)
            ->get(['id', 'invoice_number', 'invoice_date', 'net_sales_excluding_tax', 'total_gross_profit']);

        return [
            'period' => ['from' => $from, 'to' => $to],
            'kpis' => [
                'net_sales_revenue' => $pl['net_sales_revenue'],
                'gross_profit' => $pl['gross_profit'],
                'gross_margin_pct' => $pl['gross_margin_pct'],
                'net_profit' => $pl['net_profit'],
                'net_margin_pct' => $pl['net_margin_pct'],
                'operating_expenses' => $pl['operating_expenses'],
                'liquid_funds' => $pos['liquid_funds'],
                'inventory_value' => $pos['inventory_value'],
            ],
            'completeness' => [
                'total_sales_lines' => (int) ($pl['total_sales_lines'] ?? 0),
                'costed_lines' => (int) ($pl['costed_lines'] ?? 0),
                'missing_cost_lines' => (int) ($pl['missing_cost_lines'] ?? 0),
                'cost_coverage_pct' => $pl['cost_coverage_pct'],
                'unknown_cost_layers' => (int) ($pos['unknown_cost_layers'] ?? 0),
            ],
            'operational' => [
                'posted_sales_count' => $salesCount,
                'posted_purchase_count' => $purchaseCount,
                'active_products' => $activeProducts,
                'customer_receivables' => $pos['customer_receivables'],
                'supplier_payables' => $pos['supplier_payables'],
                'working_capital' => $pos['working_capital'],
                'net_cash_flow' => $cf['net_cash_flow'],
                'missing_cost_lines' => (int) ($pl['missing_cost_lines'] ?? 0),
                'unknown_cost_layers' => (int) ($pos['unknown_cost_layers'] ?? 0),
            ],
            'daily_trend' => $dailyTrend,
            'top_products' => $topProducts,
            'recent_sales' => $recentSales,
        ];
    }
}
