<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\ExpiryWriteOff;
use Modules\Grocery\Models\ExpiryWriteOffAuditLog;
use Modules\Grocery\Models\ExpiryWriteOffLine;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;

class ExpiryWriteOffService
{
    public const SCALE = 6;

    /**
     * Move expired quantity from saleable StockBalance into RestrictedStockBalance ('expired')
     * while preserving total business-owned physical inventory.
     */
    public function restrictExpired(int $businessId, int $warehouseId, int $variantId, float $quantity, ?float $unitCost = null): void
    {
        DB::transaction(function () use ($businessId, $warehouseId, $variantId, $quantity, $unitCost) {
            $qty = number_format($quantity, self::SCALE, '.', '');
            $bal = StockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouseId)
                ->where('variant_id', $variantId)
                ->lockForUpdate()
                ->firstOrFail();

            if (bccomp((string) $bal->quantity_on_hand, $qty, self::SCALE) < 0) {
                throw ValidationException::withMessages(['quantity' => 'Insufficient saleable stock to restrict as expired.']);
            }

            $bal->update([
                'quantity_on_hand' => bcsub((string) $bal->quantity_on_hand, $qty, self::SCALE),
            ]);

            $restricted = RestrictedStockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouseId)
                ->where('variant_id', $variantId)
                ->where('condition_type', 'expired')
                ->lockForUpdate()
                ->first();

            $costAdd = $unitCost !== null ? bcmul($qty, number_format($unitCost, self::SCALE, '.', ''), 4) : '0.0000';

            if ($restricted) {
                $restricted->update([
                    'quantity' => bcadd((string) $restricted->quantity, $qty, self::SCALE),
                    'impaired_cost_total' => bcadd((string) $restricted->impaired_cost_total, $costAdd, 4),
                ]);
            } else {
                RestrictedStockBalance::query()->create([
                    'business_id' => $businessId,
                    'warehouse_id' => $warehouseId,
                    'variant_id' => $variantId,
                    'condition_type' => 'expired',
                    'quantity' => $qty,
                    'impaired_cost_total' => $costAdd,
                ]);
            }
        });
    }

    /**
     * Create a non-posting draft expiry write-off request (EWO-000001).
     *
     * @param  array<string, mixed>  $data
     */
    public function createDraft(int $businessId, int $userId, array $data): ExpiryWriteOff
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            if (! empty($data['idempotency_key'])) {
                $existing = ExpiryWriteOff::query()
                    ->where('business_id', $businessId)
                    ->where('idempotency_key', $data['idempotency_key'])
                    ->first();
                if ($existing) {
                    return $existing->load('lines');
                }
            }

            $seq = (int) ExpiryWriteOff::query()->where('business_id', $businessId)->lockForUpdate()->count() + 1;
            $number = 'EWO-' . str_pad((string) $seq, 6, '0', STR_PAD_LEFT);

            $ewo = ExpiryWriteOff::query()->create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'warehouse_id' => (int) $data['warehouse_id'],
                'write_off_number' => $number,
                'request_date' => $data['request_date'] ?? now('Asia/Dhaka'),
                'document_status' => 'draft',
                'approval_status' => 'draft',
                'disposal_status' => 'pending_disposal',
                'disposal_method' => $data['disposal_method'] ?? null,
                'disposal_location' => $data['disposal_location'] ?? null,
                'disposal_date' => $data['disposal_date'] ?? null,
                'notes' => $data['notes'] ?? null,
                'requested_by' => $userId,
                'version' => 1,
                'idempotency_key' => $data['idempotency_key'] ?? null,
            ]);

            $totalProv = '0.0000';
            $hasUnknown = false;

            foreach ($data['lines'] as $lineData) {
                $variant = ProductVariant::query()->where('business_id', $businessId)->findOrFail((int) $lineData['variant_id']);
                $entered = number_format((float) $lineData['entered_quantity'], self::SCALE, '.', '');
                $factor = number_format((float) ($lineData['conversion_factor'] ?? 1), self::SCALE, '.', '');
                $baseQty = bcmul($entered, $factor, self::SCALE);

                $unitCost = $lineData['unit_cost'] ?? null;
                if ($unitCost === null || (float) $unitCost <= 0) {
                    $hasUnknown = true;
                    $provValue = '0.0000';
                } else {
                    $unitCost = number_format((float) $unitCost, self::SCALE, '.', '');
                    $provValue = bcmul($baseQty, $unitCost, 4);
                }

                $totalProv = bcadd($totalProv, $provValue, 4);

                ExpiryWriteOffLine::query()->create([
                    'business_id' => $businessId,
                    'expiry_write_off_id' => $ewo->id,
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'batch_id' => $lineData['batch_id'] ?? null,
                    'unit_id' => $lineData['unit_id'] ?? $variant->base_unit_id,
                    'entered_quantity' => $entered,
                    'conversion_factor' => $factor,
                    'base_quantity' => $baseQty,
                    'unit_cost' => $unitCost,
                    'provisional_value' => $provValue,
                    'reason' => $lineData['reason'] ?? 'expired_in_storage',
                    'notes' => $lineData['notes'] ?? null,
                ]);
            }

            $ewo->update([
                'total_provisional_value' => $totalProv,
                'has_unknown_cost' => $hasUnknown,
            ]);

            $this->log($ewo, $userId, 'created_draft');

            return $ewo->fresh('lines');
        });
    }

    public function approve(ExpiryWriteOff $ewo, int $userId): ExpiryWriteOff
    {
        return DB::transaction(function () use ($ewo, $userId) {
            $locked = ExpiryWriteOff::query()->where('id', $ewo->id)->lockForUpdate()->firstOrFail();
            $locked->update([
                'document_status' => 'approved',
                'approval_status' => 'approved',
                'approved_by' => $userId,
                'approved_at' => now('Asia/Dhaka'),
            ]);
            $this->log($locked, $userId, 'approved');

            return $locked->fresh('lines');
        });
    }

    public function reject(ExpiryWriteOff $ewo, int $userId, ?string $notes = null): ExpiryWriteOff
    {
        return DB::transaction(function () use ($ewo, $userId, $notes) {
            $locked = ExpiryWriteOff::query()->where('id', $ewo->id)->lockForUpdate()->firstOrFail();
            $locked->update([
                'document_status' => 'rejected',
                'approval_status' => 'rejected',
            ]);
            $this->log($locked, $userId, 'rejected', $notes);

            return $locked->fresh('lines');
        });
    }

    /**
     * Return expired restricted stock to supplier.
     */
    public function returnToSupplier(ExpiryWriteOff $ewo, int $lineId, float $quantity, int $userId, ?int $purchaseReturnId = null): ExpiryWriteOff
    {
        return DB::transaction(function () use ($ewo, $lineId, $quantity, $userId, $purchaseReturnId) {
            $locked = ExpiryWriteOff::query()->where('id', $ewo->id)->lockForUpdate()->firstOrFail();
            $line = $locked->lines()->lockForUpdate()->findOrFail($lineId);

            $qty = number_format($quantity, self::SCALE, '.', '');
            if (bccomp($qty, $line->unresolved_quantity, self::SCALE) > 0) {
                throw ValidationException::withMessages(['quantity' => 'Supplier return quantity exceeds unresolved expired quantity.']);
            }

            $this->deductRestrictedExpired($locked->business_id, $locked->warehouse_id, $line->variant_id, $qty);

            $line->update([
                'supplier_returned_quantity' => bcadd((string) $line->supplier_returned_quantity, $qty, self::SCALE),
                'purchase_return_id' => $purchaseReturnId ?? $line->purchase_return_id,
            ]);

            $this->refreshStatus($locked);
            $this->log($locked, $userId, 'returned_to_supplier', "Returned {$qty} expired base units to supplier");

            return $locked->fresh('lines');
        });
    }

    /**
     * Atomically post partial or full approved expiry write-off.
     */
    public function postWriteOff(ExpiryWriteOff $ewo, int $lineId, float $quantity, int $userId): ExpiryWriteOff
    {
        return DB::transaction(function () use ($ewo, $lineId, $quantity, $userId) {
            $locked = ExpiryWriteOff::query()->where('id', $ewo->id)->lockForUpdate()->firstOrFail();
            if (! in_array($locked->approval_status, ['approved'], true)) {
                throw ValidationException::withMessages(['approval_status' => 'Expiry write-off must be approved before posting.']);
            }

            $line = $locked->lines()->lockForUpdate()->findOrFail($lineId);
            $qty = number_format($quantity, self::SCALE, '.', '');
            if (bccomp($qty, $line->unresolved_quantity, self::SCALE) > 0) {
                throw ValidationException::withMessages(['quantity' => 'Write-off quantity exceeds unresolved expired quantity.']);
            }

            $this->deductRestrictedExpired($locked->business_id, $locked->warehouse_id, $line->variant_id, $qty);

            $loss = $line->unit_cost !== null ? bcmul($qty, (string) $line->unit_cost, 4) : '0.0000';

            $line->update([
                'written_off_quantity' => bcadd((string) $line->written_off_quantity, $qty, self::SCALE),
                'posted_loss' => bcadd((string) $line->posted_loss, $loss, 4),
            ]);

            $locked->update([
                'total_posted_loss' => bcadd((string) $locked->total_posted_loss, $loss, 4),
                'posted_by' => $userId,
                'posted_at' => now('Asia/Dhaka'),
            ]);

            $this->refreshStatus($locked);
            $this->log($locked, $userId, 'posted_write_off', "Posted write-off of {$qty} base units (Loss: {$loss})");

            return $locked->fresh('lines');
        });
    }

    protected function deductRestrictedExpired(int $businessId, int $warehouseId, int $variantId, string $qty): void
    {
        $restricted = RestrictedStockBalance::query()
            ->where('business_id', $businessId)
            ->where('warehouse_id', $warehouseId)
            ->where('variant_id', $variantId)
            ->where('condition_type', 'expired')
            ->lockForUpdate()
            ->firstOrFail();

        if (bccomp((string) $restricted->quantity, $qty, self::SCALE) < 0) {
            throw ValidationException::withMessages(['quantity' => 'Insufficient restricted expired stock for disposition.']);
        }

        $restricted->update([
            'quantity' => bcsub((string) $restricted->quantity, $qty, self::SCALE),
        ]);
    }

    protected function refreshStatus(ExpiryWriteOff $ewo): void
    {
        $ewo->load('lines');
        $anyUnresolved = $ewo->lines->contains(fn ($l) => (float) $l->unresolved_quantity > 0);
        if (! $anyUnresolved) {
            $ewo->update([
                'document_status' => 'posted',
                'disposal_status' => 'disposed',
            ]);
        }
    }

    protected function log(ExpiryWriteOff $ewo, int $actorId, string $event, ?string $notes = null): void
    {
        ExpiryWriteOffAuditLog::query()->create([
            'business_id' => $ewo->business_id,
            'expiry_write_off_id' => $ewo->id,
            'actor_id' => $actorId,
            'event' => $event,
            'notes' => $notes,
        ]);
    }
}
