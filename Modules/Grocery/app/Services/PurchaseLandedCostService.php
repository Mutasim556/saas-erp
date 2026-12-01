<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\PurchaseExpenseAllocation;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseInvoiceExpense;
use Modules\Grocery\Models\PurchaseInvoiceItem;

class PurchaseLandedCostService
{
    public const SCALE = 6;
    public const MONEY_SCALE = 2;

    /**
     * Recalculate all discounts, taxes, expense allocations, and landed costs for a draft invoice.
     *
     * @return array<string, mixed>
     */
    public function recalculate(PurchaseInvoice $invoice): array
    {
        if ($invoice->document_status !== 'draft') {
            throw new InvalidInventoryOperationException('Only draft purchase invoices can recalculate landed costs.');
        }

        return DB::transaction(function () use ($invoice) {
            $invoice->load(['items', 'expenses']);
            $items = $invoice->items;

            if ($items->isEmpty()) {
                return [
                    'gross_merchandise_total' => '0.000000',
                    'total_line_discounts' => '0.000000',
                    'invoice_discount_amount' => '0.000000',
                    'net_merchandise_total' => '0.000000',
                    'total_recoverable_tax' => '0.000000',
                    'total_nonrecoverable_tax' => '0.000000',
                    'total_capitalizable_expenses' => '0.000000',
                    'total_operating_expenses' => '0.000000',
                    'total_landed_acquisition_value' => '0.000000',
                    'total_supplier_obligation' => '0.000000',
                    'total_third_party_obligation' => '0.000000',
                ];
            }

            $grossTotal = '0.000000';
            $totalLineDiscounts = '0.000000';
            $netAfterLineDiscounts = [];

            foreach ($items as $item) {
                $gross = (string) ($item->gross_line_amount ?? '0.000000');
                $lineDiscount = $this->calculateLineDiscount($item, $gross);
                $net = bcsub($gross, $lineDiscount, self::SCALE);

                $grossTotal = bcadd($grossTotal, $gross, self::SCALE);
                $totalLineDiscounts = bcadd($totalLineDiscounts, $lineDiscount, self::SCALE);
                $netAfterLineDiscounts[$item->id] = $net;

                $item->forceFill([
                    'line_discount_amount' => $lineDiscount,
                    'net_merchandise_amount' => $net,
                ])->save();
            }

            $netMerchandiseSum = array_reduce(
                $netAfterLineDiscounts,
                fn (string $carry, string $val) => bcadd($carry, $val, self::SCALE),
                '0.000000'
            );

            // Invoice-level discount
            $invoiceDiscountTotal = $this->calculateInvoiceDiscount($invoice, $netMerchandiseSum);
            $allocatedInvoiceDiscounts = $this->allocateByWeights($invoiceDiscountTotal, $netAfterLineDiscounts);

            $netAfterAllDiscounts = [];
            foreach ($items as $item) {
                $allocDisc = $allocatedInvoiceDiscounts[$item->id] ?? '0.000000';
                $netAfterAll = bcsub($netAfterLineDiscounts[$item->id], $allocDisc, self::SCALE);
                if (bccomp($netAfterAll, '0.000000', self::SCALE) < 0) {
                    throw new InvalidInventoryOperationException("Allocated discount exceeds net merchandise for line {$item->line_number}.");
                }
                $netAfterAllDiscounts[$item->id] = $netAfterAll;
            }

            // Tax calculation
            $taxRate = (string) ($invoice->tax_rate_percent ?? '0');
            $taxMode = $invoice->tax_calculation_mode ?? 'exclusive';
            $taxRecoverability = $invoice->tax_recoverability ?? 'nonrecoverable';

            $totalRecoverableTax = '0.000000';
            $totalNonrecoverableTax = '0.000000';
            $itemRecoverableTax = [];
            $itemNonrecoverableTax = [];
            $itemTaxableBase = [];

            foreach ($items as $item) {
                $base = $netAfterAllDiscounts[$item->id];
                $taxAmount = '0.000000';

                if (bccomp($taxRate, '0', 4) > 0 && $taxRecoverability !== 'exempt') {
                    if ($taxMode === 'inclusive') {
                        $divisor = bcadd('1', bcdiv($taxRate, '100', 8), 8);
                        $exclusiveBase = bcdiv($base, $divisor, self::SCALE);
                        $taxAmount = bcsub($base, $exclusiveBase, self::SCALE);
                        $itemTaxableBase[$item->id] = $exclusiveBase;
                    } else {
                        $taxAmount = bcmul($base, bcdiv($taxRate, '100', 8), self::SCALE);
                        $itemTaxableBase[$item->id] = $base;
                    }
                } else {
                    $itemTaxableBase[$item->id] = $base;
                }

                if ($taxRecoverability === 'recoverable') {
                    $itemRecoverableTax[$item->id] = $taxAmount;
                    $itemNonrecoverableTax[$item->id] = '0.000000';
                    $totalRecoverableTax = bcadd($totalRecoverableTax, $taxAmount, self::SCALE);
                } else {
                    $itemRecoverableTax[$item->id] = '0.000000';
                    $itemNonrecoverableTax[$item->id] = $taxAmount;
                    $totalNonrecoverableTax = bcadd($totalNonrecoverableTax, $taxAmount, self::SCALE);
                }
            }

            // Expenses
            $totalCapExpenses = '0.000000';
            $totalOpExpenses = '0.000000';
            $supplierBilledExpenses = '0.000000';
            $thirdPartyExpenses = '0.000000';
            $itemAllocatedExpenses = array_fill_keys($items->pluck('id')->all(), '0.000000');

            foreach ($invoice->expenses as $expense) {
                $amount = (string) $expense->amount;
                if ($expense->billing_source_type === 'supplier_billed') {
                    $supplierBilledExpenses = bcadd($supplierBilledExpenses, $amount, self::SCALE);
                } elseif ($expense->billing_source_type === 'third_party') {
                    $thirdPartyExpenses = bcadd($thirdPartyExpenses, $amount, self::SCALE);
                }

                if ($expense->cost_treatment === 'operating') {
                    $totalOpExpenses = bcadd($totalOpExpenses, $amount, self::SCALE);
                    continue;
                }

                $totalCapExpenses = bcadd($totalCapExpenses, $amount, self::SCALE);
                $allocs = $this->allocateExpense($expense, $items, $netAfterLineDiscounts);

                foreach ($allocs as $itemId => $allocAmt) {
                    $itemAllocatedExpenses[$itemId] = bcadd($itemAllocatedExpenses[$itemId], $allocAmt, self::SCALE);
                }
            }

            // Finalize item landed costs
            $totalLandedValue = '0.000000';
            $totalNetMerchandise = '0.000000';

            foreach ($items as $item) {
                $taxableBase = $itemTaxableBase[$item->id];
                $totalNetMerchandise = bcadd($totalNetMerchandise, $taxableBase, self::SCALE);

                $landedValue = bcadd(
                    bcadd($taxableBase, $itemNonrecoverableTax[$item->id], self::SCALE),
                    $itemAllocatedExpenses[$item->id],
                    self::SCALE
                );
                $totalLandedValue = bcadd($totalLandedValue, $landedValue, self::SCALE);

                $ratio = bcdiv((string) $item->conversion_numerator, (string) $item->conversion_denominator, 12);
                $bonusBaseQty = bcmul((string) ($item->bonus_quantity ?? '0'), $ratio, self::SCALE);
                $totalAcceptedBaseQty = bcadd((string) $item->base_quantity, $bonusBaseQty, self::SCALE);

                $landedPerBase = bccomp($totalAcceptedBaseQty, '0.000000', self::SCALE) > 0
                    ? bcdiv($landedValue, $totalAcceptedBaseQty, self::SCALE)
                    : '0.000000';

                $item->forceFill([
                    'allocated_invoice_discount' => $allocatedInvoiceDiscounts[$item->id] ?? '0.000000',
                    'allocated_expense_amount' => $itemAllocatedExpenses[$item->id],
                    'recoverable_tax_amount' => $itemRecoverableTax[$item->id],
                    'nonrecoverable_tax_amount' => $itemNonrecoverableTax[$item->id],
                    'landed_acquisition_value' => $landedValue,
                    'landed_cost_per_base_unit' => $landedPerBase,
                ])->save();
            }

            $supplierObligation = bcadd(
                bcadd($totalNetMerchandise, bcadd($totalRecoverableTax, $totalNonrecoverableTax, self::SCALE), self::SCALE),
                $supplierBilledExpenses,
                self::SCALE
            );

            $invoice->forceFill([
                'invoice_discount_amount' => $invoiceDiscountTotal,
                'total_recoverable_tax' => $totalRecoverableTax,
                'total_nonrecoverable_tax' => $totalNonrecoverableTax,
                'total_landed_acquisition_value' => $totalLandedValue,
                'total_supplier_obligation' => $supplierObligation,
                'total_third_party_obligation' => $thirdPartyExpenses,
            ])->save();

            return [
                'gross_merchandise_total' => $grossTotal,
                'total_line_discounts' => $totalLineDiscounts,
                'invoice_discount_amount' => $invoiceDiscountTotal,
                'net_merchandise_total' => $totalNetMerchandise,
                'total_recoverable_tax' => $totalRecoverableTax,
                'total_nonrecoverable_tax' => $totalNonrecoverableTax,
                'total_capitalizable_expenses' => $totalCapExpenses,
                'total_operating_expenses' => $totalOpExpenses,
                'total_landed_acquisition_value' => $totalLandedValue,
                'total_supplier_obligation' => $supplierObligation,
                'total_third_party_obligation' => $thirdPartyExpenses,
            ];
        });
    }

