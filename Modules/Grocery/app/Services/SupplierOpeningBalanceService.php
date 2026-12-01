<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierAccountBalance;
use Modules\Grocery\Models\SupplierAccountTransaction;
use Modules\Grocery\Models\SupplierOpeningBalance;
use Modules\Grocery\Models\SupplierOpeningBalanceItem;

class SupplierOpeningBalanceService
{
    public const SCALE = 6;

    public function generateReferenceNumber(int $businessId): string
    {
        $last = SupplierOpeningBalance::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('reference_number');

        $nextNumber = 1;
        if (is_string($last) && preg_match('/SOB-(\d+)/', $last, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return 'SOB-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createDraft(int $businessId, int $actorId, array $data): SupplierOpeningBalance
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $supplier = Supplier::query()
                ->where('business_id', $businessId)
                ->findOrFail((int) $data['supplier_id']);

            $entryMode = $data['entry_mode'] ?? 'summary';
            $payableTotal = '0.000000';
            $advanceTotal = '0.000000';

            if ($entryMode === 'detailed' && ! empty($data['items'])) {
                foreach ($data['items'] as $item) {
                    $amt = number_format((float) $item['remaining_amount'], self::SCALE, '.', '');
                    if ($item['item_type'] === 'payable') {
                        $payableTotal = bcadd($payableTotal, $amt, self::SCALE);
                    } else {
                        $advanceTotal = bcadd($advanceTotal, $amt, self::SCALE);
                    }
                }
            } else {
                $payableTotal = number_format((float) ($data['payable_total'] ?? 0), self::SCALE, '.', '');
                $advanceTotal = number_format((float) ($data['advance_total'] ?? 0), self::SCALE, '.', '');
            }

            $net = bcsub($payableTotal, $advanceTotal, self::SCALE);

            $doc = SupplierOpeningBalance::create([
                'business_id' => $businessId,
                'supplier_id' => $supplier->id,
                'reference_number' => $this->generateReferenceNumber($businessId),
                'opening_date' => $data['opening_date'],
                'entry_mode' => $entryMode,
                'payable_total' => $payableTotal,
                'advance_total' => $advanceTotal,
                'net_opening_balance' => $net,
                'currency' => 'BDT',
                'status' => 'draft',
                'previous_account_reference' => $data['previous_account_reference'] ?? null,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
                'version' => 1,
            ]);

            if ($entryMode === 'detailed' && ! empty($data['items'])) {
                foreach ($data['items'] as $item) {
                    SupplierOpeningBalanceItem::create([
                        'business_id' => $businessId,
                        'opening_balance_id' => $doc->id,
                        'item_type' => $item['item_type'],
                        'reference_no' => $item['reference_no'] ?? null,
                        'original_date' => $item['original_date'] ?? null,
                        'due_date' => $item['due_date'] ?? null,
                        'original_amount' => isset($item['original_amount']) ? number_format((float) $item['original_amount'], self::SCALE, '.', '') : null,
                        'settled_amount' => isset($item['settled_amount']) ? number_format((float) $item['settled_amount'], self::SCALE, '.', '') : null,
                        'remaining_amount' => number_format((float) $item['remaining_amount'], self::SCALE, '.', ''),
                        'notes' => $item['notes'] ?? null,
                    ]);
                }
            }

            return $doc->load(['supplier', 'items']);
        });
    }

