<?php

namespace Modules\Grocery\Services;

use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Grocery\Models\Expense;
use Modules\Grocery\Models\SalesReturnCostAllocation;

class ProfitLossReportingService
{
    public function __construct(
        private readonly ProfitabilityReportingService $profitabilityService,
    ) {}

    public function dashboard(int $businessId, array $filters): array
    {
        $gpData = $this->profitabilityService->dashboard($businessId, $filters);
        $k = $gpData['kpis'];

        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;

        $expenseQuery = Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'posted')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($from, fn ($q) => $q->whereDate('expense_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('expense_date', '<=', $to));

        $operatingExpenses = (float) ((clone $expenseQuery)->sum('total_amount') ?? 0);
        $paidExpenses = (float) ((clone $expenseQuery)->sum('paid_amount') ?? 0);
        $outstandingExpenses = (float) ((clone $expenseQuery)->sum('outstanding_amount') ?? 0);

        $inventoryLosses = (float) ($k['impaired_cost_total'] ?? 0);
        $netSalesRevenue = (float) ($k['net_sales_revenue'] ?? 0);
        $grossProfit = (float) ($k['gross_profit'] ?? 0);

        $operatingProfit = $grossProfit - $operatingExpenses - $inventoryLosses;
        $profitBeforeTax = $operatingProfit;
        $netProfit = $profitBeforeTax;

        $operatingMarginPct = abs($netSalesRevenue) > 0.0001
            ? round(($operatingProfit / $netSalesRevenue) * 100, 2)
            : null;
        $netMarginPct = abs($netSalesRevenue) > 0.0001
            ? round(($netProfit / $netSalesRevenue) * 100, 2)
            : null;
        $expenseToRevenuePct = abs($netSalesRevenue) > 0.0001
            ? round(($operatingExpenses / $netSalesRevenue) * 100, 2)
            : null;

        return [
            'kpis' => [
                'gross_sales' => $k['gross_sales'],
                'sales_discounts' => $k['sales_discounts'],
                'return_revenue_impact' => $k['return_revenue_impact'],
                'net_sales_revenue' => $k['net_sales_revenue'],
                'net_cogs' => $k['net_cogs'],
                'gross_profit' => $k['gross_profit'],
                'gross_margin_pct' => $k['gross_margin_pct'],
                'operating_expenses' => number_format($operatingExpenses, 2, '.', ''),
                'paid_expenses' => number_format($paidExpenses, 2, '.', ''),
                'outstanding_expenses' => number_format($outstandingExpenses, 2, '.', ''),
                'inventory_losses' => number_format($inventoryLosses, 2, '.', ''),
                'operating_profit' => number_format($operatingProfit, 2, '.', ''),
                'profit_before_tax' => number_format($profitBeforeTax, 2, '.', ''),
                'net_profit' => number_format($netProfit, 2, '.', ''),
                'operating_margin_pct' => $operatingMarginPct,
                'net_margin_pct' => $netMarginPct,
                'expense_to_revenue_pct' => $expenseToRevenuePct,
                'total_sales_lines' => $k['total_sales_lines'],
                'costed_lines' => $k['costed_lines'],
                'missing_cost_lines' => $k['missing_cost_lines'],
                'cost_coverage_pct' => $k['cost_coverage_pct'],
            ],
            'by_shop' => $gpData['by_shop'],
        ];
    }

    public function expenses(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;

        return Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'posted')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->when($from, fn ($q) => $q->whereDate('expense_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('expense_date', '<=', $to))
            ->with(['shop:id,name'])
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function inventoryLosses(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return SalesReturnCostAllocation::query()
            ->where('business_id', $businessId)
            ->where('impaired_cost_amount', '>', 0)
            ->with([
                'salesReturn:id,return_number,return_date',
                'variant:id,product_id,sku',
                'variant.product:id,name',
                'warehouse:id,name',
            ])
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }
}