    private function calculateLineDiscount(PurchaseInvoiceItem $item, string $gross): string
    {
        $type = $item->discount_type ?? 'none';
        $input = (string) ($item->discount_input ?? '0');

        if (bccomp($input, '0', self::SCALE) < 0) {
            throw new InvalidInventoryOperationException("Discount cannot be negative on line {$item->line_number}.");
        }

        $discount = match ($type) {
            'fixed' => $input,
            'percentage' => bcmul($gross, bcdiv($input, '100', 8), self::SCALE),
            'per_unit' => bcmul((string) $item->quantity, $input, self::SCALE),
            default => '0.000000',
        };

        if (bccomp($discount, $gross, self::SCALE) > 0) {
            throw new InvalidInventoryOperationException("Line discount exceeds gross merchandise amount on line {$item->line_number}.");
        }

        return $discount;
    }

    private function calculateInvoiceDiscount(PurchaseInvoice $invoice, string $netSum): string
    {
        $type = $invoice->invoice_discount_type ?? 'none';
        $input = (string) ($invoice->invoice_discount_input ?? '0');

        if (bccomp($input, '0', self::SCALE) < 0) {
            throw new InvalidInventoryOperationException('Invoice discount cannot be negative.');
        }

        $discount = match ($type) {
            'fixed' => $input,
            'percentage' => bcmul($netSum, bcdiv($input, '100', 8), self::SCALE),
            default => '0.000000',
        };

        if (bccomp($discount, $netSum, self::SCALE) > 0) {
            throw new InvalidInventoryOperationException('Invoice discount exceeds net merchandise total.');
        }

        return $discount;
    }

