<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceApplication;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\CustomerCollectionAllocation;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceSettlementSnapshot;
use Modules\Grocery\Models\SalePayment;
use Modules\Grocery\Models\SalePaymentAllocation;

class POSCustomerSettlementService
{
    public const SCALE = 6;

    public function __construct(
        protected POSSettlementPreviewService $previewService,
        protected CustomerCollectionService $collectionService,
    ) {}

    /**
     * Execute customer settlement inside the active checkout DB::transaction():
     * locks projection, advances, and obligations; consumes advances; allocates previous dues;
     * creates new invoice receivable and/or new advance; posts canonical ledger entries;
     * and records an immutable SaleInvoiceSettlementSnapshot.
     */
    public function settleForCheckout(
        SaleInvoice $invoice,
        Customer $customer,
        ?Shop $shop,
        ?SalePayment $payment,
        array $settlementInput,
        array $tenders,
        User $actor,
        string $idempotencyKey,
        bool $allowCreditOverride = false,
    ): array {
        $existingSnapshot = SaleInvoiceSettlementSnapshot::query()
            ->where('business_id', $invoice->business_id)
            ->where('sale_invoice_id', $invoice->id)
            ->first();

        if ($existingSnapshot) {
            return [
                'snapshot' => $existingSnapshot,
                'payment_status' => $invoice->payment_status,
            ];
        }

        // Lock projection row first (deterministic lock ordering for concurrent cashiers)
        if (! $customer->is_walk_in) {
            CustomerAccountProjection::query()
                ->where('business_id', $invoice->business_id)
                ->where('customer_id', $customer->id)
                ->lockForUpdate()
                ->first();
        }

        $txDate = ($invoice->invoice_date ? Carbon::parse($invoice->invoice_date) : now('Asia/Dhaka'))->timezone('Asia/Dhaka');

        $preview = $this->previewService->preview(
            $invoice->business_id,
            $shop,
            $customer,
            (string) $invoice->final_total,
            $settlementInput,
            $tenders,
            $allowCreditOverride,
            $txDate,
        );

        if (! $preview['approved']) {
            throw ValidationException::withMessages([
                'settlement' => $preview['errors'][0] ?? 'Customer settlement validation failed.',
            ]);
        }

        $a = $preview['amounts'];
        $now = now();
        $todayStr = $txDate->toDateString();

        // Walk-in fully paid fast-path
        if ($customer->is_walk_in) {
            $snapshot = SaleInvoiceSettlementSnapshot::create([
                'business_id' => $invoice->business_id,
                'sale_invoice_id' => $invoice->id,
                'customer_id' => $customer->id,
                'invoice_amount' => $a['invoice_amount'],
                'payment_allocated_to_invoice' => $a['payment_allocated_to_invoice'],
                'cash_change_amount' => $a['cash_change_amount'],
                'net_money_retained' => $a['net_money_retained'],
                'posted_at' => $now,
                'created_by' => $actor->id,
            ]);

            return [
                'snapshot' => $snapshot,
                'payment_status' => 'paid',
                'paid_amount' => $a['payment_allocated_to_invoice'],
                'due_amount' => '0.00',
                'due_date' => null,
            ];
        }

        // 1. Consume Advances (U for current invoice, V for previous dues) under lockForUpdate
        $uAmt = (string) $a['advance_applied_to_invoice'];
        $vAmt = (string) $a['advance_applied_to_previous'];
        $totalAdvanceToConsume = bcadd($uAmt, $vAmt, 2);

        if (bccomp($totalAdvanceToConsume, '0.00', 2) > 0) {
            $advances = CustomerAdvanceCredit::query()
                ->where('business_id', $invoice->business_id)
                ->where('customer_id', $customer->id)
                ->whereIn('status', ['available', 'partially_used'])
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $remU = $uAmt;
            $remV = $vAmt;

            foreach ($advances as $adv) {
                $avail = (string) $adv->remaining_amount;
                if (bccomp($avail, '0.000000', self::SCALE) <= 0) {
                    continue;
                }

                $usedFromThis = '0.000000';

                if (bccomp($remU, '0.00', 2) > 0) {
                    $takeU = bccomp($avail, $remU, self::SCALE) >= 0 ? $remU : $avail;
                    $avail = bcsub($avail, $takeU, self::SCALE);
                    $remU = bcsub($remU, number_format((float) $takeU, 2, '.', ''), 2);
                    $usedFromThis = bcadd($usedFromThis, $takeU, self::SCALE);

                    CustomerAdvanceApplication::create([
                        'business_id' => $invoice->business_id,
                        'customer_id' => $customer->id,
                        'customer_advance_credit_id' => $adv->id,
                        'sale_invoice_id' => $invoice->id,
                        'application_target' => 'current_invoice',
                        'applied_amount' => number_format((float) $takeU, 2, '.', ''),
                        'source_reference_snapshot' => $adv->reference_number,
                        'target_reference_snapshot' => $invoice->invoice_number,
                        'applied_at' => $now,
                        'actor_id' => $actor->id,
                    ]);
                }

                if (bccomp($remV, '0.00', 2) > 0 && bccomp($avail, '0.000000', self::SCALE) > 0) {
                    $takeV = bccomp($avail, $remV, self::SCALE) >= 0 ? $remV : $avail;
                    $avail = bcsub($avail, $takeV, self::SCALE);
                    $remV = bcsub($remV, number_format((float) $takeV, 2, '.', ''), 2);
                    $usedFromThis = bcadd($usedFromThis, $takeV, self::SCALE);

                    CustomerAdvanceApplication::create([
                        'business_id' => $invoice->business_id,
                        'customer_id' => $customer->id,
                        'customer_advance_credit_id' => $adv->id,
                        'sale_invoice_id' => $invoice->id,
                        'application_target' => 'previous_obligation',
                        'applied_amount' => number_format((float) $takeV, 2, '.', ''),
                        'source_reference_snapshot' => $adv->reference_number,
                        'target_reference_snapshot' => 'PREV_DUE',
                        'applied_at' => $now,
                        'actor_id' => $actor->id,
                    ]);
                }

                if (bccomp($usedFromThis, '0.000000', self::SCALE) > 0) {
                    $adv->update([
                        'remaining_amount' => $avail,
                        'status' => bccomp($avail, '0.000000', self::SCALE) === 0 ? 'exhausted' : 'partially_used',
                    ]);
                }

                if (bccomp($remU, '0.00', 2) <= 0 && bccomp($remV, '0.00', 2) <= 0) {
                    break;
                }
            }

            if (bccomp($remU, '0.00', 2) > 0 || bccomp($remV, '0.00', 2) > 0) {
                throw ValidationException::withMessages(['advance' => 'Available advance changed concurrently and is insufficient.']);
            }
        }

        // 2. Previous Due Collection (V + C) -> Linked CustomerCollection + Allocations (NO duplicate cash movement)
        $cAmt = (string) $a['payment_allocated_to_previous'];
        $prevSettleTotal = bcadd($vAmt, $cAmt, 2);
        $linkedCollectionId = null;

        if (bccomp($prevSettleTotal, '0.00', 2) > 0) {
            $collection = CustomerCollection::create([
                'business_id' => $invoice->business_id,
                'customer_id' => $customer->id,
                'shop_id' => $shop?->id,
                'sale_payment_id' => $payment?->id,
                'linked_sale_invoice_id' => $invoice->id,
                'reference_number' => $this->generateCollectionRefLocked($invoice->business_id),
                'collection_type' => 'due_collection',
                'collection_date' => $todayStr,
                'total_tender_amount' => number_format((float) $cAmt, self::SCALE, '.', ''),
                'applied_advance_amount' => number_format((float) $vAmt, self::SCALE, '.', ''),
                'allocated_due_amount' => number_format((float) $prevSettleTotal, self::SCALE, '.', ''),
                'excess_to_advance_amount' => '0.000000',
                'previous_gross_receivables' => number_format((float) $a['previous_gross_outstanding'], self::SCALE, '.', ''),
                'remaining_gross_receivables' => number_format((float) $a['remaining_previous_outstanding'], self::SCALE, '.', ''),
                'previous_available_advances' => number_format((float) $a['available_advance_before'], self::SCALE, '.', ''),
                'remaining_available_advances' => number_format((float) $a['remaining_advance_after'], self::SCALE, '.', ''),
                'status' => 'posted',
                'idempotency_key' => "pos-col-{$idempotencyKey}",
                'notes' => "POS Previous Due Collection ({$invoice->invoice_number})",
                'created_by' => $actor->id,
                'posted_by' => $actor->id,
                'posted_at' => $now,
            ]);
            $linkedCollectionId = $collection->id;

            $manualObs = is_array($settlementInput['manual_obligations'] ?? null)
                ? $settlementInput['manual_obligations']
                : [];

            if (! empty($manualObs)) {
                foreach ($manualObs as $mo) {
                    $allocAmt = number_format((float) ($mo['allocated_amount'] ?? 0), self::SCALE, '.', '');
                    if (bccomp($allocAmt, '0.000000', self::SCALE) <= 0) {
                        continue;
                    }
                    $ob = CustomerReceivableObligation::query()
                        ->where('business_id', $invoice->business_id)
                        ->where('customer_id', $customer->id)
                        ->whereKey((int) $mo['obligation_id'])
                        ->lockForUpdate()
                        ->firstOrFail();

                    if (bccomp($allocAmt, (string) $ob->remaining_amount, self::SCALE) > 0) {
                        throw ValidationException::withMessages(['obligations' => "Obligation {$ob->reference_number} balance changed concurrently."]);
                    }
                    $prevRem = (string) $ob->remaining_amount;
                    $newRem = bcsub($prevRem, $allocAmt, self::SCALE);
                    $ob->update([
                        'remaining_amount' => $newRem,
                        'status' => bccomp($newRem, '0.000000', self::SCALE) === 0 ? 'settled' : 'partially_settled',
                    ]);
                    CustomerCollectionAllocation::create([
                        'business_id' => $invoice->business_id,
                        'collection_id' => $collection->id,
                        'obligation_id' => $ob->id,
                        'allocated_amount' => $allocAmt,
                        'previous_remaining_amount' => $prevRem,
                        'after_remaining_amount' => $newRem,
                    ]);
                }
            } else {
                // Oldest-first allocation (due_date ASC NULLS LAST, id ASC)
                $openObs = CustomerReceivableObligation::query()
                    ->where('business_id', $invoice->business_id)
                    ->where('customer_id', $customer->id)
                    ->whereIn('status', ['open', 'partially_settled'])
                    ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC')
                    ->orderBy('due_date')
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                $toAllocate = number_format((float) $prevSettleTotal, self::SCALE, '.', '');
                foreach ($openObs as $ob) {
                    if (bccomp($toAllocate, '0.000000', self::SCALE) <= 0) {
                        break;
                    }
                    $prevRem = (string) $ob->remaining_amount;
                    $take = bccomp($prevRem, $toAllocate, self::SCALE) >= 0 ? $toAllocate : $prevRem;
                    $newRem = bcsub($prevRem, $take, self::SCALE);
                    $ob->update([
                        'remaining_amount' => $newRem,
                        'status' => bccomp($newRem, '0.000000', self::SCALE) === 0 ? 'settled' : 'partially_settled',
                    ]);
                    CustomerCollectionAllocation::create([
                        'business_id' => $invoice->business_id,
                        'collection_id' => $collection->id,
                        'obligation_id' => $ob->id,
                        'allocated_amount' => $take,
                        'previous_remaining_amount' => $prevRem,
                        'after_remaining_amount' => $newRem,
                    ]);
                    $toAllocate = bcsub($toAllocate, $take, self::SCALE);
                }

                if (bccomp($toAllocate, '0.000000', self::SCALE) > 0) {
                    throw ValidationException::withMessages(['obligations' => 'Previous obligations changed concurrently and cannot absorb full settlement.']);
                }
            }

            if ($payment && bccomp($cAmt, '0.00', 2) > 0) {
                SalePaymentAllocation::create([
                    'business_id' => $invoice->business_id,
                    'sale_payment_id' => $payment->id,
                    'sale_invoice_id' => $invoice->id,
                    'allocation_target' => 'previous_obligation',
                    'allocated_amount' => $cAmt,
                    'allocated_at' => $now,
                    'created_by' => $actor->id,
                ]);
            }
        }

        // 3. Create New CustomerReceivableObligation if current invoice has unpaid balance
        $newInvDue = (string) $a['new_invoice_outstanding'];
        $linkedObligationId = null;
        if (bccomp($newInvDue, '0.00', 2) > 0) {
            $ob = CustomerReceivableObligation::create([
                'business_id' => $invoice->business_id,
                'customer_id' => $customer->id,
                'source_type' => SaleInvoice::class,
                'source_id' => $invoice->id,
                'reference_number' => $invoice->invoice_number,
                'original_amount' => number_format((float) $invoice->final_total, self::SCALE, '.', ''),
                'remaining_amount' => number_format((float) $newInvDue, self::SCALE, '.', ''),
                'due_date' => $preview['effective_due_date'] ?? $todayStr,
                'status' => bccomp($newInvDue, (string) $invoice->final_total, 2) < 0 ? 'partially_settled' : 'open',
            ]);
            $linkedObligationId = $ob->id;
        }

        // 4. Create New CustomerAdvanceCredit if E > 0
        $eAmt = (string) $a['new_advance_created'];
        $linkedAdvanceId = null;
        if (bccomp($eAmt, '0.00', 2) > 0) {
            $adv = CustomerAdvanceCredit::create([
                'business_id' => $invoice->business_id,
                'customer_id' => $customer->id,
                'source_type' => $payment ? SalePayment::class : SaleInvoice::class,
                'source_id' => $payment?->id ?? $invoice->id,
                'reference_number' => $payment?->payment_reference ?? $invoice->invoice_number,
                'original_amount' => number_format((float) $eAmt, self::SCALE, '.', ''),
                'remaining_amount' => number_format((float) $eAmt, self::SCALE, '.', ''),
                'status' => 'available',
            ]);
            $linkedAdvanceId = $adv->id;

            if ($payment) {
                SalePaymentAllocation::create([
                    'business_id' => $invoice->business_id,
                    'sale_payment_id' => $payment->id,
                    'sale_invoice_id' => $invoice->id,
                    'allocation_target' => 'advance_credit',
                    'allocated_amount' => $eAmt,
                    'allocated_at' => $now,
                    'created_by' => $actor->id,
                ]);
            }
        }

        // 5. Append immutable CustomerAccountEntry records (separate events, zero double-counting)
        $lastEntryId = null;
        $sAmt = (string) $a['invoice_amount'];
        $mAmt = (string) $a['payment_allocated_to_invoice'];

        // 5a. Sales invoice debit S
        $invEntry = CustomerAccountEntry::create([
            'business_id' => $invoice->business_id,
            'customer_id' => $customer->id,
            'entry_type' => 'invoice_sale',
            'reference_type' => SaleInvoice::class,
            'reference_id' => $invoice->id,
            'reference_number' => $invoice->invoice_number,
            'debit_amount' => $sAmt,
            'credit_amount' => '0.00',
            'signed_delta' => $sAmt,
            'effective_date' => $todayStr,
            'actor_id' => $actor->id,
            'notes' => "POS Sales Invoice {$invoice->invoice_number}",
            'idempotency_key' => "entry-inv-{$idempotencyKey}",
            'created_at' => $now,
        ]);
        $lastEntryId = $invEntry->id;

        // 5b. Incoming payment allocated to current invoice M
        if (bccomp($mAmt, '0.00', 2) > 0 && $payment) {
            $payEntry = CustomerAccountEntry::create([
                'business_id' => $invoice->business_id,
                'customer_id' => $customer->id,
                'entry_type' => 'invoice_payment',
                'reference_type' => SalePayment::class,
                'reference_id' => $payment->id,
                'reference_number' => $payment->payment_reference,
                'debit_amount' => '0.00',
                'credit_amount' => $mAmt,
                'signed_delta' => bcsub('0.00', $mAmt, 2),
                'effective_date' => $todayStr,
                'actor_id' => $actor->id,
                'notes' => "POS Payment {$payment->payment_reference} for {$invoice->invoice_number}",
                'idempotency_key' => "entry-pay-inv-{$idempotencyKey}",
                'created_at' => $now,
            ]);
            $lastEntryId = $payEntry->id;
        }

        // 5c. Previous due collection C
        if (bccomp($cAmt, '0.00', 2) > 0 && $linkedCollectionId) {
            $colEntry = CustomerAccountEntry::create([
                'business_id' => $invoice->business_id,
                'customer_id' => $customer->id,
                'entry_type' => 'due_collection',
                'reference_type' => CustomerCollection::class,
                'reference_id' => $linkedCollectionId,
                'reference_number' => $payment?->payment_reference ?? $invoice->invoice_number,
                'debit_amount' => '0.00',
                'credit_amount' => $cAmt,
                'signed_delta' => bcsub('0.00', $cAmt, 2),
                'effective_date' => $todayStr,
                'actor_id' => $actor->id,
                'notes' => "Previous Due Collection via POS ({$invoice->invoice_number})",
                'idempotency_key' => "entry-col-{$idempotencyKey}",
                'created_at' => $now,
            ]);
            $lastEntryId = $colEntry->id;
        }

        // 5d. New advance E
        if (bccomp($eAmt, '0.00', 2) > 0) {
            $advEntry = CustomerAccountEntry::create([
                'business_id' => $invoice->business_id,
                'customer_id' => $customer->id,
                'entry_type' => 'advance_receipt',
                'reference_type' => CustomerAdvanceCredit::class,
                'reference_id' => $linkedAdvanceId,
                'reference_number' => $payment?->payment_reference ?? $invoice->invoice_number,
                'debit_amount' => '0.00',
                'credit_amount' => $eAmt,
                'signed_delta' => bcsub('0.00', $eAmt, 2),
                'effective_date' => $todayStr,
                'actor_id' => $actor->id,
                'notes' => "New Customer Advance via POS ({$invoice->invoice_number})",
                'idempotency_key' => "entry-adv-{$idempotencyKey}",
                'created_at' => $now,
            ]);
            $lastEntryId = $advEntry->id;
        }

        // 6. Recompute CustomerAccountProjection from authoritative subledgers
        $grossRec = (string) (CustomerReceivableObligation::query()
            ->where('business_id', $invoice->business_id)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['open', 'partially_settled'])
            ->sum('remaining_amount') ?: '0.000000');

