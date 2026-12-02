<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerReceivableObligation;

class POSSettlementPreviewService
{
    public const SCALE = 6;

    public function __construct(
        protected CustomerCreditValidationService $creditValidationService,
        protected CustomerCreditPolicyResolver $policyResolver,
        protected SalesPaymentCalculationService $paymentCalcService,
    ) {}

    /**
     * Compute authoritative, read-only settlement preview using canonical arithmetic:
     * S, D, A, U, V, C, M, E.
     */
    public function preview(
        int $businessId,
        ?Shop $shop,
        Customer $customer,
        string $invoiceAmount,
        array $settlementInput,
        array $tenders = [],
        bool $allowCreditOverride = false,
        ?Carbon $txDate = null,
    ): array {
        $txDate = ($txDate ?? now('Asia/Dhaka'))->copy()->timezone('Asia/Dhaka');
        $sPoisha = $this->toPoisha($invoiceAmount);

        $projection = CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->first();

        $isInitialized = $customer->is_walk_in ? true : (bool) ($projection?->is_initialized ?? false);

        $dPoisha = $customer->is_walk_in
            ? 0
            : $this->toPoisha((string) (CustomerReceivableObligation::query()
                ->where('business_id', $businessId)
                ->where('customer_id', $customer->id)
                ->whereIn('status', ['open', 'partially_settled'])
                ->sum('remaining_amount') ?: '0'));

        $aPoisha = $customer->is_walk_in
            ? 0
            : $this->toPoisha((string) (CustomerAdvanceCredit::query()
                ->where('business_id', $businessId)
                ->where('customer_id', $customer->id)
                ->whereIn('status', ['available', 'partially_used'])
                ->sum('remaining_amount') ?: '0'));

        $uPoisha = $this->toPoisha((string) ($settlementInput['advance_to_invoice'] ?? '0'));
        $vPoisha = $this->toPoisha((string) ($settlementInput['advance_to_previous'] ?? '0'));
        $cPoisha = $this->toPoisha((string) ($settlementInput['payment_to_previous'] ?? '0'));
        $exchangeCreditPoisha = max(0, $this->toPoisha((string) ($settlementInput['exchange_credit_applied'] ?? '0')));
        $excessResolution = (string) ($settlementInput['excess_resolution'] ?? 'none'); // none | create_advance

        // Calculate incoming payment breakdown (allow 0 tenders for full credit or advance-only sales)
        $paymentCalc = ! empty($tenders)
            ? $this->paymentCalcService->calculate($this->fromPoisha($sPoisha), $tenders)
            : [
                'invoice_payable_amount' => $this->fromPoisha($sPoisha),
                'total_cash_tendered' => '0.00',
                'total_electronic_entered' => '0.00',
                'total_electronic_confirmed' => '0.00',
                'total_confirmed_tendered' => '0.00',
                'cash_change_amount' => '0.00',
                'net_cash_retained' => '0.00',
                'net_electronic_retained' => '0.00',
                'net_total_retained' => '0.00',
                'allocated_to_invoice_amount' => '0.00',
                'electronic_excess_amount' => '0.00',
                'remaining_unpaid_amount' => $this->fromPoisha($sPoisha),
                'has_pending_confirmation' => false,
                'tender_breakdowns' => [],
            ];

        // When collecting previous dues or creating advance, total confirmed tendered can exceed S!
        $cashTenderedPoisha = $this->toPoisha($paymentCalc['total_cash_tendered']);
        $elecConfirmedPoisha = $this->toPoisha($paymentCalc['total_electronic_confirmed']);
        $totalConfirmedInPoisha = $cashTenderedPoisha + $elecConfirmedPoisha;

        $errors = [];
        $warnings = [];

        if ($customer->is_walk_in && ($uPoisha > 0 || $vPoisha > 0 || $cPoisha > 0 || $excessResolution === 'create_advance')) {
            $errors[] = 'Walk-in Customer cannot use advances, previous due collections, or credit accounts.';
        }

        if ($uPoisha < 0 || $vPoisha < 0 || $cPoisha < 0) {
            $errors[] = 'Settlement amounts cannot be negative.';
        }

        if ($uPoisha + $vPoisha > $aPoisha) {
            $errors[] = "Applied advance exceeds available advance ({$this->fromPoisha($aPoisha)} BDT).";
        }

        if ($uPoisha > $sPoisha) {
            $errors[] = 'Advance applied to current invoice cannot exceed current invoice total.';
        }

        if ($vPoisha + $cPoisha > $dPoisha) {
            $errors[] = "Previous due settlement exceeds previous gross outstanding ({$this->fromPoisha($dPoisha)} BDT).";
        }

        // Required incoming money for invoice + previous dues:
        $maxInvoiceCashNeeded = max(0, $sPoisha - $uPoisha - $exchangeCreditPoisha);
        $totalRequiredIncoming = $cPoisha + $maxInvoiceCashNeeded;

        // Electronic payments cannot become cash change
        if ($elecConfirmedPoisha > $totalRequiredIncoming && $excessResolution !== 'create_advance') {
            $excessElec = $elecConfirmedPoisha - $totalRequiredIncoming;
            $errors[] = "Electronic payment exceeds required settlement by ৳{$this->fromPoisha($excessElec)}. Choose 'Create Customer Advance' or adjust tender amount.";
        }

        if ($excessResolution === 'create_advance' && $customer->is_walk_in) {
            $errors[] = 'Cannot create customer advance for Walk-in Customer.';
        }

        // Compute M (money to current invoice), E (new advance), and Cash Change:
        if ($excessResolution === 'create_advance' && ! $customer->is_walk_in) {
            $cashChangePoisha = 0;
            $netTotalRetainedPoisha = $totalConfirmedInPoisha;
            if ($netTotalRetainedPoisha < $cPoisha) {
                $errors[] = 'Confirmed incoming payment is less than the selected previous due collection amount.';
                $mPoisha = 0;
                $ePoisha = 0;
            } else {
                $afterPrev = $netTotalRetainedPoisha - $cPoisha;
                $mPoisha = min($maxInvoiceCashNeeded, $afterPrev);
                $ePoisha = max(0, $afterPrev - $mPoisha);
            }
        } else {
            // Excess cash is returned as cash change (bounded to cash tendered)
            $excessOverRequired = max(0, $totalConfirmedInPoisha - $totalRequiredIncoming);
            $cashChangePoisha = min($cashTenderedPoisha, $excessOverRequired);
            $netTotalRetainedPoisha = $totalConfirmedInPoisha - $cashChangePoisha;

            if ($netTotalRetainedPoisha < $cPoisha) {
                $errors[] = 'Confirmed incoming payment is less than the selected previous due collection amount.';
                $mPoisha = 0;
                $ePoisha = 0;
            } else {
                $afterPrev = $netTotalRetainedPoisha - $cPoisha;
                $mPoisha = min($maxInvoiceCashNeeded, $afterPrev);
                $ePoisha = max(0, $afterPrev - $mPoisha);
                if ($ePoisha > 0) {
                    $errors[] = "Unresolved electronic excess of ৳{$this->fromPoisha($ePoisha)}. Authorize as Customer Advance or adjust tender.";
                }
            }
        }

        $newInvoiceOutstandingPoisha = max(0, $sPoisha - $uPoisha - $exchangeCreditPoisha - $mPoisha);
        $remainingPrevOutstandingPoisha = max(0, $dPoisha - $vPoisha - $cPoisha);
        $finalGrossOutstandingPoisha = $remainingPrevOutstandingPoisha + $newInvoiceOutstandingPoisha;
        $remainingAdvancePoisha = $aPoisha - $uPoisha - $vPoisha + $ePoisha;
        $netPositionPoisha = $finalGrossOutstandingPoisha - $remainingAdvancePoisha;

        // Validate manual obligation allocations if provided
        $manualObligations = is_array($settlementInput['manual_obligations'] ?? null)
            ? $settlementInput['manual_obligations']
            : [];
        if (! empty($manualObligations)) {
            $manualSumPoisha = 0;
            $obIds = array_map(fn ($o) => (int) ($o['obligation_id'] ?? 0), $manualObligations);
            $obs = CustomerReceivableObligation::query()
                ->where('business_id', $businessId)
                ->where('customer_id', $customer->id)
                ->whereIn('id', $obIds)
                ->get()
                ->keyBy('id');

            foreach ($manualObligations as $mo) {
                $obId = (int) ($mo['obligation_id'] ?? 0);
                $amtPoisha = $this->toPoisha((string) ($mo['allocated_amount'] ?? '0'));
                if ($amtPoisha < 0) {
                    $errors[] = 'Manual obligation allocation cannot be negative.';
                    continue;
                }
                if ($amtPoisha === 0) {
                    continue;
                }
                $ob = $obs->get($obId);
                if (! $ob) {
                    $errors[] = "Selected obligation #{$obId} does not belong to this customer.";
                    continue;
                }
                if ($amtPoisha > $this->toPoisha((string) $ob->remaining_amount)) {
                    $errors[] = "Allocation on {$ob->reference_number} exceeds remaining balance.";
                }
                $manualSumPoisha += $amtPoisha;
            }

            if ($manualSumPoisha !== ($vPoisha + $cPoisha)) {
                $errors[] = 'Manual obligation allocations must equal total previous due settlement (Advance to Prev + Payment to Prev).';
            }
        }

        // Credit authorization check when new_invoice_outstanding > 0
        $creditPolicy = $this->policyResolver->resolve($customer);
        $effectiveDueDate = null;

        if ($newInvoiceOutstandingPoisha > 0) {
            if ($customer->is_walk_in) {
                $errors[] = 'Walk-in Customer cannot make credit/due purchases. Full payment is required.';
            } else {
                // Validate credit using CustomerCreditValidationService, factoring in V + C previous due reduction
                $creditCheck = $this->creditValidationService->validate(
                    $businessId,
                    $customer,
                    $this->fromPoisha($sPoisha),
                    $this->fromPoisha($mPoisha + $cPoisha),
                    $this->fromPoisha($uPoisha + $vPoisha),
                    $txDate,
                );

                // Note: CustomerCreditValidationService computes projected = D + (S - paid - adv).
                // Since total paid+adv = (M+C) + (U+V) = M+U+C+V, projected = D + S - M - U - C - V = (D - V - C) + (S - U - M) = finalGrossOutstanding!
                foreach ($creditCheck['rejection_reasons'] as $reason) {
                    $errors[] = $reason;
                }
                foreach ($creditCheck['warnings'] as $w) {
                    $warnings[] = $w;
                }

                // Resolve due date from approved payment terms or authorized custom date
                $termDays = (int) ($settlementInput['credit_term_days'] ?? $creditPolicy['credit_period_days'] ?? 0);
                if (! empty($settlementInput['custom_due_date'])) {
                    if (! $allowCreditOverride) {
                        $errors[] = 'Custom credit due date requires manager authorization.';
                    } else {
                        $effectiveDueDate = (string) $settlementInput['custom_due_date'];
                    }
                } else {
                    $effectiveDueDate = $txDate->copy()->addDays(max(0, $termDays))->toDateString();
                }
            }
        }

        if ($paymentCalc['has_pending_confirmation']) {
            $errors[] = 'All electronic payments requiring confirmation must be verified before checkout.';
        }

        return [
            'approved' => count($errors) === 0,
            'errors' => array_values(array_unique($errors)),
            'warnings' => array_values(array_unique($warnings)),
            'is_initialized' => $isInitialized,
            'credit_policy' => $creditPolicy,
            'effective_due_date' => $effectiveDueDate,
            'amounts' => [
                'invoice_amount' => $this->fromPoisha($sPoisha),
                'previous_gross_outstanding' => $this->fromPoisha($dPoisha),
                'available_advance_before' => $this->fromPoisha($aPoisha),
                'advance_applied_to_invoice' => $this->fromPoisha($uPoisha),
                'advance_applied_to_previous' => $this->fromPoisha($vPoisha),
                'payment_allocated_to_previous' => $this->fromPoisha($cPoisha),
                'payment_allocated_to_invoice' => $this->fromPoisha($mPoisha),
                'new_advance_created' => $this->fromPoisha($ePoisha),
                'cash_change_amount' => $this->fromPoisha($cashChangePoisha),
                'net_money_retained' => $this->fromPoisha($netTotalRetainedPoisha),
                'new_invoice_outstanding' => $this->fromPoisha($newInvoiceOutstandingPoisha),
                'remaining_previous_outstanding' => $this->fromPoisha($remainingPrevOutstandingPoisha),
                'final_gross_outstanding' => $this->fromPoisha($finalGrossOutstandingPoisha),
                'remaining_advance_after' => $this->fromPoisha($remainingAdvancePoisha),
                'net_account_position' => $this->fromPoisha($netPositionPoisha),
            ],
            'payment_calculation' => $paymentCalc,
        ];
    }

    private function toPoisha(string $amount): int
    {
        $clean = trim($amount);
        if ($clean === '' || ! is_numeric($clean)) {
            return 0;
        }

        return (int) round(((float) $clean) * 100);
    }

    private function fromPoisha(int $poisha): string
    {
        return number_format($poisha / 100, 2, '.', '');
    }
}
