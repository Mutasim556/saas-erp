<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SalePayment;
use Modules\Grocery\Models\SalePaymentAllocation;
use Modules\Grocery\Models\SalePaymentAuditLog;
use Modules\Grocery\Models\SalePaymentTender;

class SalesPaymentService
{
    public const SCALE = 6;

    public function __construct(
        protected SalesPaymentCalculationService $calcService,
    ) {}

    public function generatePaymentReferenceLocked(int $businessId): string
    {
        $last = SalePayment::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->lockForUpdate()
            ->value('payment_reference');

        $next = 1;
        if (is_string($last) && preg_match('/PAY-(\d+)/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return 'PAY-' . str_pad((string) $next, 6, '0', STR_PAD_LEFT);
    }

    /**
     * Validate payment methods, receiving accounts, shop authorization,
     * reference requirements, duplicate external references, and confirmation states.
     *
     * @return array{prepared_tenders: array<int, array<string, mixed>>, calculation: array<string, mixed>}
     */
    public function validateAndCalculate(
        int $businessId,
        ?Shop $shop,
        string $invoicePayable,
        array $rawTenders,
        User $actor,
    ): array {
        if (empty($rawTenders)) {
            throw ValidationException::withMessages(['tenders' => 'At least one payment tender is required.']);
        }

        $prepared = [];
        $calcInputs = [];

        foreach ($rawTenders as $idx => $raw) {
            $method = PaymentMethod::query()
                ->where('business_id', $businessId)
                ->find((int) ($raw['payment_method_id'] ?? 0));

            if (! $method || $method->status !== 'active') {
                throw ValidationException::withMessages([
                    "tenders.{$idx}.payment_method_id" => 'Selected payment method is inactive or unauthorized.',
                ]);
            }

            if ($shop && ! empty($method->allowed_shop_ids)) {
                $allowed = array_map('intval', $method->allowed_shop_ids);
                if (! in_array($shop->id, $allowed, true)) {
                    throw ValidationException::withMessages([
                        "tenders.{$idx}.payment_method_id" => "Payment method {$method->name} is not enabled for {$shop->name}.",
                    ]);
                }
            }

            $accountId = ! empty($raw['financial_account_id'])
                ? (int) $raw['financial_account_id']
                : ($method->default_financial_account_id ? (int) $method->default_financial_account_id : 0);

            $account = FinancialAccount::query()
                ->where('business_id', $businessId)
                ->find($accountId);

            if (! $account || $account->status !== 'active') {
                throw ValidationException::withMessages([
                    "tenders.{$idx}.financial_account_id" => "Receiving account for {$method->name} is inactive or unauthorized.",
                ]);
            }

            if ($shop && $account->shop_id !== null && (int) $account->shop_id !== $shop->id) {
                throw ValidationException::withMessages([
                    "tenders.{$idx}.financial_account_id" => "Receiving account {$account->name} belongs to a different shop.",
                ]);
            }

            $extRef = isset($raw['external_reference']) ? trim((string) $raw['external_reference']) : '';
            if ($extRef === '') {
                $extRef = null;
            }

            if ($method->requires_reference && $extRef === null) {
                throw ValidationException::withMessages([
                    "tenders.{$idx}.external_reference" => "Transaction reference is required for {$method->name}.",
                ]);
            }

            if ($extRef !== null) {
                $dup = SalePaymentTender::query()
                    ->where('business_id', $businessId)
                    ->where('payment_method_id', $method->id)
                    ->where('financial_account_id', $account->id)
                    ->where('external_reference', $extRef)
                    ->whereIn('confirmation_status', ['confirmed', 'pending_confirmation'])
                    ->exists();

                if ($dup) {
                    throw ValidationException::withMessages([
                        "tenders.{$idx}.external_reference" => "Duplicate transaction reference '{$extRef}' already exists for {$method->name} ({$account->name}).",
                    ]);
                }
            }

            $isCash = strtolower((string) $method->method_type) === 'cash';
            $requiresConfirm = ! $isCash && ($method->requires_confirmation || $method->requires_clearance);
            $isConfirmed = $isCash ? true : ($requiresConfirm ? (bool) ($raw['is_confirmed'] ?? false) : true);
            $tenderKey = (string) ($raw['tender_key'] ?? "t-{$idx}");

            $prepared[] = [
                'tender_key' => $tenderKey,
                'method' => $method,
                'account' => $account,
                'tendered_amount' => (string) ($raw['tendered_amount'] ?? '0'),
                'external_reference' => $extRef,
                'is_confirmed' => $isConfirmed,
                'confirmation_source' => $isCash ? 'cash_immediate' : ($isConfirmed ? 'manual_verified' : 'manual_pending'),
                'confirmed_by' => $isConfirmed ? $actor->id : null,
                'confirmed_at' => $isConfirmed ? now() : null,
                'sort_order' => $idx + 1,
            ];

            $calcInputs[] = [
                'tender_key' => $tenderKey,
                'method_type' => (string) $method->method_type,
                'tendered_amount' => (string) ($raw['tendered_amount'] ?? '0'),
                'is_confirmed' => $isConfirmed,
            ];
        }

        $calculation = $this->calcService->calculate($invoicePayable, $calcInputs);

        return [
            'prepared_tenders' => $prepared,
            'calculation' => $calculation,
        ];
    }

    /**
     * Post a confirmed, fully-allocated payment inside the active checkout transaction.
     */
    public function postConfirmedPaymentForInvoice(
        SaleInvoice $invoice,
        array $validatedPayment,
        User $actor,
        string $idempotencyKey,
        ?string $notes = null,
    ): SalePayment {
        $existing = SalePayment::query()
            ->where('business_id', $invoice->business_id)
            ->where('idempotency_key', $idempotencyKey)
            ->with(['tenders', 'allocations'])
            ->first();

        if ($existing) {
            return $existing;
        }

        $calc = $validatedPayment['calculation'];
        $prepared = $validatedPayment['prepared_tenders'];
        $now = now();

        $payment = SalePayment::create([
            'business_id' => $invoice->business_id,
            'shop_id' => $invoice->shop_id,
            'sale_invoice_id' => $invoice->id,
            'customer_id' => $invoice->customer_id,
            'operator_user_id' => $actor->id,
            'payment_reference' => $this->generatePaymentReferenceLocked($invoice->business_id),
            'currency' => 'BDT',
            'payment_date' => $now,
            'invoice_payable_amount' => $calc['invoice_payable_amount'],
            'total_cash_tendered' => $calc['total_cash_tendered'],
            'total_electronic_entered' => $calc['total_electronic_entered'],
            'total_electronic_confirmed' => $calc['total_electronic_confirmed'],
            'total_confirmed_tendered' => $calc['total_confirmed_tendered'],
            'cash_change_amount' => $calc['cash_change_amount'],
            'net_cash_retained' => $calc['net_cash_retained'],
            'net_electronic_retained' => $calc['net_electronic_retained'],
            'net_total_retained' => $calc['net_total_retained'],
            'allocated_to_invoice_amount' => $calc['allocated_to_invoice_amount'],
            'electronic_excess_amount' => $calc['electronic_excess_amount'],
            'remaining_unpaid_amount' => $calc['remaining_unpaid_amount'],
            'confirmation_status' => 'confirmed',
            'posting_status' => 'posted',
            'idempotency_key' => $idempotencyKey,
            'notes' => $notes,
            'posted_at' => $now,
            'created_by' => $actor->id,
            'updated_by' => $actor->id,
        ]);

        // Deterministic account lock ordering to avoid deadlocks
        $accountIds = collect($prepared)->pluck('account.id')->unique()->sort()->values()->all();
        $lockedAccounts = FinancialAccount::query()
            ->where('business_id', $invoice->business_id)
            ->whereIn('id', $accountIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        foreach ($prepared as $row) {
            /** @var PaymentMethod $method */
            $method = $row['method'];
            /** @var FinancialAccount $account */
            $account = $lockedAccounts->get($row['account']->id);
            $breakdown = $calc['tender_breakdowns'][$row['tender_key']];
            $netRetained = (string) $breakdown['net_retained_amount'];

            $fatId = null;
            if (bccomp($netRetained, '0.00', 2) > 0) {
                $newBal = bcadd((string) $account->current_balance, $netRetained, self::SCALE);
                $account->update(['current_balance' => $newBal]);

                $fat = FinancialAccountTransaction::create([
                    'business_id' => $invoice->business_id,
                    'financial_account_id' => $account->id,
                    'transaction_type' => 'credit',
                    'signed_amount' => $netRetained,
                    'balance_after' => $newBal,
                    'source_type' => SalePayment::class,
                    'source_id' => $payment->id,
                    'effective_date' => $now->toDateString(),
                    'notes' => "POS Sale {$invoice->invoice_number} ({$payment->payment_reference} · {$method->name})",
                    'created_by' => $actor->id,
                ]);
                if ($method->method_type === 'cash') {
                    app(CashRegisterService::class)->attributePostedCash($fat, $invoice->shop_id, 'sales_receipt');
                }
                $fatId = $fat->id;
            }

            SalePaymentTender::create([
                'business_id' => $invoice->business_id,
                'sale_payment_id' => $payment->id,
                'tender_key' => $row['tender_key'],
                'payment_method_id' => $method->id,
                'financial_account_id' => $account->id,
                'method_type_snapshot' => $method->method_type,
                'method_name_snapshot' => $method->name,
                'account_name_snapshot' => $account->name,
                'tendered_amount' => $breakdown['tendered_amount'],
                'cash_change_amount' => $breakdown['cash_change_amount'],
                'net_retained_amount' => $netRetained,
                'external_reference' => $row['external_reference'],
                'confirmation_status' => 'confirmed',
                'confirmation_source' => $row['confirmation_source'],
                'confirmed_by' => $row['confirmed_by'],
                'confirmed_at' => $row['confirmed_at'],
                'financial_account_transaction_id' => $fatId,
                'sort_order' => $row['sort_order'],
            ]);
        }

        if (bccomp((string) $calc['allocated_to_invoice_amount'], '0.00', 2) > 0) {
            SalePaymentAllocation::create([
                'business_id' => $invoice->business_id,
                'sale_payment_id' => $payment->id,
                'sale_invoice_id' => $invoice->id,
                'allocation_target' => 'current_invoice',
                'allocated_amount' => $calc['allocated_to_invoice_amount'],
                'allocated_at' => $now,
                'created_by' => $actor->id,
            ]);
        }

        SalePaymentAuditLog::create([
            'business_id' => $invoice->business_id,
            'sale_payment_id' => $payment->id,
            'event' => 'payment_posted',
            'previous_status' => 'draft',
            'new_status' => 'posted',
            'payload_json' => [
                'invoice_id' => $invoice->id,
                'invoice_number' => $invoice->invoice_number,
                'net_total_retained' => $calc['net_total_retained'],
                'cash_change_amount' => $calc['cash_change_amount'],
            ],
            'actor_id' => $actor->id,
            'created_at' => now(),
        ]);

        return $payment->fresh(['tenders', 'allocations']);
    }

    /**
     * Preserve an externally confirmed electronic payment when local checkout fails
     * (e.g., stock shortage) so it can be recovered/retried without charging again.
     */
    public function recordExternalRecoveryPayment(
        int $businessId,
        ?Shop $shop,
        ?int $invoiceId,
        ?int $customerId,
        User $actor,
        array $validatedPayment,
        string $idempotencyKey,
        string $failureReason,
    ): ?SalePayment {
        $confirmedElectronic = collect($validatedPayment['prepared_tenders'])
            ->filter(fn ($r) => strtolower((string) $r['method']->method_type) !== 'cash' && $r['is_confirmed'])
            ->values();

        if ($confirmedElectronic->isEmpty()) {
            return null;
        }

        return DB::transaction(function () use ($businessId, $shop, $invoiceId, $customerId, $actor, $confirmedElectronic, $idempotencyKey, $failureReason) {
            $recKey = "rec-{$idempotencyKey}";
            $existing = SalePayment::query()->where('business_id', $businessId)->where('idempotency_key', $recKey)->first();
            if ($existing) {
                return $existing;
            }

            $totalElectronic = '0.00';
            foreach ($confirmedElectronic as $row) {
                $totalElectronic = bcadd($totalElectronic, number_format((float) $row['tendered_amount'], 2, '.', ''), 2);
            }

            $now = now();
            $payment = SalePayment::create([
                'business_id' => $businessId,
                'shop_id' => $shop?->id,
                'sale_invoice_id' => $invoiceId,
                'customer_id' => $customerId,
                'operator_user_id' => $actor->id,
                'payment_reference' => $this->generatePaymentReferenceLocked($businessId),
                'currency' => 'BDT',
                'payment_date' => $now,
                'invoice_payable_amount' => '0.00',
                'total_cash_tendered' => '0.00',
                'total_electronic_entered' => $totalElectronic,
                'total_electronic_confirmed' => $totalElectronic,
                'total_confirmed_tendered' => $totalElectronic,
                'cash_change_amount' => '0.00',
                'net_cash_retained' => '0.00',
                'net_electronic_retained' => $totalElectronic,
                'net_total_retained' => $totalElectronic,
                'allocated_to_invoice_amount' => '0.00',
                'electronic_excess_amount' => $totalElectronic,
                'remaining_unpaid_amount' => '0.00',
                'confirmation_status' => 'confirmed',
                'posting_status' => 'recovery_needed',
                'idempotency_key' => $recKey,
                'notes' => "External payment preserved after local checkout failure: {$failureReason}",
                'created_by' => $actor->id,
                'updated_by' => $actor->id,
            ]);

            foreach ($confirmedElectronic as $row) {
                $amt = number_format((float) $row['tendered_amount'], 2, '.', '');
                $account = FinancialAccount::query()
                    ->where('business_id', $businessId)
                    ->whereKey($row['account']->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $newBal = bcadd((string) $account->current_balance, $amt, self::SCALE);
                $account->update(['current_balance' => $newBal]);

                $fat = FinancialAccountTransaction::create([
                    'business_id' => $businessId,
                    'financial_account_id' => $account->id,
                    'transaction_type' => 'credit',
                    'signed_amount' => $amt,
                    'balance_after' => $newBal,
                    'source_type' => SalePayment::class,
                    'source_id' => $payment->id,
                    'effective_date' => $now->toDateString(),
                    'notes' => "Unallocated external receipt {$payment->payment_reference} (Recovery)",
                    'created_by' => $actor->id,
                ]);

                SalePaymentTender::create([
                    'business_id' => $businessId,
                    'sale_payment_id' => $payment->id,
                    'tender_key' => $row['tender_key'],
                    'payment_method_id' => $row['method']->id,
                    'financial_account_id' => $account->id,
                    'method_type_snapshot' => $row['method']->method_type,
                    'method_name_snapshot' => $row['method']->name,
                    'account_name_snapshot' => $account->name,
                    'tendered_amount' => $amt,
                    'cash_change_amount' => '0.00',
                    'net_retained_amount' => $amt,
                    'external_reference' => $row['external_reference'],
                    'confirmation_status' => 'confirmed',
                    'confirmation_source' => $row['confirmation_source'],
                    'confirmed_by' => $row['confirmed_by'],
                    'confirmed_at' => $row['confirmed_at'],
                    'financial_account_transaction_id' => $fat->id,
                    'sort_order' => $row['sort_order'],
                ]);
            }

            SalePaymentAuditLog::create([
                'business_id' => $businessId,
                'sale_payment_id' => $payment->id,
                'event' => 'external_recovery_recorded',
                'previous_status' => 'confirmed',
                'new_status' => 'recovery_needed',
                'reason' => $failureReason,
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return $payment->fresh(['tenders']);
        });
    }

    /**
     * Read-only payment reconciliation check.
     */
    public function reconcileSalesPayment(SalePayment $payment): array
    {
        $issues = [];
        $tenders = $payment->tenders()->get();
        $allocations = $payment->allocations()->get();

        $tenderNetSum = '0.00';
        $fatSum = '0.00';

        foreach ($tenders as $t) {
            $tenderNetSum = bcadd($tenderNetSum, (string) $t->net_retained_amount, 2);
            if ($t->financial_account_transaction_id) {
                $fat = FinancialAccountTransaction::find($t->financial_account_transaction_id);
                if (! $fat) {
                    $issues[] = "Missing financial transaction #{$t->financial_account_transaction_id} for tender {$t->tender_key}.";
                } else {
                    $fatSum = bcadd($fatSum, number_format((float) $fat->signed_amount, 2, '.', ''), 2);
                }
            } elseif (bccomp((string) $t->net_retained_amount, '0.00', 2) > 0 && $payment->posting_status === 'posted') {
                $issues[] = "Tender {$t->tender_key} has retained amount {$t->net_retained_amount} without financial transaction.";
            }
        }

        if (bccomp($tenderNetSum, (string) $payment->net_total_retained, 2) !== 0) {
            $issues[] = "Tender retained sum ({$tenderNetSum}) differs from payment net_total_retained ({$payment->net_total_retained}).";
        }

        if ($payment->posting_status === 'posted' && bccomp($fatSum, (string) $payment->net_total_retained, 2) !== 0) {
            $issues[] = "Financial account transaction sum ({$fatSum}) differs from net_total_retained ({$payment->net_total_retained}).";
        }

        $allocSum = '0.00';
        foreach ($allocations as $a) {
            $allocSum = bcadd($allocSum, (string) $a->allocated_amount, 2);
        }

        if (bccomp($allocSum, (string) $payment->net_total_retained, 2) > 0) {
            $issues[] = "Allocated sum ({$allocSum}) exceeds net_total_retained ({$payment->net_total_retained}).";
        }

        return [
            'sale_payment_id' => $payment->id,
            'tender_net_sum' => $tenderNetSum,
            'financial_tx_sum' => $fatSum,
            'allocated_sum' => $allocSum,
            'issues' => $issues,
            'is_consistent' => empty($issues),
        ];
    }
}
