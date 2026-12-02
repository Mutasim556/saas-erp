<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceCostAllocation;
use Modules\Grocery\Models\SaleInvoiceStockAllocation;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;

class StockBalanceReconciliationService
{
    public const SCALE = 6;

    public function reconcile(int $businessId): array
    {
        return DB::transaction(function () use ($businessId): array {
            $movements = StockMovement::query()
                ->forBusiness($businessId)
                ->get(['variant_id', 'warehouse_id', 'direction', 'base_quantity']);

            $expected = [];
            foreach ($movements as $m) {
                $key = "{$m->variant_id}:{$m->warehouse_id}";
                if (! isset($expected[$key])) {
                    $expected[$key] = '0';
                }
                if ($m->direction === 'in') {
                    $expected[$key] = bcadd($expected[$key], (string) $m->base_quantity, self::SCALE);
                } else {
                    $expected[$key] = bcsub($expected[$key], (string) $m->base_quantity, self::SCALE);
                }
            }

            $balances = StockBalance::query()
                ->forBusiness($businessId)
                ->get()
                ->keyBy(fn ($b) => "{$b->variant_id}:{$b->warehouse_id}");

            $missingBalances = [];
            $mismatches = [];

            foreach ($expected as $key => $expQty) {
                if (! $balances->has($key)) {
                    $missingBalances[] = ['key' => $key, 'expected' => $expQty];

                    continue;
                }
                $actual = (string) $balances->get($key)->quantity_on_hand;
                if (bccomp($expQty, $actual, self::SCALE) !== 0) {
                    $mismatches[] = [
                        'key' => $key,
                        'expected' => $expQty,
                        'actual' => $actual,
                    ];
                }
            }

            return [
                'business_id' => $businessId,
                'checked_pairs' => count($expected),
                'missing_balances' => $missingBalances,
                'mismatches' => $mismatches,
                'is_consistent' => empty($missingBalances) && empty($mismatches),
            ];
        });
    }

    /**
     * Read-only reconciliation for a sales invoice's stock deductions and cost allocations.
     */
    public function reconcileSalesInvoice(SaleInvoice $invoice): array
    {
        $issues = [];

        $lines = $invoice->lines()->get();
        $stockAllocs = SaleInvoiceStockAllocation::query()
            ->where('business_id', $invoice->business_id)
            ->where('sale_invoice_id', $invoice->id)
            ->get()
            ->keyBy('sale_invoice_line_id');

        $costAllocs = SaleInvoiceCostAllocation::query()
            ->where('business_id', $invoice->business_id)
            ->where('sale_invoice_id', $invoice->id)
            ->get()
            ->groupBy('sale_invoice_line_id');

        $expectedBaseTotal = '0.000000';
        $actualStockTotal = '0.000000';
        $actualCostTotal = '0.00';

        foreach ($lines as $line) {
            $expectedBaseTotal = bcadd($expectedBaseTotal, (string) $line->base_quantity, self::SCALE);
            $sa = $stockAllocs->get($line->id);
            if (! $sa) {
                $issues[] = "Missing stock allocation for line #{$line->id}.";
                continue;
            }
            $actualStockTotal = bcadd($actualStockTotal, (string) $sa->base_quantity, self::SCALE);
            if (bccomp((string) $line->base_quantity, (string) $sa->base_quantity, self::SCALE) !== 0) {
                $issues[] = "Base quantity mismatch on line #{$line->id}: expected {$line->base_quantity}, actual {$sa->base_quantity}.";
            }

            $lineCosts = $costAllocs->get($line->id, collect());
            $lineCostSum = '0.00';
            foreach ($lineCosts as $ca) {
                $lineCostSum = bcadd($lineCostSum, (string) $ca->allocated_cost, 2);
            }
            $actualCostTotal = bcadd($actualCostTotal, $lineCostSum, 2);
            if ($line->allocated_cost_total !== null && bccomp((string) $line->allocated_cost_total, $lineCostSum, 2) !== 0) {
                $issues[] = "Cost allocation mismatch on line #{$line->id}: expected {$line->allocated_cost_total}, actual {$lineCostSum}.";
            }
        }

        if ($invoice->total_cogs !== null && bccomp((string) $invoice->total_cogs, $actualCostTotal, 2) !== 0) {
            $issues[] = "Invoice COGS mismatch: header {$invoice->total_cogs}, allocations {$actualCostTotal}.";
        }

        $negativeBalances = StockBalance::query()
            ->where('business_id', $invoice->business_id)
            ->where('quantity_on_hand', '<', 0)
            ->count();

        if ($negativeBalances > 0) {
            $issues[] = "Detected {$negativeBalances} negative stock balance(s) in business.";
        }

        return [
            'sale_invoice_id' => $invoice->id,
            'expected_base_total' => $expectedBaseTotal,
            'actual_stock_total' => $actualStockTotal,
            'actual_cost_total' => $actualCostTotal,
            'issues' => $issues,
            'is_consistent' => empty($issues),
        ];
    }
}
