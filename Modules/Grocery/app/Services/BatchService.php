<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\ProductVariant;

class BatchService
{
    public function generateBatchCode(int $businessId): string
    {
        $last = Batch::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('batch_code');

        $nextNumber = 1;
        if (is_string($last) && preg_match('/BAT-(\d+)/', $last, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return 'BAT-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function registerBatch(int $businessId, int $actorId, array $data): Batch
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $variant = ProductVariant::query()
                ->where('business_id', $businessId)
                ->findOrFail((int) $data['variant_id']);

            $mfgDate = $data['manufacturing_date'] ?? null;
            $expDate = $data['expiry_date'] ?? null;

            if ($mfgDate && $expDate && strtotime((string) $mfgDate) > strtotime((string) $expDate)) {
                throw new InvalidInventoryOperationException('Manufacturing date cannot be after expiry date.');
            }

            if ($variant->track_expiry && empty($expDate)) {
                throw new InvalidInventoryOperationException('Expiry date is required for expiry-tracked variants.');
            }

            return Batch::create([
                'business_id' => $businessId,
                'variant_id' => $variant->id,
                'batch_code' => $this->generateBatchCode($businessId),
                'manufacturer_batch_number' => $data['manufacturer_batch_number'] ?? null,
                'manufacturing_date' => $mfgDate,
                'expiry_date' => $expDate,
                'status' => BatchStatus::Active,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateMetadata(Batch $batch, int $actorId, array $data): Batch
    {
        $mfgDate = $data['manufacturing_date'] ?? null;
        $expDate = $data['expiry_date'] ?? null;

        if ($mfgDate && $expDate && strtotime((string) $mfgDate) > strtotime((string) $expDate)) {
            throw new InvalidInventoryOperationException('Manufacturing date cannot be after expiry date.');
        }

        $batch->update([
            'manufacturer_batch_number' => $data['manufacturer_batch_number'] ?? $batch->manufacturer_batch_number,
            'manufacturing_date' => $mfgDate,
            'expiry_date' => $expDate,
            'notes' => $data['notes'] ?? $batch->notes,
            'updated_by' => $actorId,
        ]);

        return $batch;
    }

    public function block(Batch $batch, int $actorId, string $reason): Batch
    {
        if (trim($reason) === '') {
            throw new InvalidInventoryOperationException('A reason is required to block a batch.');
        }

        $batch->update([
            'status' => BatchStatus::Blocked,
            'block_reason' => $reason,
            'blocked_by' => $actorId,
            'blocked_at' => now(),
            'updated_by' => $actorId,
        ]);

        return $batch;
    }

    public function unblock(Batch $batch, int $actorId): Batch
    {
        if ($batch->expiry_date && $batch->expiry_date->isPast()) {
            throw new InvalidInventoryOperationException('Cannot unblock an expired batch.');
        }

        $batch->update([
            'status' => BatchStatus::Active,
            'block_reason' => null,
            'blocked_by' => null,
            'blocked_at' => null,
            'updated_by' => $actorId,
        ]);

        return $batch;
    }

    public function archive(Batch $batch, int $actorId): Batch
    {
        $batch->update([
            'status' => BatchStatus::Archived,
            'updated_by' => $actorId,
        ]);

        return $batch;
    }
}
