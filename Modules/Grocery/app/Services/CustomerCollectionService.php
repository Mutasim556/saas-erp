<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\CustomerCollectionAllocation;
use Modules\Grocery\Models\CustomerCollectionTender;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;

class CustomerCollectionService
{
    public const SCALE = 6;

    public function previewNextReference(int $businessId): string
    {
        $last = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('reference_number');

        return $this->formatNextReference($last);
    }

    private function generateReferenceLocked(int $businessId): string
    {
        $last = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->lockForUpdate()
            ->value('reference_number');

        return $this->formatNextReference($last);
    }

    private function formatNextReference(?string $last): string
    {
        $next = 1;
        if (is_string($last) && preg_match('/CDC-(\d+)/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return 'CDC-'.str_pad((string) $next, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createDraft(int $businessId, int $actorId, array $data): CustomerCollection
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $customer = Customer::query()->where('business_id', $businessId)->findOrFail((int) $data['customer_id']);
            if ($customer->is_walk_in) {
                throw ValidationException::withMessages(['customer_id' => 'Walk-in customers cannot have due collection records.']);
            }

            $tenders = $data['tenders'] ?? [];
            $totalTender = '0.000000';
            foreach ($tenders as $t) {
                $totalTender = bcadd($totalTender, number_format((float) $t['amount'], self::SCALE, '.', ''), self::SCALE);
            }

            $appliedAdvance = number_format((float) ($data['applied_advance_amount'] ?? 0), self::SCALE, '.', '');
            $collectionType = $data['collection_type'] ?? 'due_collection';

            $collection = CustomerCollection::create([
                'business_id' => $businessId,
                'customer_id' => $customer->id,
                'shop_id' => ! empty($data['shop_id']) ? (int) $data['shop_id'] : null,
                'reference_number' => $this->generateReferenceLocked($businessId),
                'collection_type' => $collectionType,
                'collection_date' => $data['collection_date'],
                'total_tender_amount' => $totalTender,
                'applied_advance_amount' => $appliedAdvance,
                'allocated_due_amount' => '0.000000',
                'excess_to_advance_amount' => '0.000000',
                'status' => 'draft',
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
            ]);

            foreach ($tenders as $t) {
                CustomerCollectionTender::create([
                    'business_id' => $businessId,
                    'collection_id' => $collection->id,
                    'payment_method_id' => (int) $t['payment_method_id'],
                    'financial_account_id' => (int) $t['financial_account_id'],
                    'amount' => number_format((float) $t['amount'], self::SCALE, '.', ''),
                    'reference' => $t['reference'] ?? null,
                ]);
            }

            foreach ($data['allocations'] ?? [] as $alloc) {
                if ((float) ($alloc['allocated_amount'] ?? 0) > 0) {
                    CustomerCollectionAllocation::create([
                        'business_id' => $businessId,
                        'collection_id' => $collection->id,
                        'obligation_id' => (int) $alloc['obligation_id'],
                        'allocated_amount' => number_format((float) $alloc['allocated_amount'], self::SCALE, '.', ''),
                    ]);
                }
            }

            return $collection->load(['tenders', 'allocations']);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateDraft(CustomerCollection $collection, array $data): CustomerCollection
    {
        if ($collection->status !== 'draft') {
            throw ValidationException::withMessages(['status' => 'Only draft collections can be edited.']);
        }

        return DB::transaction(function () use ($collection, $data) {
            $tenders = $data['tenders'] ?? [];
            $totalTender = '0.000000';
            foreach ($tenders as $t) {
                $totalTender = bcadd($totalTender, number_format((float) $t['amount'], self::SCALE, '.', ''), self::SCALE);
            }

            $appliedAdvance = number_format((float) ($data['applied_advance_amount'] ?? 0), self::SCALE, '.', '');

            $collection->update([
                'shop_id' => ! empty($data['shop_id']) ? (int) $data['shop_id'] : null,
                'collection_type' => $data['collection_type'] ?? $collection->collection_type,
                'collection_date' => $data['collection_date'],
                'total_tender_amount' => $totalTender,
                'applied_advance_amount' => $appliedAdvance,
                'notes' => $data['notes'] ?? null,
                'version' => $collection->version + 1,
            ]);

            $collection->tenders()->delete();
            foreach ($tenders as $t) {
                CustomerCollectionTender::create([
                    'business_id' => $collection->business_id,
                    'collection_id' => $collection->id,
                    'payment_method_id' => (int) $t['payment_method_id'],
                    'financial_account_id' => (int) $t['financial_account_id'],
                    'amount' => number_format((float) $t['amount'], self::SCALE, '.', ''),
                    'reference' => $t['reference'] ?? null,
                ]);
            }

            $collection->allocations()->delete();
            foreach ($data['allocations'] ?? [] as $alloc) {
                if ((float) ($alloc['allocated_amount'] ?? 0) > 0) {
                    CustomerCollectionAllocation::create([
                        'business_id' => $collection->business_id,
                        'collection_id' => $collection->id,
                        'obligation_id' => (int) $alloc['obligation_id'],
                        'allocated_amount' => number_format((float) $alloc['allocated_amount'], self::SCALE, '.', ''),
                    ]);
                }
            }

            return $collection->fresh(['tenders', 'allocations']);
        });
    }

    public function cancelDraft(CustomerCollection $collection): CustomerCollection
    {
        if ($collection->status !== 'draft') {
            throw ValidationException::withMessages(['status' => 'Only draft collections can be cancelled.']);
        }

        $collection->update(['status' => 'cancelled']);

        return $collection->fresh();
    }

    public function postCollection(CustomerCollection $collection, int $actorId, ?string $idempotencyKey = null): CustomerCollection
    {
        $idempotencyKey ??= 'cdc-post-'.$collection->id;

        return DB::transaction(function () use ($collection, $actorId, $idempotencyKey) {
            $locked = CustomerCollection::query()
                ->where('business_id', $collection->business_id)
                ->whereKey($collection->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === 'posted' && $locked->idempotency_key === $idempotencyKey) {
                return $locked;
            }

            if ($locked->status !== 'draft') {
                throw ValidationException::withMessages(['status' => 'Only draft collections can be posted.']);
            }

            $locked->load(['tenders.paymentMethod', 'allocations']);

            $previousGrossReceivables = (string) (CustomerReceivableObligation::query()
                ->where('business_id', $locked->business_id)
                ->where('customer_id', $locked->customer_id)
                ->whereIn('status', ['open', 'partially_settled'])
                ->sum('remaining_amount') ?: '0.000000');

            $previousAvailableAdvances = (string) (CustomerAdvanceCredit::query()
                ->where('business_id', $locked->business_id)
                ->where('customer_id', $locked->customer_id)
                ->whereIn('status', ['available', 'partially_used'])
                ->sum('remaining_amount') ?: '0.000000');

            // 1. Post financial account inflows for actual tenders (cash/bank/bKash/Nagad/card)
            foreach ($locked->tenders as $tender) {
                $account = FinancialAccount::query()
                    ->where('business_id', $locked->business_id)
                    ->whereKey($tender->financial_account_id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $newBal = bcadd((string) $account->current_balance, (string) $tender->amount, self::SCALE);
                $account->update(['current_balance' => $newBal]);

                $transaction = FinancialAccountTransaction::create([
                    'business_id' => $locked->business_id,
                    'financial_account_id' => $account->id,
                    'transaction_type' => 'credit',
                    'signed_amount' => $tender->amount,
                    'balance_after' => $newBal,
                    'source_type' => CustomerCollection::class,
                    'source_id' => $locked->id,
                    'effective_date' => $locked->collection_date,
                    'notes' => "Customer collection {$locked->reference_number}",
                    'created_by' => $actorId,
                ]);
                if ($tender->paymentMethod?->method_type === 'cash') {
                    app(CashRegisterService::class)->attributePostedCash($transaction, $locked->shop_id, 'customer_collection');
                }
            }

            // 2. Consume existing customer advances if applied_advance_amount > 0 (no cash movement)
            $remainingAdvanceToApply = (string) $locked->applied_advance_amount;
            if (bccomp($remainingAdvanceToApply, '0', self::SCALE) > 0) {
                $advances = CustomerAdvanceCredit::query()
                    ->where('business_id', $locked->business_id)
                    ->where('customer_id', $locked->customer_id)
                    ->whereIn('status', ['available', 'partially_used'])
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                $totalAvail = '0.000000';
                foreach ($advances as $adv) {
                    $totalAvail = bcadd($totalAvail, (string) $adv->remaining_amount, self::SCALE);
                }

                if (bccomp($remainingAdvanceToApply, $totalAvail, self::SCALE) > 0) {
                    throw ValidationException::withMessages(['applied_advance_amount' => 'Applied advance exceeds available customer advance balance.']);
                }

                foreach ($advances as $adv) {
                    if (bccomp($remainingAdvanceToApply, '0', self::SCALE) <= 0) {
                        break;
                    }
                    $take = bccomp((string) $adv->remaining_amount, $remainingAdvanceToApply, self::SCALE) >= 0
                        ? $remainingAdvanceToApply
                        : (string) $adv->remaining_amount;
                    $newRem = bcsub((string) $adv->remaining_amount, $take, self::SCALE);
                    $adv->update([
                        'remaining_amount' => $newRem,
                        'status' => bccomp($newRem, '0', self::SCALE) === 0 ? 'exhausted' : 'partially_used',
                    ]);
                    $remainingAdvanceToApply = bcsub($remainingAdvanceToApply, $take, self::SCALE);
                }
            }

            // 3. Allocate total funds (tenders + applied advances) to obligations
            $totalAvailableForDues = bcadd((string) $locked->total_tender_amount, (string) $locked->applied_advance_amount, self::SCALE);
            $allocatedTotal = '0.000000';

            if ($locked->collection_type !== 'advance_receipt') {
                if ($locked->allocations->isNotEmpty()) {
                    foreach ($locked->allocations as $alloc) {
                        $ob = CustomerReceivableObligation::query()
                            ->where('business_id', $locked->business_id)
                            ->where('customer_id', $locked->customer_id)
                            ->whereKey($alloc->obligation_id)
                            ->lockForUpdate()
                            ->firstOrFail();

                        if (bccomp((string) $alloc->allocated_amount, (string) $ob->remaining_amount, self::SCALE) > 0) {
                            throw ValidationException::withMessages(['allocations' => "Allocation exceeds remaining due on {$ob->reference_number}."]);
                        }

                        $prevObRem = (string) $ob->remaining_amount;
                        $newRem = bcsub($prevObRem, (string) $alloc->allocated_amount, self::SCALE);
                        $ob->update([
                            'remaining_amount' => $newRem,
                            'status' => bccomp($newRem, '0', self::SCALE) === 0 ? 'settled' : 'partially_settled',
                        ]);
                        $alloc->update([
                            'previous_remaining_amount' => $prevObRem,
                            'after_remaining_amount' => $newRem,
                        ]);
                        $allocatedTotal = bcadd($allocatedTotal, (string) $alloc->allocated_amount, self::SCALE);
                    }
                } else {
                    // Oldest-first automatic allocation
                    $openObs = CustomerReceivableObligation::query()
                        ->where('business_id', $locked->business_id)
                        ->where('customer_id', $locked->customer_id)
                        ->whereIn('status', ['open', 'partially_settled'])
                        ->orderBy('due_date')
                        ->orderBy('id')
                        ->lockForUpdate()
                        ->get();

                    $toAllocate = $totalAvailableForDues;
                    foreach ($openObs as $ob) {
                        if (bccomp($toAllocate, '0', self::SCALE) <= 0) {
                            break;
                        }
                        $prevObRem = (string) $ob->remaining_amount;
                        $take = bccomp($prevObRem, $toAllocate, self::SCALE) >= 0
                            ? $toAllocate
                            : $prevObRem;
                        $newRem = bcsub($prevObRem, $take, self::SCALE);
                        $ob->update([
                            'remaining_amount' => $newRem,
                            'status' => bccomp($newRem, '0', self::SCALE) === 0 ? 'settled' : 'partially_settled',
                        ]);
                        CustomerCollectionAllocation::create([
                            'business_id' => $locked->business_id,
                            'collection_id' => $locked->id,
                            'obligation_id' => $ob->id,
                            'allocated_amount' => $take,
                            'previous_remaining_amount' => $prevObRem,
                            'after_remaining_amount' => $newRem,
                        ]);
                        $allocatedTotal = bcadd($allocatedTotal, $take, self::SCALE);
                        $toAllocate = bcsub($toAllocate, $take, self::SCALE);
                    }
                }
            }

            // 4. Excess tender becomes new CustomerAdvanceCredit
            $excessToAdvance = bcsub((string) $locked->total_tender_amount, bcsub($allocatedTotal, (string) $locked->applied_advance_amount, self::SCALE), self::SCALE);
            if (bccomp($excessToAdvance, '0', self::SCALE) > 0) {
                CustomerAdvanceCredit::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $locked->customer_id,
                    'source_type' => CustomerCollection::class,
                    'source_id' => $locked->id,
                    'effective_date' => $locked->collection_date,
                    'reference_number' => $locked->reference_number,
                    'original_amount' => $excessToAdvance,
                    'remaining_amount' => $excessToAdvance,
                    'status' => 'available',
                ]);
            } else {
                $excessToAdvance = '0.000000';
            }

            // 5. Post immutable CustomerAccountEntry for actual cash/tender received
            $entryId = null;
            if (bccomp((string) $locked->total_tender_amount, '0', self::SCALE) > 0) {
                $signedDelta = bcsub('0.000000', (string) $locked->total_tender_amount, self::SCALE);
                $entry = CustomerAccountEntry::create([
                    'business_id' => $locked->business_id,
                    'customer_id' => $locked->customer_id,
                    'entry_type' => $locked->collection_type === 'advance_receipt' ? 'advance_receipt' : 'due_collection',
                    'reference_type' => CustomerCollection::class,
                    'reference_id' => $locked->id,
                    'reference_number' => $locked->reference_number,
                    'debit_amount' => '0.000000',
                    'credit_amount' => $locked->total_tender_amount,
                    'signed_delta' => $signedDelta,
                    'effective_date' => $locked->collection_date,
                    'actor_id' => $actorId,
                    'notes' => $locked->notes ?? "Collection {$locked->reference_number}",
                    'idempotency_key' => 'entry-'.$idempotencyKey,
                    'created_at' => now(),
                ]);
                $entryId = $entry->id;
            }

            // 6. Recompute CustomerAccountProjection from authoritative subledgers
            $grossReceivables = (string) (CustomerReceivableObligation::query()
                ->where('business_id', $locked->business_id)
                ->where('customer_id', $locked->customer_id)
                ->whereIn('status', ['open', 'partially_settled'])
                ->sum('remaining_amount') ?: '0.000000');

            $availableAdvances = (string) (CustomerAdvanceCredit::query()
                ->where('business_id', $locked->business_id)
                ->where('customer_id', $locked->customer_id)
                ->whereIn('status', ['available', 'partially_used'])
                ->sum('remaining_amount') ?: '0.000000');

            $netPosition = bcsub($grossReceivables, $availableAdvances, self::SCALE);

            CustomerAccountProjection::updateOrCreate(
                ['business_id' => $locked->business_id, 'customer_id' => $locked->customer_id],
                [
                    'is_initialized' => true,
                    'gross_receivables' => $grossReceivables,
                    'available_advances' => $availableAdvances,
                    'net_position' => $netPosition,
                    'last_entry_id' => $entryId,
                ],
            );

            $locked->update([
                'allocated_due_amount' => $allocatedTotal,
                'excess_to_advance_amount' => $excessToAdvance,
                'previous_gross_receivables' => $previousGrossReceivables,
                'remaining_gross_receivables' => $grossReceivables,
                'previous_available_advances' => $previousAvailableAdvances,
                'remaining_available_advances' => $availableAdvances,
                'status' => 'posted',
                'idempotency_key' => $idempotencyKey,
                'posted_by' => $actorId,
                'posted_at' => now(),
            ]);

            return $locked->fresh(['tenders', 'allocations']);
        });
    }
}
