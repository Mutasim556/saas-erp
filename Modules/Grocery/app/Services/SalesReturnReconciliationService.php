<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnLine;

class SalesReturnReconciliationService
{
    public const SCALE = 6;

    /**
     * Read-only reconciliation audit for a posted SalesReturn.
     *
     * @return array<string, mixed>
     */
    public function reconcile(SalesReturn $salesReturn): array
    {
        $salesReturn->loadMissing(['lines.saleInvoiceLine', 'lines.conditions', 'refunds', 'costAllocations']);

        $discrepancies = [];

        // 1. Line quantities & cumulative limits
        $lineLimitPassed = true;
        $conditionSplitPassed = true;
        foreach ($salesReturn->lines as $line) {
            $invLine = $line->saleInvoiceLine;
            if (! $invLine) {
                $lineLimitPassed = false;
                $discrepancies[] = "Orphan return line #{$line->id}: missing original invoice line.";
                continue;
            }

            $cumReturned = SalesReturnLine::query()
                ->join('grocery_sales_returns as sr', 'sr.id', '=', 'grocery_sales_return_lines.sales_return_id')
                ->where('grocery_sales_return_lines.business_id', $salesReturn->business_id)
                ->where('grocery_sales_return_lines.sale_invoice_line_id', $invLine->id)
                ->where('sr.document_status', 'posted')
                ->sum('grocery_sales_return_lines.return_quantity');

            if (bccomp(number_format((float) $cumReturned, self::SCALE, '.', ''), (string) $invLine->quantity, self::SCALE) > 0) {
                $lineLimitPassed = false;
                $discrepancies[] = "Line #{$line->id} cumulative returned quantity ({$cumReturned}) exceeds sold quantity ({$invLine->quantity}).";
            }

            $condSum = number_format((float) $line->conditions->sum('base_quantity'), self::SCALE, '.', '');
            if (bccomp($condSum, (string) $line->base_quantity, self::SCALE) !== 0) {
                $conditionSplitPassed = false;
                $discrepancies[] = "Line #{$line->id} condition split ({$condSum}) does not match base quantity ({$line->base_quantity}).";
            }
        }

        // 2. Settlement sum vs total_return_entitlement
        $refundSum = number_format((float) $salesReturn->refunds->whereIn('refund_status', ['confirmed', 'pending', 'reconciled'])->sum('amount'), 2, '.', '');
        $settlementPassed = true;
        if ($salesReturn->document_status === 'posted' && bccomp($refundSum, (string) $salesReturn->total_return_entitlement, 2) !== 0) {
            $settlementPassed = false;
            $discrepancies[] = "Settlement allocations ({$refundSum}) do not equal total return entitlement ({$salesReturn->total_return_entitlement}).";
        }

        // 3. Cost allocation reconciliation
        $restoredAlloc = number_format((float) $salesReturn->costAllocations->sum('restored_cost_amount'), self::SCALE, '.', '');
        $impairedAlloc = number_format((float) $salesReturn->costAllocations->sum('impaired_cost_amount'), self::SCALE, '.', '');
        $costPassed = true;

        if (bccomp($restoredAlloc, (string) $salesReturn->restored_cost_total, self::SCALE) !== 0) {
            $costPassed = false;
            $discrepancies[] = "Restored cost allocation ({$restoredAlloc}) differs from header ({$salesReturn->restored_cost_total}).";
        }
        if (bccomp($impairedAlloc, (string) $salesReturn->impaired_cost_total, self::SCALE) !== 0) {
            $costPassed = false;
            $discrepancies[] = "Impaired cost allocation ({$impairedAlloc}) differs from header ({$salesReturn->impaired_cost_total}).";
        }

        $checks = [
            [
                'key' => 'line_limits',
                'label' => 'Original Invoice Return Quantity Limits',
                'passed' => $lineLimitPassed,
                'expected' => 'Cumulative returned <= sold',
                'actual' => $lineLimitPassed ? 'Within limits' : 'Exceeded',
            ],
            [
                'key' => 'condition_splits',
                'label' => 'Line Condition Splits vs Base Quantity',
                'passed' => $conditionSplitPassed,
                'expected' => 'Sum of condition base qty = line base qty',
                'actual' => $conditionSplitPassed ? 'Matched' : 'Mismatch',
            ],
            [
                'key' => 'settlement_balance',
                'label' => 'Return Entitlement vs Settlement Allocations',
                'passed' => $settlementPassed,
                'expected' => number_format((float) $salesReturn->total_return_entitlement, 2, '.', ''),
                'actual' => $refundSum,
            ],
            [
                'key' => 'cost_allocations',
                'label' => 'Cost Allocations vs Header Totals',
                'passed' => $costPassed,
                'expected' => 'Restored ' . number_format((float) $salesReturn->restored_cost_total, 2, '.', '') . ' / Impaired ' . number_format((float) $salesReturn->impaired_cost_total, 2, '.', ''),
                'actual' => 'Restored ' . number_format((float) $restoredAlloc, 2, '.', '') . ' / Impaired ' . number_format((float) $impairedAlloc, 2, '.', ''),
            ],
        ];

        return [
            'reconciled' => count($discrepancies) === 0,
            'discrepancies' => $discrepancies,
            'checks' => $checks,
            'summary' => [
                'total_return_entitlement' => $salesReturn->total_return_entitlement,
                'settlement_sum' => $refundSum,
                'restored_cost_total' => $salesReturn->restored_cost_total,
                'impaired_cost_total' => $salesReturn->impaired_cost_total,
            ],
        ];
    }
}
