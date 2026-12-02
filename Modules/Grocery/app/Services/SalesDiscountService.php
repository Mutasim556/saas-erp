<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Carbon\Carbon;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\PosDiscountApproval;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SalesDiscountPolicy;

class SalesDiscountService
{
    public const SCALE = 6;
    public const MONEY_SCALE = 2;

    public function __construct(
        protected SalesDiscountPolicyService $policyService,
        protected InvoiceDiscountAllocationService $allocationService,
    ) {}

    /**
     * Canonical 10-step POS discount calculation, validation, and allocation.
     *
     * @param  array<int, array<string, mixed>>  $lines  Already price- & stock-validated lines
     * @param  array<string, mixed>  $invoiceDiscountInput
     * @return array<string, mixed>
     */
    public function evaluateCartDiscounts(
        int $businessId,
        ?Shop $shop,
        ?Customer $customer,
        ?User $actor,
        array $lines,
        array $invoiceDiscountInput = [],
        ?array $variantsById = null,
    ): array {
        $policy = $this->policyService->getEffectivePolicy($businessId, $shop?->id);
        $isElevated = $this->policyService->isElevatedAuthorizer($actor, $businessId);
        $asOf = now();

        if ($variantsById === null) {
            $variantIds = array_values(array_unique(array_filter(array_map(fn ($l) => (int) ($l['variant_id'] ?? 0), $lines))));
            $variantsById = empty($variantIds)
                ? []
                : ProductVariant::query()
                    ->where('business_id', $businessId)
                    ->whereIn('id', $variantIds)
                    ->with('product:id,category_id')
                    ->get()
                    ->keyBy('id')
                    ->all();
        }

        $grossSubtotal = '0.00';
        $totalProductDiscounts = '0.00';
        $subtotalAfterProductDiscounts = '0.00';
        $eligibleInvoiceBase = '0.00';
        $eligibleNetByLineId = [];
        $hasDiscountErrors = false;
        $processedLines = [];

        // Steps 1–5: Line-level discount calculation & validation
        foreach ($lines as $line) {
            $lineId = (string) $line['draft_line_id'];
            $variantId = (int) $line['variant_id'];
            /** @var ProductVariant|null $variant */
            $variant = $variantsById[$variantId] ?? null;

            $qty = (string) ($line['quantity'] ?? '0');
            $unitPrice = $line['resolved_price'] !== null ? (string) $line['resolved_price'] : null;
            $grossLine = $unitPrice !== null
                ? $this->roundMoney(bcmul($qty, $unitPrice, self::SCALE))
                : '0.00';

            $grossSubtotal = bcadd($grossSubtotal, $grossLine, self::MONEY_SCALE);

            $rules = $variant
                ? $this->policyService->evaluateLineRules(
                    $businessId,
                    $variant,
                    $customer,
                    (string) ($line['pricing_tier'] ?? 'retail'),
                    $policy,
                    $asOf,
                )
                : [
                    'product_excluded' => false,
                    'invoice_excluded' => false,
                    'max_pct' => null,
                    'max_fixed' => null,
                    'tier_allowed' => true,
                ];

            $discType = in_array($line['line_discount_type'] ?? 'none', ['none', 'fixed', 'percentage'], true)
                ? (string) $line['line_discount_type']
                : 'none';
            $discInput = (string) ($line['line_discount_input'] ?? '0');
            $discAmount = '0.00';
            $lineDiscError = null;
            $requiresApproval = false;

            if ($discType !== 'none') {
                if ($rules['product_excluded']) {
                    $lineDiscError = 'Product is excluded from individual discounts by active policy.';
                } elseif (bccomp($discInput, '0', self::SCALE) < 0) {
                    $lineDiscError = 'Discount cannot be negative.';
                } elseif ($discType === 'percentage') {
                    if (bccomp($discInput, '100', self::SCALE) > 0) {
                        $lineDiscError = 'Percentage discount cannot exceed 100%.';
                    } elseif (bccomp($discInput, '100', self::SCALE) === 0 && ! $policy->allow_100_percent_free_item && ! $isElevated) {
                        $lineDiscError = '100% free-item discount is not permitted by policy.';
                    } else {
                        $discAmount = $this->roundMoney(bcmul($grossLine, bcdiv($discInput, '100', 8), self::SCALE));
                    }
                } else {
                    if ($this->countDecimals($discInput) > 2) {
                        $lineDiscError = 'Fixed discount supports up to 2 decimal places (poisha).';
                    } elseif (bccomp($discInput, $grossLine, self::MONEY_SCALE) > 0) {
                        $lineDiscError = "Fixed discount (৳{$discInput}) exceeds eligible line subtotal (৳{$grossLine}).";
                    } else {
                        $discAmount = $this->roundMoney($discInput);
                    }
                }

                if ($lineDiscError === null && bccomp($discAmount, $grossLine, self::MONEY_SCALE) > 0) {
                    $lineDiscError = 'Discount exceeds eligible line subtotal.';
                }

                // Rule max caps
                if ($lineDiscError === null && $rules['max_fixed'] !== null && bccomp($discAmount, $rules['max_fixed'], self::MONEY_SCALE) > 0) {
                    $lineDiscError = "Line discount (৳{$discAmount}) exceeds item rule cap (৳{$rules['max_fixed']}).";
                }
                if ($lineDiscError === null && $rules['max_pct'] !== null && bccomp($grossLine, '0', self::MONEY_SCALE) > 0) {
                    $effectivePct = bcmul(bcdiv($discAmount, $grossLine, self::SCALE), '100', 4);
                    if (bccomp($effectivePct, $rules['max_pct'], 4) > 0) {
                        $lineDiscError = "Line discount ({$effectivePct}%) exceeds item rule limit ({$rules['max_pct']}%).";
                    }
                }

                // Reason requirement check
                if ($lineDiscError === null && $policy->require_reason && empty($line['line_discount_reason']) && empty($line['line_discount_reason_id'])) {
                    $lineDiscError = 'A discount reason is required by business policy.';
                }

                // Cashier role limit & approval check
                if ($lineDiscError === null && ! $isElevated && bccomp($grossLine, '0', self::MONEY_SCALE) > 0) {
                    $effectivePct = bcmul(bcdiv($discAmount, $grossLine, self::SCALE), '100', 4);
                    $exceedsPct = bccomp($effectivePct, (string) $policy->max_cashier_product_pct, 4) > 0;
                    $exceedsFixed = $policy->max_cashier_product_fixed !== null
                        && bccomp($discAmount, (string) $policy->max_cashier_product_fixed, self::MONEY_SCALE) > 0;

                    if ($exceedsPct || $exceedsFixed) {
                        $approved = $this->findValidApproval(
                            $businessId,
                            $line['discount_approval_id'] ?? null,
                            'line',
                            $lineId,
                            $this->buildLineApprovalHash($variantId, $qty, $unitPrice ?? '0', $discType, $discInput),
                        );

                        if (! $approved) {
                            $requiresApproval = true;
                            $lineDiscError = "Line discount exceeds cashier limit ({$policy->max_cashier_product_pct}%). Manager approval required.";
                        }
                    }
                }
            }

            $netBeforeInvoice = bccomp($grossLine, $discAmount, self::MONEY_SCALE) >= 0
                ? bcsub($grossLine, $discAmount, self::MONEY_SCALE)
                : '0.00';

            $totalProductDiscounts = bcadd($totalProductDiscounts, $discAmount, self::MONEY_SCALE);
            $subtotalAfterProductDiscounts = bcadd($subtotalAfterProductDiscounts, $netBeforeInvoice, self::MONEY_SCALE);

            if (! $rules['invoice_excluded'] && bccomp($netBeforeInvoice, '0', self::MONEY_SCALE) > 0) {
                $eligibleInvoiceBase = bcadd($eligibleInvoiceBase, $netBeforeInvoice, self::MONEY_SCALE);
                $eligibleNetByLineId[$lineId] = $netBeforeInvoice;
            }

            if ($lineDiscError !== null) {
                $hasDiscountErrors = true;
            }

            $processedLines[] = [
                ...$line,
                'gross_line_amount' => $grossLine,
                'line_discount_type' => $discType,
                'line_discount_input' => $discType === 'none' ? '0' : $discInput,
                'line_discount_amount' => $discAmount,
                'net_before_invoice_discount' => $netBeforeInvoice,
                'discount_excluded' => (bool) $rules['invoice_excluded'],
                'product_discount_excluded' => (bool) $rules['product_excluded'],
                'line_discount_error' => $lineDiscError,
                'line_requires_approval' => $requiresApproval,
            ];
        }

        // Step 6: Additional invoice discount
        $invType = in_array($invoiceDiscountInput['invoice_discount_type'] ?? 'none', ['none', 'fixed', 'percentage'], true)
            ? (string) ($invoiceDiscountInput['invoice_discount_type'] ?? 'none')
            : 'none';
        $invInput = (string) ($invoiceDiscountInput['invoice_discount_input'] ?? '0');
        $invAmount = '0.00';
        $invError = null;
        $invRequiresApproval = false;

        if ($invType !== 'none') {
            if (! $policy->enable_invoice_discount) {
                $invError = 'Invoice-level discounts are disabled by business policy.';
            } elseif (bccomp($subtotalAfterProductDiscounts, (string) $policy->min_invoice_amount_for_discount, self::MONEY_SCALE) < 0) {
                $invError = "Minimum invoice amount of ৳{$policy->min_invoice_amount_for_discount} required for invoice discount.";
            } elseif (bccomp($eligibleInvoiceBase, '0', self::MONEY_SCALE) <= 0) {
                $invError = 'No eligible sales lines available for invoice discount.';
            } elseif (bccomp($invInput, '0', self::SCALE) < 0) {
                $invError = 'Invoice discount cannot be negative.';
            } elseif ($invType === 'percentage') {
                if (bccomp($invInput, '100', self::SCALE) > 0) {
                    $invError = 'Invoice discount percentage cannot exceed 100%.';
                } elseif (bccomp($invInput, '100', self::SCALE) === 0 && ! $policy->allow_100_percent_free_item && ! $isElevated) {
                    $invError = '100% invoice discount is not permitted by policy.';
                } else {
                    $invAmount = $this->roundMoney(bcmul($eligibleInvoiceBase, bcdiv($invInput, '100', 8), self::SCALE));
                }
            } else {
                if ($this->countDecimals($invInput) > 2) {
                    $invError = 'Fixed invoice discount supports up to 2 decimal places (poisha).';
                } elseif (bccomp($invInput, $eligibleInvoiceBase, self::MONEY_SCALE) > 0) {
                    $invError = "Invoice discount (৳{$invInput}) exceeds eligible subtotal (৳{$eligibleInvoiceBase}).";
                } else {
                    $invAmount = $this->roundMoney($invInput);
                }
            }

            if ($invError === null && $policy->require_reason && empty($invoiceDiscountInput['invoice_discount_reason']) && empty($invoiceDiscountInput['invoice_discount_reason_id'])) {
                $invError = 'An invoice discount reason is required by business policy.';
            }

            if ($invError === null && ! $isElevated && bccomp($eligibleInvoiceBase, '0', self::MONEY_SCALE) > 0) {
                $invPct = bcmul(bcdiv($invAmount, $eligibleInvoiceBase, self::SCALE), '100', 4);
                $exceedsPct = bccomp($invPct, (string) $policy->max_cashier_invoice_pct, 4) > 0;
                $exceedsFixed = $policy->max_cashier_invoice_fixed !== null
                    && bccomp($invAmount, (string) $policy->max_cashier_invoice_fixed, self::MONEY_SCALE) > 0;

                if ($exceedsPct || $exceedsFixed) {
                    $approved = $this->findValidApproval(
                        $businessId,
                        $invoiceDiscountInput['discount_approval_id'] ?? null,
                        'invoice',
                        null,
                        $this->buildInvoiceApprovalHash($customer?->id, $eligibleInvoiceBase, $invType, $invInput),
                    );
                    if (! $approved) {
                        $invRequiresApproval = true;
                        $invError = "Invoice discount exceeds cashier limit ({$policy->max_cashier_invoice_pct}%). Manager approval required.";
                    }
                }
            }
        }

        // Step 7: Proportional invoice discount allocation
        $allocResult = $this->allocationService->allocate($invAmount, $eligibleNetByLineId);
        $allocations = $allocResult['allocations'];
        $actualInvoiceDiscount = $allocResult['total_allocated'];

        // Steps 8–10: Final line amounts, combined discount protection, & minimum selling price check
        $finalBeforeTax = '0.00';

        foreach ($processedLines as &$pLine) {
            $lineId = (string) $pLine['draft_line_id'];
            $alloc = $allocations[$lineId] ?? '0.00';
            $finalLine = bccomp($pLine['net_before_invoice_discount'], $alloc, self::MONEY_SCALE) >= 0
                ? bcsub($pLine['net_before_invoice_discount'], $alloc, self::MONEY_SCALE)
                : '0.00';

            $pLine['allocated_invoice_discount'] = $alloc;
            $pLine['final_line_amount'] = $finalLine;
            $pLine['taxable_amount_base'] = $finalLine; // Prepared for G059

            $finalBeforeTax = bcadd($finalBeforeTax, $finalLine, self::MONEY_SCALE);

            // Combined discount protection & minimum selling price validation
            $lineCombinedError = null;
            $refUnitPrice = (string) ($pLine['original_unit_price'] ?? $pLine['resolved_price'] ?? '0');
            $refGross = $this->roundMoney(bcmul((string) $pLine['quantity'], $refUnitPrice, self::SCALE));
            $totalLineReduction = bcsub($refGross, $finalLine, self::MONEY_SCALE);

            if (! $isElevated && bccomp($refGross, '0', self::MONEY_SCALE) > 0 && bccomp($totalLineReduction, '0', self::MONEY_SCALE) > 0) {
                $combinedPct = bcmul(bcdiv($totalLineReduction, $refGross, self::SCALE), '100', 4);
                if (bccomp($combinedPct, (string) $policy->max_combined_pct, 4) > 0) {
                    $approved = $this->findValidApproval(
                        $businessId,
                        $pLine['discount_approval_id'] ?? ($invoiceDiscountInput['discount_approval_id'] ?? null),
                        'combined',
                        $lineId,
                        $this->buildCombinedApprovalHash((int) $pLine['variant_id'], (string) $pLine['quantity'], $refUnitPrice, $finalLine),
                    );
                    if (! $approved) {
                        $lineCombinedError = "Combined discount ({$combinedPct}%) exceeds limit ({$policy->max_combined_pct}%).";
                        $pLine['line_requires_approval'] = true;
                    }
                }
            }

            // Minimum selling price protection after discounts (safe message without exposing cost)
            $minSellUnit = $pLine['minimum_selling_price'] ?? null;
            if ($minSellUnit !== null && bccomp((string) $pLine['quantity'], '0', self::SCALE) > 0) {
                $minLineTotal = $this->roundMoney(bcmul((string) $pLine['quantity'], (string) $minSellUnit, self::SCALE));
                if (bccomp($finalLine, $minLineTotal, self::MONEY_SCALE) < 0) {
                    $minMsg = "Final discounted amount (৳{$finalLine}) falls below protected minimum selling price (৳{$minLineTotal}).";
                    if ($policy->minimum_price_enforcement === 'strict') {
                        $lineCombinedError = $minMsg;
                    } else {
                        $pLine['minimum_price_warning'] = $minMsg;
                    }
                }
            }

            $activeError = $pLine['line_discount_error'] ?? $lineCombinedError;
            if ($activeError !== null) {
                $hasDiscountErrors = true;
                $pLine['line_discount_error'] = $activeError;
                if (($pLine['validation_status'] ?? 'valid') === 'valid') {
                    $pLine['validation_status'] = $pLine['line_requires_approval']
                        ? 'discount_approval_required'
                        : 'invalid_discount';
                    $pLine['validation_message'] = $activeError;
                }
            }
        }
        unset($pLine);

        if ($invError !== null) {
            $hasDiscountErrors = true;
        }

        $totalSavings = bcadd($totalProductDiscounts, $actualInvoiceDiscount, self::MONEY_SCALE);

        return [
            'items' => $processedLines,
            'gross_subtotal' => $grossSubtotal,
            'total_product_discounts' => $totalProductDiscounts,
            'subtotal_after_product_discounts' => $subtotalAfterProductDiscounts,
            'eligible_invoice_discount_base' => $eligibleInvoiceBase,
            'invoice_discount_type' => $invType,
            'invoice_discount_input' => $invType === 'none' ? '0' : $invInput,
            'invoice_discount_amount' => $actualInvoiceDiscount,
            'invoice_discount_error' => $invError,
            'invoice_requires_approval' => $invRequiresApproval,
            'total_discount_savings' => $totalSavings,
            'final_before_tax' => $finalBeforeTax,
            'has_discount_errors' => $hasDiscountErrors,
            'policy_summary' => [
                'enable_product_discount' => (bool) $policy->enable_product_discount,
                'enable_invoice_discount' => (bool) $policy->enable_invoice_discount,
                'max_cashier_product_pct' => (string) $policy->max_cashier_product_pct,
                'max_cashier_invoice_pct' => (string) $policy->max_cashier_invoice_pct,
                'max_combined_pct' => (string) $policy->max_combined_pct,
                'require_reason' => (bool) $policy->require_reason,
                'product_presets' => $policy->product_presets ?? [5, 10, 15, 20],
                'invoice_presets' => $policy->invoice_presets ?? [2, 5, 10, 15],
                'is_elevated_user' => $isElevated,
            ],
        ];
    }

