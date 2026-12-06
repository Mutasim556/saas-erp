<?php

namespace Modules\Grocery\Services;

use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;

class CashFlowReportingService
{
    public function __construct(
        private readonly ProfitLossReportingService $profitLossService,
        private readonly FinancialPositionReportingService $positionService,
    ) {}

    public function summary(int $businessId, array $filters = []): array
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;

        $baseQuery = FinancialAccountTransaction::query()
            ->where('business_id', $businessId)
            ->when($from, fn ($q) => $q->whereDate('effective_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('effective_date', '<=', $to));

        $inflows = (float) ((clone $baseQuery)->where('signed_amount', '>', 0)->whereNotIn('transaction_type', ['transfer_in', 'transfer_out'])->sum('signed_amount') ?? 0);
        $outflows = abs((float) ((clone $baseQuery)->where('signed_amount', '<', 0)->whereNotIn('transaction_type', ['transfer_in', 'transfer_out'])->sum('signed_amount') ?? 0));
        $internalTransfers = abs((float) ((clone $baseQuery)->whereIn('transaction_type', ['transfer_in', 'transfer_out'])->where('signed_amount', '>', 0)->sum('signed_amount') ?? 0));

        $closingCash = (float) FinancialAccount::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->sum('current_balance');

        $netCashFlow = $inflows - $outflows;
        $openingCash = $closingCash - $netCashFlow;

        $pl = $this->profitLossService->dashboard($businessId, $filters)['kpis'];
        $pos = $this->positionService->summary($businessId, $filters)['kpis'];

        return [
            'kpis' => [
                'opening_cash' => number_format($openingCash, 2, '.', ''),
                'total_inflows' => number_format($inflows, 2, '.', ''),
                'total_outflows' => number_format($outflows, 2, '.', ''),
                'net_cash_flow' => number_format($netCashFlow, 2, '.', ''),
                'closing_cash' => number_format($closingCash, 2, '.', ''),
                'operating_cash_flow' => number_format($netCashFlow, 2, '.', ''),
                'internal_transfers' => number_format($internalTransfers, 2, '.', ''),
            ],
            'profit_vs_cash' => [
                'net_sales_revenue' => $pl['net_sales_revenue'],
                'gross_profit' => $pl['gross_profit'],
                'net_profit' => $pl['net_profit'],
                'net_cash_flow' => number_format($netCashFlow, 2, '.', ''),
                'closing_cash' => number_format($closingCash, 2, '.', ''),
                'working_capital' => $pos['working_capital'],
                'customer_receivables' => $pos['customer_receivables'],
                'supplier_payables' => $pos['supplier_payables'],
            ],
        ];
    }

    public function movements(int $businessId, array $filters = [], ?string $direction = null, int $perPage = 10): LengthAwarePaginator
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;

        return FinancialAccountTransaction::query()
            ->where('business_id', $businessId)
            ->when($direction === 'in', fn ($q) => $q->where('signed_amount', '>', 0))
            ->when($direction === 'out', fn ($q) => $q->where('signed_amount', '<', 0))
            ->when($from, fn ($q) => $q->whereDate('effective_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('effective_date', '<=', $to))
            ->with(['account:id,name,account_type'])
            ->orderByDesc('effective_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }
}