        $availAdv = (string) (CustomerAdvanceCredit::query()
            ->where('business_id', $invoice->business_id)
            ->where('customer_id', $customer->id)
            ->whereIn('status', ['available', 'partially_used'])
            ->sum('remaining_amount') ?: '0.000000');

        CustomerAccountProjection::updateOrCreate(
            ['business_id' => $invoice->business_id, 'customer_id' => $customer->id],
            [
                'is_initialized' => true,
                'gross_receivables' => $grossRec,
                'available_advances' => $availAdv,
                'net_position' => bcsub($grossRec, $availAdv, self::SCALE),
                'last_entry_id' => $lastEntryId,
            ],
        );

        // 7. Persist immutable Settlement Snapshot
        $snapshot = SaleInvoiceSettlementSnapshot::create([
            'business_id' => $invoice->business_id,
            'sale_invoice_id' => $invoice->id,
            'customer_id' => $customer->id,
            'invoice_amount' => $sAmt,
            'previous_gross_outstanding' => $a['previous_gross_outstanding'],
            'available_advance_before' => $a['available_advance_before'],
            'advance_applied_to_invoice' => $uAmt,
            'advance_applied_to_previous' => $vAmt,
            'payment_allocated_to_invoice' => $mAmt,
            'payment_allocated_to_previous' => $cAmt,
            'new_advance_created' => $eAmt,
            'cash_change_amount' => $a['cash_change_amount'],
            'net_money_retained' => $a['net_money_retained'],
            'new_invoice_outstanding' => $newInvDue,
            'remaining_previous_outstanding' => $a['remaining_previous_outstanding'],
            'final_gross_outstanding' => $a['final_gross_outstanding'],
            'remaining_advance_after' => $a['remaining_advance_after'],
            'credit_due_date' => $preview['effective_due_date'],
            'credit_policy_snapshot_json' => $preview['credit_policy'],
            'linked_collection_id' => $linkedCollectionId,
            'linked_advance_credit_id' => $linkedAdvanceId,
            'linked_obligation_id' => $linkedObligationId,
            'posted_at' => $now,
            'created_by' => $actor->id,
        ]);

        $settledOnInvoice = bcadd($uAmt, $mAmt, 2);
        $paymentStatus = bccomp($newInvDue, '0.00', 2) === 0
            ? 'paid'
            : (bccomp($settledOnInvoice, '0.00', 2) > 0 ? 'partially_paid' : 'unpaid');

        return [
            'snapshot' => $snapshot,
            'payment_status' => $paymentStatus,
            'paid_amount' => $settledOnInvoice,
            'due_amount' => $newInvDue,
            'due_date' => $preview['effective_due_date'],
        ];
    }

    private function generateCollectionRefLocked(int $businessId): string
    {
        $last = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->lockForUpdate()
            ->value('reference_number');

        $next = 1;
        if (is_string($last) && preg_match('/CDC-(\d+)/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return 'CDC-' . str_pad((string) $next, 6, '0', STR_PAD_LEFT);
    }
}
