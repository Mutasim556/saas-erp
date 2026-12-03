<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceApplication;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnRefund;

class SalesReturnSettlementService
{
    public const SCALE = 6;

    /**
     * Post return settlement (due reduction, advance restoration, cash/electronic refunds,
     * new advance, optional explicit other obligations, or exchange credit) inside DB transaction.
     *
     * @param  array<string, mixed>  $settlementInput
     * @return array<string, mixed>
     */
    public function settle(
        SalesReturn $salesReturn,
        SaleInvoice $invoice,
        Customer $customer,
        array $settlementInput,
        User $actor,
        string $idempotencyKey,
    ): array {
        $entitlement = number_format((float) $salesReturn->total_return_entitlement, 2, '.', '');
        $now = now();
        $todayStr = $salesReturn->return_date?->toDateString() ?? now('Asia/Dhaka')->toDateString();

        if (! $customer->is_walk_in) {
            CustomerAccountProjection::query()
                ->where('business_id', $salesReturn->business_id)
                ->where('customer_id', $customer->id)
                ->lockForUpdate()
                ->first();
        }

        // 1. Lock original invoice receivable obligation (Due-First reduction)
        $origObligation = CustomerReceivableObligation::query()
            ->where('business_id', $salesReturn->business_id)
            ->where('source_type', SaleInvoice::class)
            ->where('source_id', $invoice->id)
            ->lockForUpdate()
            ->first();

        $origRemaining = $origObligation ? number_format((float) $origObligation->remaining_amount, 2, '.', '') : '0.00';
        $dueReduction = bccomp($entitlement, $origRemaining, 2) >= 0 ? $origRemaining : $entitlement;
        $remainingAfterDue = bcsub($entitlement, $dueReduction, 2);

        if ($origObligation && bccomp($dueReduction, '0.00', 2) > 0) {
            $newRem = bcsub((string) $origObligation->remaining_amount, number_format((float) $dueReduction, self::SCALE, '.', ''), self::SCALE);
            if (bccomp($newRem, '0', self::SCALE) < 0) {
                $newRem = '0.000000';
            }
            $origObligation->update([
                'remaining_amount' => $newRem,
                'status' => bccomp($newRem, '0', self::SCALE) === 0 ? 'settled' : 'partially_settled',
            ]);

            SalesReturnRefund::create([
                'business_id' => $salesReturn->business_id,
                'sales_return_id' => $salesReturn->id,
                'settlement_type' => 'due_reduction',
                'amount' => $dueReduction,
                'refund_status' => 'confirmed',
                'customer_receivable_obligation_id' => $origObligation->id,
                'confirmed_by' => $actor->id,
                'confirmed_at' => $now,
                'idempotency_key' => "srr-due-{$idempotencyKey}",
            ]);
        }

        // 2. Parse requested allocations for remaining refundable entitlement
        $requestedAdvanceRestore = number_format((float) ($settlementInput['advance_restoration_amount'] ?? 0), 2, '.', '');
        $requestedNewAdvance = number_format((float) ($settlementInput['new_advance_amount'] ?? 0), 2, '.', '');
        $requestedExchangeCredit = number_format((float) ($settlementInput['exchange_credit_amount'] ?? 0), 2, '.', '');
        $requestedOtherObligation = number_format((float) ($settlementInput['other_obligation_amount'] ?? 0), 2, '.', '');
        $refundLegs = is_array($settlementInput['refunds'] ?? null) ? $settlementInput['refunds'] : [];

        // Auto-default if no explicit allocation given for remainingAfterDue:
        // restore original advance applied to this invoice first, then cash refund (if cash was paid) or new advance.
        $hasExplicit = bccomp($requestedAdvanceRestore, '0.00', 2) > 0
            || bccomp($requestedNewAdvance, '0.00', 2) > 0
            || bccomp($requestedExchangeCredit, '0.00', 2) > 0
            || bccomp($requestedOtherObligation, '0.00', 2) > 0
            || ! empty($refundLegs);

        $origAdvApps = CustomerAdvanceApplication::query()
            ->where('business_id', $salesReturn->business_id)
            ->where('sale_invoice_id', $invoice->id)
            ->where('application_target', 'current_invoice')
            ->get();
        $maxEligibleAdvRestore = number_format((float) $origAdvApps->sum('applied_amount'), 2, '.', '');

        if (! $hasExplicit && bccomp($remainingAfterDue, '0.00', 2) > 0) {
            if (bccomp($maxEligibleAdvRestore, '0.00', 2) > 0) {
                $requestedAdvanceRestore = bccomp($remainingAfterDue, $maxEligibleAdvRestore, 2) >= 0
                    ? $maxEligibleAdvRestore
                    : $remainingAfterDue;
            }
            $leftover = bcsub($remainingAfterDue, $requestedAdvanceRestore, 2);
            if (bccomp($leftover, '0.00', 2) > 0) {
                $defaultAccount = FinancialAccount::query()
                    ->where('business_id', $salesReturn->business_id)
                    ->where('account_type', 'cash')
                    ->where('status', 'active')
                    ->orderByDesc('is_default')
                    ->first();
                $defaultMethod = PaymentMethod::query()
                    ->where('business_id', $salesReturn->business_id)
                    ->where('method_type', 'cash')
                    ->where('status', 'active')
                    ->first();
                if ($defaultAccount && $defaultMethod) {
                    $refundLegs[] = [
                        'payment_method_id' => $defaultMethod->id,
                        'financial_account_id' => $defaultAccount->id,
                        'amount' => $leftover,
                        'is_confirmed' => true,
                    ];
                } elseif (! $customer->is_walk_in) {
                    $requestedNewAdvance = $leftover;
                } else {
                    throw ValidationException::withMessages(['refunds' => 'Active cash refund account is required to refund Walk-in Customer.']);
                }
            }
        }

        // Validate advance restoration limit against original advance applied to THIS invoice
        if (bccomp($requestedAdvanceRestore, $maxEligibleAdvRestore, 2) > 0) {
            throw ValidationException::withMessages([
                'advance_restoration_amount' => "Advance restoration ({$requestedAdvanceRestore}) exceeds original advance applied to this invoice ({$maxEligibleAdvRestore}).",
            ]);
        }

        if (bccomp($requestedNewAdvance, '0.00', 2) > 0 && $customer->is_walk_in) {
            throw ValidationException::withMessages([
                'new_advance_amount' => 'Walk-in Customer cannot accumulate ordinary customer advance credit.',
            ]);
        }

        // Validate sum of all non-due legs equals remainingAfterDue
        $cashRefundTotal = '0.00';
        $electronicRefundTotal = '0.00';
        $pendingExternalTotal = '0.00';
        $refundSum = bcadd(
            bcadd($requestedAdvanceRestore, $requestedNewAdvance, 2),
            bcadd($requestedExchangeCredit, $requestedOtherObligation, 2),
            2
        );

        foreach ($refundLegs as $leg) {
            $amt = number_format((float) ($leg['amount'] ?? 0), 2, '.', '');
            if (bccomp($amt, '0.00', 2) <= 0) {
                continue;
            }
            $refundSum = bcadd($refundSum, $amt, 2);
        }

        if (bccomp($refundSum, $remainingAfterDue, 2) !== 0) {
            throw ValidationException::withMessages([
                'settlement' => "Return settlement allocations ({$refundSum}) must equal remaining refundable entitlement ({$remainingAfterDue}).",
            ]);
        }

        // 3. Process Original Advance Restoration (no cash movement!)
        if (bccomp($requestedAdvanceRestore, '0.00', 2) > 0) {
            $restoredAdv = CustomerAdvanceCredit::create([
                'business_id' => $salesReturn->business_id,
                'customer_id' => $customer->id,
                'source_type' => SalesReturn::class,
                'source_id' => $salesReturn->id,
                'reference_number' => $salesReturn->return_number . '-ADV-RES',
                'original_amount' => number_format((float) $requestedAdvanceRestore, self::SCALE, '.', ''),
                'remaining_amount' => number_format((float) $requestedAdvanceRestore, self::SCALE, '.', ''),
                'status' => 'available',
            ]);

            SalesReturnRefund::create([
                'business_id' => $salesReturn->business_id,
                'sales_return_id' => $salesReturn->id,
                'settlement_type' => 'advance_restoration',
                'amount' => $requestedAdvanceRestore,
                'refund_status' => 'confirmed',
                'customer_advance_credit_id' => $restoredAdv->id,
                'confirmed_by' => $actor->id,
                'confirmed_at' => $now,
                'idempotency_key' => "srr-advres-{$idempotencyKey}",
            ]);
        }

        // 4. Process New Customer Advance (no cash movement!)
        if (bccomp($requestedNewAdvance, '0.00', 2) > 0) {
            $newAdv = CustomerAdvanceCredit::create([
                'business_id' => $salesReturn->business_id,
                'customer_id' => $customer->id,
                'source_type' => SalesReturn::class,
                'source_id' => $salesReturn->id,
                'reference_number' => $salesReturn->return_number . '-ADV',
                'original_amount' => number_format((float) $requestedNewAdvance, self::SCALE, '.', ''),
                'remaining_amount' => number_format((float) $requestedNewAdvance, self::SCALE, '.', ''),
                'status' => 'available',
            ]);

            SalesReturnRefund::create([
                'business_id' => $salesReturn->business_id,
                'sales_return_id' => $salesReturn->id,
                'settlement_type' => 'new_advance',
                'amount' => $requestedNewAdvance,
                'refund_status' => 'confirmed',
                'customer_advance_credit_id' => $newAdv->id,
                'confirmed_by' => $actor->id,
                'confirmed_at' => $now,
                'idempotency_key' => "srr-newadv-{$idempotencyKey}",
            ]);
        }

        // 5. Process Cash & Electronic Refunds (atomic FinancialAccountTransaction once per confirmed refund)
        foreach ($refundLegs as $idx => $leg) {
            $amt = number_format((float) ($leg['amount'] ?? 0), 2, '.', '');
            if (bccomp($amt, '0.00', 2) <= 0) {
                continue;
            }

            $method = PaymentMethod::query()
                ->where('business_id', $salesReturn->business_id)
                ->findOrFail((int) $leg['payment_method_id']);
            $account = FinancialAccount::query()
                ->where('business_id', $salesReturn->business_id)
                ->lockForUpdate()
                ->findOrFail((int) $leg['financial_account_id']);

            $isCash = $method->method_type === 'cash';
            $isConfirmed = $isCash ? true : (bool) ($leg['is_confirmed'] ?? false);
            $extRef = ! empty($leg['external_reference']) ? trim((string) $leg['external_reference']) : null;

            if (! $isCash && $method->requires_reference && empty($extRef)) {
                throw ValidationException::withMessages(["refunds.{$idx}.external_reference" => "Refund reference is required for {$method->name}."]);
            }

            $refundRow = SalesReturnRefund::create([
                'business_id' => $salesReturn->business_id,
                'sales_return_id' => $salesReturn->id,
                'settlement_type' => $isCash ? 'cash_refund' : 'electronic_refund',
                'payment_method_id' => $method->id,
                'financial_account_id' => $account->id,
                'amount' => $amt,
                'external_reference' => $extRef,
                'refund_status' => $isConfirmed ? 'confirmed' : 'pending',
                'confirmed_by' => $isConfirmed ? $actor->id : null,
                'confirmed_at' => $isConfirmed ? $now : null,
                'idempotency_key' => "srr-pay-{$idx}-{$idempotencyKey}",
            ]);

            if ($isConfirmed) {
                if (bccomp((string) $account->current_balance, $amt, 2) < 0) {
                    throw ValidationException::withMessages([
                        "refunds.{$idx}.amount" => "Insufficient balance in {$account->name} for refund of BDT {$amt}.",
                    ]);
                }

                $newBal = bcsub((string) $account->current_balance, number_format((float) $amt, self::SCALE, '.', ''), self::SCALE);
                $account->update(['current_balance' => $newBal]);

                $fat = FinancialAccountTransaction::create([
                    'business_id' => $salesReturn->business_id,
                    'financial_account_id' => $account->id,
                    'transaction_type' => 'debit',
                    'signed_amount' => bcsub('0.000000', number_format((float) $amt, self::SCALE, '.', ''), self::SCALE),
                    'balance_after' => $newBal,
                    'source_type' => SalesReturnRefund::class,
                    'source_id' => $refundRow->id,
                    'effective_date' => $todayStr,
                    'notes' => "Sales Return Refund {$salesReturn->return_number} ({$method->name})",
                    'created_by' => $actor->id,
                ]);
                $refundRow->update(['financial_account_transaction_id' => $fat->id]);

                if ($isCash) {
                    app(CashRegisterService::class)->attributePostedCash($fat, $salesReturn->shop_id, 'refund');
                    $cashRefundTotal = bcadd($cashRefundTotal, $amt, 2);
                } else {
                    $electronicRefundTotal = bcadd($electronicRefundTotal, $amt, 2);
                }
            } else {
                $pendingExternalTotal = bcadd($pendingExternalTotal, $amt, 2);
            }
        }

        // 6. Exchange Credit Reservation
        if (bccomp($requestedExchangeCredit, '0.00', 2) > 0) {
            SalesReturnRefund::create([
                'business_id' => $salesReturn->business_id,
                'sales_return_id' => $salesReturn->id,
                'settlement_type' => 'exchange_credit',
                'amount' => $requestedExchangeCredit,
                'refund_status' => 'confirmed',
                'confirmed_by' => $actor->id,
                'confirmed_at' => $now,
                'idempotency_key' => "srr-exch-{$idempotencyKey}",
            ]);
        }

        // 7. Customer Account Ledger & Projection Update (Registered Customers)
        if (! $customer->is_walk_in) {
            $lastEntryId = null;

            // 7a. Sales Return Credit (-entitlement against customer receivable)
            $retEntry = CustomerAccountEntry::create([
                'business_id' => $salesReturn->business_id,
                'customer_id' => $customer->id,
                'entry_type' => 'sales_return_credit',
                'reference_type' => SalesReturn::class,
                'reference_id' => $salesReturn->id,
                'reference_number' => $salesReturn->return_number,
                'debit_amount' => '0.00',
                'credit_amount' => $entitlement,
                'signed_delta' => bcsub('0.00', $entitlement, 2),
                'effective_date' => $todayStr,
                'actor_id' => $actor->id,
                'notes' => "Sales Return {$salesReturn->return_number} against {$invoice->invoice_number}",
                'idempotency_key' => "entry-sr-{$idempotencyKey}",
                'created_at' => $now,
            ]);
            $lastEntryId = $retEntry->id;

            // 7b. Actual outgoing cash/electronic refund (+debit balancing the credit)
            $totalCashOrElecOut = bcadd($cashRefundTotal, $electronicRefundTotal, 2);
            if (bccomp($totalCashOrElecOut, '0.00', 2) > 0) {
                $refEntry = CustomerAccountEntry::create([
                    'business_id' => $salesReturn->business_id,
                    'customer_id' => $customer->id,
                    'entry_type' => 'sales_return_refund',
                    'reference_type' => SalesReturn::class,
                    'reference_id' => $salesReturn->id,
                    'reference_number' => $salesReturn->return_number,
                    'debit_amount' => $totalCashOrElecOut,
                    'credit_amount' => '0.00',
                    'signed_delta' => $totalCashOrElecOut,
                    'effective_date' => $todayStr,
                    'actor_id' => $actor->id,
                    'notes' => "Customer Refund for {$salesReturn->return_number}",
                    'idempotency_key' => "entry-sr-ref-{$idempotencyKey}",
                    'created_at' => $now,
                ]);
                $lastEntryId = $refEntry->id;
            }

            // Recompute projection directly from authoritative open obligations & available advances
            $grossReceivables = CustomerReceivableObligation::query()
                ->where('business_id', $salesReturn->business_id)
                ->where('customer_id', $customer->id)
                ->whereIn('status', ['open', 'partially_settled'])
                ->sum('remaining_amount');

            $availableAdvances = CustomerAdvanceCredit::query()
                ->where('business_id', $salesReturn->business_id)
                ->where('customer_id', $customer->id)
                ->whereIn('status', ['available', 'partially_used'])
                ->sum('remaining_amount');

            $grossStr = number_format((float) $grossReceivables, self::SCALE, '.', '');
            $advStr = number_format((float) $availableAdvances, self::SCALE, '.', '');
            $netStr = bcsub($grossStr, $advStr, self::SCALE);

            $proj = CustomerAccountProjection::query()
                ->where('business_id', $salesReturn->business_id)
                ->where('customer_id', $customer->id)
                ->first();

            if ($proj) {
                $proj->update([
                    'gross_receivables' => $grossStr,
                    'available_advances' => $advStr,
                    'net_position' => $netStr,
                    'last_entry_id' => $lastEntryId,
                ]);
            }
        }

        $refundStatus = bccomp($pendingExternalTotal, '0.00', 2) > 0
            ? 'pending_external'
            : 'settled';

        return [
            'due_reduction_amount' => $dueReduction,
            'cash_refund_amount' => $cashRefundTotal,
            'electronic_refund_amount' => $electronicRefundTotal,
            'advance_restored_amount' => $requestedAdvanceRestore,
            'new_advance_created_amount' => $requestedNewAdvance,
            'other_obligation_adjusted_amount' => $requestedOtherObligation,
            'exchange_credit_applied_amount' => $requestedExchangeCredit,
            'refund_status' => $refundStatus,
        ];
    }
}