    public function post(SupplierOpeningBalance $doc, int $actorId, ?string $idempotencyKey = null): SupplierOpeningBalance
    {
        $key = $idempotencyKey ?: "sob-post-{$doc->id}-v{$doc->version}";

        return DB::transaction(function () use ($doc, $actorId, $key) {
            $locked = SupplierOpeningBalance::query()
                ->where('business_id', $doc->business_id)
                ->lockForUpdate()
                ->findOrFail($doc->id);

            if ($locked->status === 'posted') {
                if ($locked->idempotency_key === $key) {
                    return $locked->load(['supplier', 'items']);
                }
                throw new InvalidInventoryOperationException('This supplier opening balance has already been posted.');
            }

            if ($locked->status !== 'draft') {
                throw new InvalidInventoryOperationException('Only draft opening balances can be posted.');
            }

            $duplicatePosted = SupplierOpeningBalance::query()
                ->where('business_id', $locked->business_id)
                ->where('supplier_id', $locked->supplier_id)
                ->where('status', 'posted')
                ->where('id', '!=', $locked->id)
                ->exists();

            if ($duplicatePosted) {
                throw new InvalidInventoryOperationException('An active posted opening balance already exists for this supplier.');
            }

            $accountBalance = SupplierAccountBalance::query()
                ->where('business_id', $locked->business_id)
                ->where('supplier_id', $locked->supplier_id)
                ->lockForUpdate()
                ->first();

            if (! $accountBalance) {
                $accountBalance = SupplierAccountBalance::create([
                    'business_id' => $locked->business_id,
                    'supplier_id' => $locked->supplier_id,
                    'currency' => 'BDT',
                    'net_balance' => '0.000000',
                    'version' => 1,
                ]);
            }

            $groupId = (string) Str::uuid();
            $lastTxId = $accountBalance->last_transaction_id;
            $newNet = (string) $accountBalance->net_balance;

            if (bccomp((string) $locked->payable_total, '0', self::SCALE) > 0) {
                $tx = SupplierAccountTransaction::create([
                    'business_id' => $locked->business_id,
                    'supplier_id' => $locked->supplier_id,
                    'transaction_type' => 'opening_payable',
                    'signed_amount' => (string) $locked->payable_total,
                    'currency' => 'BDT',
                    'source_type' => 'supplier_opening_balance',
                    'source_id' => $locked->id,
                    'transaction_group_id' => $groupId,
                    'effective_date' => $locked->opening_date,
                    'posted_at' => now(),
                    'idempotency_key' => "{$key}:payable",
                    'created_by' => $actorId,
                    'notes' => "Opening payable {$locked->reference_number}",
                ]);
                $lastTxId = $tx->id;
                $newNet = bcadd($newNet, (string) $locked->payable_total, self::SCALE);
            }

            if (bccomp((string) $locked->advance_total, '0', self::SCALE) > 0) {
                $signedAdv = bcsub('0', (string) $locked->advance_total, self::SCALE);
                $tx = SupplierAccountTransaction::create([
                    'business_id' => $locked->business_id,
                    'supplier_id' => $locked->supplier_id,
                    'transaction_type' => 'opening_advance',
                    'signed_amount' => $signedAdv,
                    'currency' => 'BDT',
                    'source_type' => 'supplier_opening_balance',
                    'source_id' => $locked->id,
                    'transaction_group_id' => $groupId,
                    'effective_date' => $locked->opening_date,
                    'posted_at' => now(),
                    'idempotency_key' => "{$key}:advance",
                    'created_by' => $actorId,
                    'notes' => "Opening advance {$locked->reference_number}",
                ]);
                $lastTxId = $tx->id;
                $newNet = bcadd($newNet, $signedAdv, self::SCALE);
            }

            $accountBalance->update([
                'net_balance' => $newNet,
                'last_transaction_id' => $lastTxId,
                'version' => $accountBalance->version + 1,
            ]);

            $locked->update([
                'status' => 'posted',
                'idempotency_key' => $key,
                'posted_by' => $actorId,
                'posted_at' => now(),
                'version' => $locked->version + 1,
            ]);

            return $locked->load(['supplier', 'items']);
        });
    }

    public function reverse(SupplierOpeningBalance $doc, int $actorId, string $reason): SupplierOpeningBalance
    {
        if (trim($reason) === '') {
            throw new InvalidInventoryOperationException('A reversal reason is required.');
        }

        return DB::transaction(function () use ($doc, $actorId, $reason) {
            $locked = SupplierOpeningBalance::query()
                ->where('business_id', $doc->business_id)
                ->lockForUpdate()
                ->findOrFail($doc->id);

            if ($locked->status !== 'posted') {
                throw new InvalidInventoryOperationException('Only posted opening balances can be reversed.');
            }

            $accountBalance = SupplierAccountBalance::query()
                ->where('business_id', $locked->business_id)
                ->where('supplier_id', $locked->supplier_id)
                ->lockForUpdate()
                ->firstOrFail();

            $originalTxs = SupplierAccountTransaction::query()
                ->where('business_id', $locked->business_id)
                ->where('source_type', 'supplier_opening_balance')
                ->where('source_id', $locked->id)
                ->get();

            $groupId = (string) Str::uuid();
            $newNet = (string) $accountBalance->net_balance;
            $lastTxId = $accountBalance->last_transaction_id;

            foreach ($originalTxs as $orig) {
                $revAmount = bcsub('0', (string) $orig->signed_amount, self::SCALE);
                $tx = SupplierAccountTransaction::create([
                    'business_id' => $locked->business_id,
                    'supplier_id' => $locked->supplier_id,
                    'transaction_type' => 'opening_reversal',
                    'signed_amount' => $revAmount,
                    'currency' => 'BDT',
                    'source_type' => 'supplier_opening_balance_reversal',
                    'source_id' => $locked->id,
                    'transaction_group_id' => $groupId,
                    'reversal_of_id' => $orig->id,
                    'effective_date' => now()->toDateString(),
                    'posted_at' => now(),
                    'idempotency_key' => "sob-rev-{$locked->id}-tx-{$orig->id}-v{$locked->version}",
                    'created_by' => $actorId,
                    'notes' => "Reversal of {$locked->reference_number}: {$reason}",
                ]);
                $lastTxId = $tx->id;
                $newNet = bcadd($newNet, $revAmount, self::SCALE);
            }

            $accountBalance->update([
                'net_balance' => $newNet,
                'last_transaction_id' => $lastTxId,
                'version' => $accountBalance->version + 1,
            ]);

            $locked->update([
                'status' => 'reversed',
                'reversal_reason' => $reason,
                'reversed_by' => $actorId,
                'reversed_at' => now(),
                'version' => $locked->version + 1,
            ]);

            return $locked->load(['supplier', 'items']);
        });
    }
}