    /**
     * @param  \Illuminate\Support\Collection<int, PurchaseInvoiceItem>  $items
     * @param  array<int, string>  $netValues
     * @return array<int, string>
     */
    private function allocateExpense(PurchaseInvoiceExpense $expense, $items, array $netValues): array
    {
        $method = $expense->allocation_method ?? 'proportional_net_value';
        $amount = (string) $expense->amount;

        if ($method === 'manual') {
            $existing = $expense->allocations()->get();
            $sum = $existing->reduce(fn (string $c, $a) => bcadd($c, (string) $a->allocated_amount, self::SCALE), '0.000000');
            if (bccomp($sum, $amount, self::MONEY_SCALE) !== 0) {
                throw new InvalidInventoryOperationException("Manual expense allocation ({$sum}) does not equal expense amount ({$amount}).");
            }
            $map = [];
            foreach ($existing as $a) {
                $map[$a->purchase_invoice_item_id] = (string) $a->allocated_amount;
            }
            return $map;
        }

        $weights = [];
        foreach ($items as $item) {
            $weights[$item->id] = match ($method) {
                'equal' => '1.000000',
                'proportional_gross_value' => (string) ($item->gross_line_amount ?? '0.000000'),
                default => $netValues[$item->id] ?? '0.000000',
            };
        }

        $allocated = $this->allocateByWeights($amount, $weights);

        PurchaseExpenseAllocation::query()
            ->where('purchase_invoice_expense_id', $expense->id)
            ->delete();

        foreach ($allocated as $itemId => $allocAmt) {
            PurchaseExpenseAllocation::create([
                'business_id' => $expense->business_id,
                'purchase_invoice_expense_id' => $expense->id,
                'purchase_invoice_item_id' => $itemId,
                'allocation_method' => $method,
                'allocation_weight' => $weights[$itemId] ?? '0.000000',
                'allocated_amount' => $allocAmt,
                'rounding_residual' => '0.000000',
                'calculation_version' => 1,
            ]);
        }

        return $allocated;
    }

    /**
     * Deterministic largest-remainder allocation to 2 decimal places (poisha), formatted to scale 6.
     *
     * @param  array<int, string>  $weights
     * @return array<int, string>
     */
    public function allocateByWeights(string $totalAmount, array $weights): array
    {
        if (bccomp($totalAmount, '0', self::SCALE) === 0 || empty($weights)) {
            return array_fill_keys(array_keys($weights), '0.000000');
        }

        $totalWeight = array_reduce($weights, fn (string $c, string $w) => bcadd($c, $w, self::SCALE), '0.000000');
        if (bccomp($totalWeight, '0', self::SCALE) <= 0) {
            throw new InvalidInventoryOperationException('Total allocation weight must be greater than zero.');
        }

        $totalCents = (int) bcmul($totalAmount, '100', 0);
        $allocatedCents = [];
        $remainders = [];
        $sumCents = 0;

        foreach ($weights as $id => $weight) {
            $exactCents = bcmul((string) $totalCents, bcdiv($weight, $totalWeight, 12), 6);
            $floorCents = (int) floor((float) $exactCents);
            $allocatedCents[$id] = $floorCents;
            $remainders[$id] = (float) $exactCents - $floorCents;
            $sumCents += $floorCents;
        }

        $residual = $totalCents - $sumCents;
        if ($residual > 0) {
            arsort($remainders, SORT_NUMERIC);
            foreach (array_keys($remainders) as $id) {
                if ($residual <= 0) {
                    break;
                }
                $allocatedCents[$id]++;
                $residual--;
            }
        }

        $result = [];
        foreach ($allocatedCents as $id => $cents) {
            $result[$id] = bcdiv((string) $cents, '100', self::SCALE);
        }

        return $result;
    }
}