    public function recordApproval(
        int $businessId,
        ?int $shopId,
        ?int $posDraftId,
        int $draftVersion,
        string $scope,
        ?string $draftLineId,
        string $discountType,
        string $discountValue,
        string $discountAmount,
        string $payloadHash,
        string $reason,
        int $requestedBy,
        int $approvedBy,
    ): PosDiscountApproval {
        return PosDiscountApproval::create([
            'business_id' => $businessId,
            'shop_id' => $shopId,
            'pos_draft_id' => $posDraftId,
            'draft_version' => $draftVersion,
            'scope' => $scope,
            'draft_line_id' => $draftLineId,
            'approved_discount_type' => $discountType,
            'approved_discount_value' => $discountValue,
            'approved_discount_amount' => $discountAmount,
            'payload_hash' => $payloadHash,
            'reason' => $reason,
            'status' => 'approved',
            'requested_by' => $requestedBy,
            'approved_by' => $approvedBy,
            'approved_at' => now(),
        ]);
    }

    public function buildLineApprovalHash(int $variantId, string $qty, string $unitPrice, string $discType, string $discInput): string
    {
        return hash('sha256', implode('|', [
            'line',
            $variantId,
            $this->trimNum($qty),
            $this->trimNum($unitPrice),
            $discType,
            $this->trimNum($discInput),
        ]));
    }

