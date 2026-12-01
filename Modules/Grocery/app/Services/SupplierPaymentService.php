<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\SupplierPayment;
use Modules\Grocery\Models\SupplierPaymentAllocation;

class SupplierPaymentService
{
    public const SCALE = 6;

    public function generatePaymentNumber(int $businessId): string
    {
        $count = SupplierPayment::query()->where('business_id', $businessId)->count() + 1;

        return 'SP-' . str_pad((string) $count, 6, '0', STR_PAD_LEFT);
    }

    public function getInvoiceObligation(PurchaseInvoice $invoice): string
    {
        if ($invoice->total_supplier_obligation !== null) {
            return (string) $invoice->total_supplier_obligation;
        }

        $invoice->loadMissing('items');

        return $invoice->items->reduce(
            fn (string $carry, $item) => bcadd($carry, (string) ($item->gross_line_amount ?? '0'), self::SCALE),
            '0.000000'
        );
    }

    public function getInvoiceRemainingDue(PurchaseInvoice $invoice): string
    {
        $obligation = $this->getInvoiceObligation($invoice);
        $settled = SupplierPaymentAllocation::query()
            ->where('business_id', $invoice->business_id)
            ->where('target_type', 'purchase_invoice')
            ->where('target_id', $invoice->id)
            ->where('status', 'active')
            ->sum('allocated_amount');

        $remaining = bcsub($obligation, number_format((float) $settled, self::SCALE, '.', ''), self::SCALE);

        return bccomp($remaining, '0', self::SCALE) > 0 ? $remaining : '0.000000';
    }

    public function getAvailableAdvance(int $businessId, int $supplierId): string
    {
        $totalUnapplied = SupplierPayment::query()
            ->where('business_id', $businessId)
            ->where('supplier_id', $supplierId)
            ->where('status', 'posted')
            ->sum('unapplied_advance_amount');

        $appliedFromAdvance = SupplierPaymentAllocation::query()
            ->where('business_id', $businessId)
            ->where('supplier_id', $supplierId)
            ->where('source_type', 'supplier_advance')
            ->where('status', 'active')
            ->sum('allocated_amount');

        $available = bcsub(
            number_format((float) $totalUnapplied, self::SCALE, '.', ''),
            number_format((float) $appliedFromAdvance, self::SCALE, '.', ''),
            self::SCALE
        );

        return bccomp($available, '0', self::SCALE) > 0 ? $available : '0.000000';
    }

