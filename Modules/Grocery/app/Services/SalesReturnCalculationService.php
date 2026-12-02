<?php

namespace Modules\Grocery\Services;

use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\SalesReturnLine;

class SalesReturnCalculationService
{
    public const SCALE = 6;

    /**
     * Compute authoritative, snapshot-driven return amounts for requested lines using
     * exact integer poisha arithmetic & deterministic residual capping.
     *
     * @param  array<int, array<string, mixed>>  $requestedLines
     * @return array<string, mixed>
     */
    public function calculate(
        SaleInvoice $invoice,
        array $requestedLines,
        bool $isWithoutPhysicalReturn = false,
    ): array {
        if (empty($requestedLines)) {
            throw ValidationException::withMessages(['lines' => 'At least one return line is required.']);
        }

        $invoice->loadMissing('lines.variant.baseUnit');
        $invoiceLines = $invoice->lines->keyBy('id');

        $alreadyPosted = SalesReturnLine::query()
            ->join('grocery_sales_returns as sr', 'sr.id', '=', 'grocery_sales_return_lines.sales_return_id')
            ->where('grocery_sales_return_lines.business_id', $invoice->business_id)
            ->where('sr.sale_invoice_id', $invoice->id)
            ->where('sr.document_status', 'posted')
            ->groupBy('grocery_sales_return_lines.sale_invoice_line_id')
            ->selectRaw('
                grocery_sales_return_lines.sale_invoice_line_id,
                SUM(grocery_sales_return_lines.return_quantity) as qty,
                SUM(grocery_sales_return_lines.base_quantity) as base_qty,
                SUM(grocery_sales_return_lines.gross_return_amount) as gross,
                SUM(grocery_sales_return_lines.product_discount_reversed) as prod_disc,
                SUM(grocery_sales_return_lines.invoice_discount_reversed) as inv_disc,
                SUM(grocery_sales_return_lines.net_before_tax_reversed) as net_before_tax,
                SUM(grocery_sales_return_lines.included_tax_reversed) as inc_tax,
                SUM(grocery_sales_return_lines.additional_tax_reversed) as add_tax,
                SUM(grocery_sales_return_lines.net_return_entitlement) as net_entitlement
            ')
            ->get()
            ->keyBy('sale_invoice_line_id');

        $seenLineIds = [];
        $calculatedLines = [];
        $totalsPoisha = [
            'gross' => 0,
            'prod_disc' => 0,
            'inv_disc' => 0,
            'net_before_tax' => 0,
            'inc_tax' => 0,
            'add_tax' => 0,
            'total_tax' => 0,
            'entitlement' => 0,
        ];

        foreach ($requestedLines as $idx => $req) {
            $invLineId = (int) ($req['sale_invoice_line_id'] ?? 0);
            if ($invLineId <= 0 || isset($seenLineIds[$invLineId])) {
                throw ValidationException::withMessages(["lines.{$idx}.sale_invoice_line_id" => 'Duplicate or invalid original invoice line reference.']);
            }
            $seenLineIds[$invLineId] = true;

            /** @var SaleInvoiceLine|null $invLine */
            $invLine = $invoiceLines->get($invLineId);
            if (! $invLine) {
                throw ValidationException::withMessages(["lines.{$idx}.sale_invoice_line_id" => 'Selected line does not belong to this invoice.']);
            }

            $reqQtyStr = number_format((float) ($req['return_quantity'] ?? 0), self::SCALE, '.', '');
            if (bccomp($reqQtyStr, '0', self::SCALE) <= 0) {
                throw ValidationException::withMessages(["lines.{$idx}.return_quantity" => 'Return quantity must be greater than zero.']);
            }

            // Use original conversion ratio snapshot
            $num = (string) ($invLine->conversion_numerator ?: '1.000000');
            $den = (string) ($invLine->conversion_denominator ?: '1.000000');
            $baseQtyStr = bcdiv(bcmul($reqQtyStr, $num, 12), $den, self::SCALE);

            // Discrete sealed package check if base unit does not allow decimals
            $allowDecimal = (bool) ($invLine->variant?->baseUnit?->allow_decimal ?? true);
            if (! $allowDecimal && bccomp($baseQtyStr, number_format((float) round((float) $baseQtyStr), self::SCALE, '.', ''), self::SCALE) !== 0) {
                throw ValidationException::withMessages(["lines.{$idx}.return_quantity" => "Fractional base quantity ({$baseQtyStr}) is not permitted for {$invLine->product_name_snapshot}."]);
            }

            $prev = $alreadyPosted->get($invLineId);
            $prevQty = number_format((float) ($prev?->qty ?? 0), self::SCALE, '.', '');
            $prevBaseQty = number_format((float) ($prev?->base_qty ?? 0), self::SCALE, '.', '');

            $remainingQty = bcsub((string) $invLine->quantity, $prevQty, self::SCALE);
            if (bccomp($reqQtyStr, $remainingQty, self::SCALE) > 0) {
                throw ValidationException::withMessages([
                    "lines.{$idx}.return_quantity" => "Return quantity ({$reqQtyStr}) exceeds remaining returnable quantity ({$remainingQty}) for {$invLine->product_name_snapshot}.",
                ]);
            }

            // Validate physical condition splits
            $conditions = is_array($req['conditions'] ?? null) ? $req['conditions'] : [];
            if ($isWithoutPhysicalReturn) {
                $conditions = [[
                    'condition_type' => 'no_physical_return',
                    'base_quantity' => $baseQtyStr,
                    'notes' => $req['notes'] ?? 'Refund without physical return',
                ]];
            } elseif (empty($conditions)) {
                $conditions = [[
                    'condition_type' => (string) ($req['condition_type'] ?? 'saleable'),
                    'base_quantity' => $baseQtyStr,
                    'notes' => $req['notes'] ?? null,
                ]];
            }

            $condSum = '0.000000';
            $normalizedConditions = [];
            $allowedConditions = ['saleable', 'damaged', 'expired', 'quarantined', 'inspection_required', 'no_physical_return'];
            foreach ($conditions as $cIdx => $cond) {
                $cType = (string) ($cond['condition_type'] ?? 'saleable');
                if (! in_array($cType, $allowedConditions, true)) {
                    throw ValidationException::withMessages(["lines.{$idx}.conditions.{$cIdx}" => "Invalid condition type '{$cType}'."]);
                }
                if ($cType === 'no_physical_return' && ! $isWithoutPhysicalReturn) {
                    throw ValidationException::withMessages(["lines.{$idx}.conditions.{$cIdx}" => 'No physical return requires explicit policy selection.']);
                }
                $cQty = number_format((float) ($cond['base_quantity'] ?? 0), self::SCALE, '.', '');
                if (bccomp($cQty, '0', self::SCALE) <= 0) {
                    continue;
                }
                $condSum = bcadd($condSum, $cQty, self::SCALE);
                $normalizedConditions[] = [
                    'condition_type' => $cType,
                    'base_quantity' => $cQty,
                    'batch_id' => ! empty($cond['batch_id']) ? (int) $cond['batch_id'] : null,
                    'notes' => $cond['notes'] ?? null,
                ];
            }

            if (bccomp($condSum, $baseQtyStr, self::SCALE) !== 0) {
                throw ValidationException::withMessages([
                    "lines.{$idx}.conditions" => "Condition split total ({$condSum}) must equal returned base quantity ({$baseQtyStr}).",
                ]);
            }

            // Proportional monetary calculations with exact residual on final return
            $isFinalReturnOfLine = bccomp(bcadd($prevQty, $reqQtyStr, self::SCALE), (string) $invLine->quantity, self::SCALE) === 0;
            $soldQtyFloat = (float) $invLine->quantity;
            $ratio = $soldQtyFloat > 0 ? ((float) $reqQtyStr / $soldQtyFloat) : 0.0;

            $origGrossP = $this->toPoisha($invLine->gross_line_amount);
            $origProdDiscP = $this->toPoisha($invLine->line_discount_amount);
            $origInvDiscP = $this->toPoisha($invLine->allocated_invoice_discount);
            $origIncTaxP = $this->toPoisha($invLine->included_tax_amount);
            $origAddTaxP = $this->toPoisha($invLine->additional_tax_amount);
            $origFinalPayableP = $this->toPoisha($invLine->final_payable_amount);

            if ($isFinalReturnOfLine) {
                $grossP = max(0, $origGrossP - $this->toPoisha($prev?->gross ?? '0'));
                $prodDiscP = max(0, $origProdDiscP - $this->toPoisha($prev?->prod_disc ?? '0'));
                $invDiscP = max(0, $origInvDiscP - $this->toPoisha($prev?->inv_disc ?? '0'));
                $incTaxP = max(0, $origIncTaxP - $this->toPoisha($prev?->inc_tax ?? '0'));
                $addTaxP = max(0, $origAddTaxP - $this->toPoisha($prev?->add_tax ?? '0'));
                $entitlementP = max(0, $origFinalPayableP - $this->toPoisha($prev?->net_entitlement ?? '0'));
                $netBeforeTaxP = max(0, $grossP - $prodDiscP - $invDiscP);
            } else {
                $grossP = $this->halfUpPoisha($origGrossP * $ratio);
                $prodDiscP = $this->halfUpPoisha($origProdDiscP * $ratio);
                $invDiscP = $this->halfUpPoisha($origInvDiscP * $ratio);
                $netBeforeTaxP = max(0, $grossP - $prodDiscP - $invDiscP);
                $incTaxP = $this->halfUpPoisha($origIncTaxP * $ratio);
                $addTaxP = $this->halfUpPoisha($origAddTaxP * $ratio);
                $entitlementP = $netBeforeTaxP + $addTaxP;

                // Cap against remaining eligible monetary balances
                $grossP = min($grossP, max(0, $origGrossP - $this->toPoisha($prev?->gross ?? '0')));
                $prodDiscP = min($prodDiscP, max(0, $origProdDiscP - $this->toPoisha($prev?->prod_disc ?? '0')));
                $invDiscP = min($invDiscP, max(0, $origInvDiscP - $this->toPoisha($prev?->inv_disc ?? '0')));
                $incTaxP = min($incTaxP, max(0, $origIncTaxP - $this->toPoisha($prev?->inc_tax ?? '0')));
                $addTaxP = min($addTaxP, max(0, $origAddTaxP - $this->toPoisha($prev?->add_tax ?? '0')));
                $entitlementP = min($entitlementP, max(0, $origFinalPayableP - $this->toPoisha($prev?->net_entitlement ?? '0')));
            }

            $totalTaxP = $incTaxP + $addTaxP;

            $totalsPoisha['gross'] += $grossP;
            $totalsPoisha['prod_disc'] += $prodDiscP;
            $totalsPoisha['inv_disc'] += $invDiscP;
            $totalsPoisha['net_before_tax'] += $netBeforeTaxP;
            $totalsPoisha['inc_tax'] += $incTaxP;
            $totalsPoisha['add_tax'] += $addTaxP;
            $totalsPoisha['total_tax'] += $totalTaxP;
            $totalsPoisha['entitlement'] += $entitlementP;

            $calculatedLines[] = [
                'sale_invoice_line' => $invLine,
                'sale_invoice_line_id' => $invLine->id,
                'product_id' => $invLine->product_id,
                'variant_id' => $invLine->variant_id,
                'variant_unit_id' => $invLine->variant_unit_id,
                'return_quantity' => $reqQtyStr,
                'conversion_numerator' => $num,
                'conversion_denominator' => $den,
                'base_quantity' => $baseQtyStr,
                'original_unit_price' => (string) $invLine->unit_price,
                'gross_return_amount' => $this->fromPoisha($grossP),
                'product_discount_reversed' => $this->fromPoisha($prodDiscP),
                'invoice_discount_reversed' => $this->fromPoisha($invDiscP),
                'net_before_tax_reversed' => $this->fromPoisha($netBeforeTaxP),
                'included_tax_reversed' => $this->fromPoisha($incTaxP),
                'additional_tax_reversed' => $this->fromPoisha($addTaxP),
                'total_tax_reversed' => $this->fromPoisha($totalTaxP),
                'net_return_entitlement' => $this->fromPoisha($entitlementP),
                'reason_code' => $req['reason_code'] ?? null,
                'notes' => $req['notes'] ?? null,
                'conditions' => $normalizedConditions,
                'line_snapshot_json' => [
                    'product_name' => $invLine->product_name_snapshot,
                    'product_name_bn' => $invLine->product_name_bn_snapshot,
                    'variant_name' => $invLine->variant_name_snapshot,
                    'sku' => $invLine->sku_snapshot,
                    'unit_name' => $invLine->unit_name_snapshot,
                    'base_unit_name' => $invLine->base_unit_name_snapshot,
                    'pricing_tier' => $invLine->pricing_tier,
                    'tax_classification' => $invLine->tax_classification,
                    'tax_inclusion_mode' => $invLine->tax_inclusion_mode,
                    'tax_rate' => $invLine->tax_rate,
                ],
            ];
        }

        return [
            'lines' => $calculatedLines,
            'totals' => [
                'gross_return_amount' => $this->fromPoisha($totalsPoisha['gross']),
                'product_discount_reversed' => $this->fromPoisha($totalsPoisha['prod_disc']),
                'invoice_discount_reversed' => $this->fromPoisha($totalsPoisha['inv_disc']),
                'net_before_tax_reversed' => $this->fromPoisha($totalsPoisha['net_before_tax']),
                'included_tax_reversed' => $this->fromPoisha($totalsPoisha['inc_tax']),
                'additional_tax_reversed' => $this->fromPoisha($totalsPoisha['add_tax']),
                'total_tax_reversed' => $this->fromPoisha($totalsPoisha['total_tax']),
                'total_return_entitlement' => $this->fromPoisha($totalsPoisha['entitlement']),
            ],
        ];
    }

    private function toPoisha(string|float|int|null $amount): int
    {
        return (int) round(((float) ($amount ?? 0)) * 100);
    }

    private function halfUpPoisha(float $poisha): int
    {
        return (int) round($poisha, 0, PHP_ROUND_HALF_UP);
    }

    private function fromPoisha(int $poisha): string
    {
        return number_format($poisha / 100, 2, '.', '');
    }
}
