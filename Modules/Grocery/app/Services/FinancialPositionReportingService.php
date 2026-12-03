<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\Expense;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\SaleInvoice;

class FinancialPositionReportingService
{
    public function summary(int $businessId, array $filters = []): array
    {
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;

        $liquidFunds = (float) FinancialAccount::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->sum('current_balance');

        $inventoryValue = (float) InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('is_cost_known', true)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->sum('remaining_value');

        $unknownCostLayers = (int) InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('is_cost_known', false)
            ->where('remaining_quantity', '>', 0)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->count();

        $customerReceivables = (float) SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->where('due_amount', '>', 0)
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->sum('due_amount');

        $customerAdvances = 0.0;

        $supplierPayables = (float) PurchaseInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->where('total_supplier_obligation', '>', 0)
            ->sum('total_supplier_obligation');

        $supplierAdvances = 0.0;

        $expenseObligations = (float) Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'posted')
            ->where('outstanding_amount', '>', 0)
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->sum('outstanding_amount');

        $totalCurrentAssets = $liquidFunds + $customerReceivables + $inventoryValue + $supplierAdvances;
        $totalCurrentLiabilities = $supplierPayables + $expenseObligations + $customerAdvances;
        $workingCapital = $totalCurrentAssets - $totalCurrentLiabilities;
        $netAssets = $workingCapital;

        $currentRatio = $totalCurrentLiabilities > 0.0001
            ? round($totalCurrentAssets / $totalCurrentLiabilities, 2)
            : null;
        $quickRatio = $totalCurrentLiabilities > 0.0001
            ? round(($liquidFunds + $customerReceivables) / $totalCurrentLiabilities, 2)
            : null;
        $cashRatio = $totalCurrentLiabilities > 0.0001
            ? round($liquidFunds / $totalCurrentLiabilities, 2)
            : null;

        return [
            'kpis' => [
                'liquid_funds' => number_format($liquidFunds, 2, '.', ''),
                'inventory_value' => number_format($inventoryValue, 2, '.', ''),
                'customer_receivables' => number_format($customerReceivables, 2, '.', ''),
                'supplier_advances' => number_format($supplierAdvances, 2, '.', ''),
                'total_current_assets' => number_format($totalCurrentAssets, 2, '.', ''),
                'supplier_payables' => number_format($supplierPayables, 2, '.', ''),
                'expense_obligations' => number_format($expenseObligations, 2, '.', ''),
                'customer_advances' => number_format($customerAdvances, 2, '.', ''),
                'total_current_liabilities' => number_format($totalCurrentLiabilities, 2, '.', ''),
                'working_capital' => number_format($workingCapital, 2, '.', ''),
                'net_assets' => number_format($netAssets, 2, '.', ''),
                'current_ratio' => $currentRatio,
                'quick_ratio' => $quickRatio,
                'cash_ratio' => $cashRatio,
                'unknown_cost_layers' => $unknownCostLayers,
            ],
        ];
    }
}