    /**
     * Atomically post a supplier payment voucher.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function postPayment(SupplierPayment $payment, int $actorId, array $payload = []): array
    {
        $idempotencyKey = (string) ($payload['idempotency_key'] ?? $payment->idempotency_key ?? Str::uuid()->toString());

        return DB::transaction(function () use ($payment, $actorId, $idempotencyKey) {
            $locked = SupplierPayment::query()
                ->where('business_id', $payment->business_id)
                ->lockForUpdate()
                ->findOrFail($payment->id);

            if ($locked->status === 'posted' && $locked->idempotency_key === $idempotencyKey) {
                return [
                    'idempotent_replay' => true,
                    'supplier_payment_id' => $locked->id,
                    'payment_number' => $locked->payment_number,
                    'status' => $locked->status,
                    'total_payment_amount' => $locked->total_payment_amount,
                    'allocated_amount' => $locked->allocated_amount,
                    'unapplied_advance_amount' => $locked->unapplied_advance_amount,
                ];
            }

            if ($locked->status !== 'draft') {
                throw new InvalidInventoryOperationException("Only draft payments can be posted (current: {$locked->status}).");
            }

            $locked->load(['tenders', 'allocations']);

            if ($locked->tenders->isEmpty()) {
                throw new InvalidInventoryOperationException('At least one payment tender is required.');
            }

            $tenderSum = $locked->tenders->reduce(
                fn (string $c, $t) => bcadd($c, (string) $t->amount, self::SCALE),
                '0.000000'
            );

            if (bccomp($tenderSum, (string) $locked->total_payment_amount, 2) !== 0) {
                throw new InvalidInventoryOperationException('Tender total does not match total payment amount.');
            }

            foreach ($locked->tenders as $tender) {
                $account = FinancialAccount::query()
                    ->where('business_id', $locked->business_id)
                    ->lockForUpdate()
                    ->findOrFail($tender->financial_account_id);

                if (! $account->is_initialized) {
                    throw new InvalidInventoryOperationException("Financial account '{$account->name}' is not initialized.");
                }

                $newBalance = bcsub((string) $account->current_balance, (string) $tender->amount, self::SCALE);
                if (! $account->allow_overdraft && bccomp($newBalance, '0.000000', self::SCALE) < 0) {
                    throw new InvalidInventoryOperationException("Insufficient funds in account '{$account->name}'.");
                }

                $account->forceFill(['current_balance' => $newBalance])->save();

                FinancialAccountTransaction::create([
                    'business_id' => $locked->business_id,
                    'financial_account_id' => $account->id,
                    'transaction_type' => 'supplier_payment',
                    'signed_amount' => '-' . ltrim((string) $tender->amount, '-'),
                    'balance_after' => $newBalance,
                    'source_type' => 'supplier_payment',
                    'source_id' => $locked->id,
                    'effective_date' => $locked->payment_date,
                    'notes' => "Supplier Payment {$locked->payment_number}",
                    'created_by' => $actorId,
                ]);
            }

            $allocatedSum = '0.000000';
            foreach ($locked->allocations as $alloc) {
                if ($alloc->target_type === 'purchase_invoice') {
                    $invoice = PurchaseInvoice::query()
                        ->where('business_id', $locked->business_id)
                        ->where('supplier_id', $locked->supplier_id)
                        ->lockForUpdate()
                        ->findOrFail($alloc->target_id);

                    if ($invoice->document_status !== 'posted') {
                        throw new InvalidInventoryOperationException("Cannot allocate payment to non-posted invoice {$invoice->invoice_number}.");
                    }

                    $remainingDue = $this->getInvoiceRemainingDue($invoice);
                    if (bccomp((string) $alloc->allocated_amount, $remainingDue, 2) > 0) {
                        throw new InvalidInventoryOperationException("Allocation exceeds remaining due on invoice {$invoice->invoice_number}.");
                    }
                }
                $allocatedSum = bcadd($allocatedSum, (string) $alloc->allocated_amount, self::SCALE);
                if ($alloc->status !== 'active') {
                    $alloc->forceFill(['status' => 'active'])->save();
                }
            }

            if (bccomp($allocatedSum, (string) $locked->total_payment_amount, 2) > 0) {
                throw new InvalidInventoryOperationException('Total allocated amount exceeds payment amount.');
            }

            $unappliedAdvance = bcsub((string) $locked->total_payment_amount, $allocatedSum, self::SCALE);

            $locked->forceFill([
                'status' => 'posted',
                'allocated_amount' => $allocatedSum,
                'unapplied_advance_amount' => $unappliedAdvance,
                'idempotency_key' => $idempotencyKey,
                'posted_by' => $actorId,
                'posted_at' => now(),
                'version' => $locked->version + 1,
            ])->save();

            return [
                'idempotent_replay' => false,
                'supplier_payment_id' => $locked->id,
                'payment_number' => $locked->payment_number,
                'status' => 'posted',
                'total_payment_amount' => $locked->total_payment_amount,
                'allocated_amount' => $allocatedSum,
                'unapplied_advance_amount' => $unappliedAdvance,
            ];
        });
    }

    /**
     * Apply existing unapplied supplier advance to a posted purchase invoice without creating a new cash disbursement.
     */
    public function applyAdvance(int $businessId, int $supplierId, int $targetInvoiceId, string $amount, int $actorId): SupplierPaymentAllocation
    {
        if (bccomp($amount, '0', self::SCALE) <= 0) {
            throw new InvalidInventoryOperationException('Advance application amount must be greater than zero.');
        }

        return DB::transaction(function () use ($businessId, $supplierId, $targetInvoiceId, $amount, $actorId) {
            $invoice = PurchaseInvoice::query()
                ->where('business_id', $businessId)
                ->where('supplier_id', $supplierId)
                ->lockForUpdate()
                ->findOrFail($targetInvoiceId);

            if ($invoice->document_status !== 'posted') {
                throw new InvalidInventoryOperationException('Advance can only be applied to posted purchase invoices.');
            }

            $availableAdvance = $this->getAvailableAdvance($businessId, $supplierId);
            if (bccomp($amount, $availableAdvance, 2) > 0) {
                throw new InvalidInventoryOperationException('Requested advance exceeds available unapplied advance.');
            }

            $remainingDue = $this->getInvoiceRemainingDue($invoice);
            if (bccomp($amount, $remainingDue, 2) > 0) {
                throw new InvalidInventoryOperationException('Requested advance exceeds invoice remaining due.');
            }

            return SupplierPaymentAllocation::create([
                'business_id' => $businessId,
                'supplier_id' => $supplierId,
                'supplier_payment_id' => null,
                'source_type' => 'supplier_advance',
                'source_id' => $supplierId,
                'target_type' => 'purchase_invoice',
                'target_id' => $invoice->id,
                'allocated_amount' => number_format((float) $amount, self::SCALE, '.', ''),
                'effective_date' => now()->toDateString(),
                'status' => 'active',
                'created_by' => $actorId,
            ]);
        });
    }

    /**
     * Reverse a posted supplier payment atomically.
     */
    public function reversePayment(SupplierPayment $payment, int $actorId, string $reason): SupplierPayment
    {
        return DB::transaction(function () use ($payment, $actorId, $reason) {
            $locked = SupplierPayment::query()
                ->where('business_id', $payment->business_id)
                ->lockForUpdate()
                ->findOrFail($payment->id);

            if ($locked->status !== 'posted') {
                throw new InvalidInventoryOperationException('Only posted supplier payments can be reversed.');
            }

            $locked->load(['tenders', 'allocations']);

            foreach ($locked->tenders as $tender) {
                $account = FinancialAccount::query()
                    ->where('business_id', $locked->business_id)
                    ->lockForUpdate()
                    ->findOrFail($tender->financial_account_id);

                $newBalance = bcadd((string) $account->current_balance, (string) $tender->amount, self::SCALE);
                $account->forceFill(['current_balance' => $newBalance])->save();

                FinancialAccountTransaction::create([
                    'business_id' => $locked->business_id,
                    'financial_account_id' => $account->id,
                    'transaction_type' => 'supplier_payment_reversal',
                    'signed_amount' => (string) $tender->amount,
                    'balance_after' => $newBalance,
                    'source_type' => 'supplier_payment',
                    'source_id' => $locked->id,
                    'effective_date' => now()->toDateString(),
                    'notes' => "Reversal of {$locked->payment_number}: {$reason}",
                    'created_by' => $actorId,
                ]);
            }

            foreach ($locked->allocations as $alloc) {
                $alloc->forceFill(['status' => 'reversed'])->save();
            }

            $locked->forceFill([
                'status' => 'reversed',
                'reversed_by' => $actorId,
                'reversed_at' => now(),
                'reversal_reason' => $reason,
            ])->save();

            return $locked->fresh();
        });
    }
}