    public function buildInvoiceApprovalHash(?int $customerId, string $eligibleBase, string $invType, string $invInput): string
    {
        return hash('sha256', implode('|', [
            'invoice',
            $customerId ?? 0,
            $this->roundMoney($eligibleBase),
            $invType,
            $this->trimNum($invInput),
        ]));
    }

    public function buildCombinedApprovalHash(int $variantId, string $qty, string $refUnitPrice, string $finalLine): string
    {
        return hash('sha256', implode('|', [
            'combined',
            $variantId,
            $this->trimNum($qty),
            $this->trimNum($refUnitPrice),
            $this->roundMoney($finalLine),
        ]));
    }

    private function findValidApproval(
        int $businessId,
        mixed $approvalId,
        string $scope,
        ?string $lineId,
        string $expectedHash,
    ): ?PosDiscountApproval {
        if (empty($approvalId)) {
            return null;
        }

        $record = PosDiscountApproval::query()
            ->where('business_id', $businessId)
            ->where('id', (int) $approvalId)
            ->where('scope', $scope)
            ->where('status', 'approved')
            ->when($lineId !== null, fn ($q) => $q->where('draft_line_id', $lineId))
            ->first();

        if (! $record || ! hash_equals($record->payload_hash, $expectedHash)) {
            return null;
        }

        return $record;
    }

    public function roundMoney(string $value): string
    {
        $scaled = bcadd($value, '0', self::SCALE);
        $sign = bccomp($scaled, '0', self::SCALE) < 0 ? '-1' : '1';
        $abs = ltrim($scaled, '-');
        $shifted = bcmul($abs, '100', self::SCALE);
        $parts = explode('.', $shifted);
        $whole = (int) $parts[0];
        $frac = isset($parts[1]) ? ('0.' . $parts[1]) : '0';

        if (bccomp($frac, '0.5', self::SCALE) >= 0) {
            $whole++;
        }

        $res = bcdiv((string) $whole, '100', self::MONEY_SCALE);

        return $sign === '-1' && $whole > 0 ? ('-' . $res) : $res;
    }

    private function trimNum(string $value): string
    {
        $trimmed = rtrim(rtrim(trim($value), '0'), '.');

        return $trimmed === '' ? '0' : $trimmed;
    }

    private function countDecimals(string $value): int
    {
        $trimmed = rtrim(trim($value), '0');
        $pos = strpos($trimmed, '.');
        if ($pos === false) {
            return 0;
        }

        return max(0, strlen($trimmed) - $pos - 1);
    }
}
