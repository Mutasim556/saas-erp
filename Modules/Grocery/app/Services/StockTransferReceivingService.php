<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockInTransitCustody;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\StockTransfer;
use Modules\Grocery\Models\StockTransferAuditLog;
use Modules\Grocery\Models\StockTransferDiscrepancy;
use Modules\Grocery\Models\StockTransferDispatch;
use Modules\Grocery\Models\StockTransferReceipt;
use Modules\Grocery\Models\StockTransferReceiptItem;

class StockTransferReceivingService
{
    private const SCALE = 6;

    public function generateNextNumber(int $businessId): string
    {
        $last = StockTransferReceipt::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('receipt_number');

        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $next = (int) $m[1] + 1;
        } else {
            $next = 1;
        }

        return sprintf('TRR-%06d', $next);
    }

    public function postReceipt(StockTransferDispatch $dispatch, array $data, int $actorId): StockTransferReceipt
    {
        return DB::transaction(function () use ($dispatch, $data, $actorId) {
            $lockedDispatch = StockTransferDispatch::query()
                ->where('business_id', $dispatch->business_id)
                ->lockForUpdate()
                ->findOrFail($dispatch->id);

            $lockedTransfer = StockTransfer::query()
                ->where('business_id', $lockedDispatch->business_id)
                ->lockForUpdate()
                ->findOrFail($lockedDispatch->stock_transfer_id);

            $idempotencyKey = $data['idempotency_key'] ?? null;
            if ($idempotencyKey) {
                $existing = StockTransferReceipt::query()
                    ->where('business_id', $lockedDispatch->business_id)
                    ->where('idempotency_key', $idempotencyKey)
                    ->first();
                if ($existing) {
                    return $existing->load('items');
                }
            }

            $itemsInput = $data['items'] ?? [];
            if (count($itemsInput) === 0) {
                throw ValidationException::withMessages(['items' => 'At least one receiving line is required.']);
            }

            $receipt = StockTransferReceipt::create([
                'business_id' => $lockedDispatch->business_id,
                'stock_transfer_id' => $lockedTransfer->id,
                'dispatch_id' => $lockedDispatch->id,
                'receipt_number' => $this->generateNextNumber($lockedDispatch->business_id),
                'destination_warehouse_id' => $lockedDispatch->destination_warehouse_id,
                'status' => 'posted',
                'idempotency_key' => $idempotencyKey,
                'received_at' => now(),
                'received_by' => $actorId,
                'notes' => $data['notes'] ?? null,
            ]);

            $totalSaleable = '0.000000';
            $totalRestricted = '0.000000';
            $totalMissing = '0.000000';
            $totalCost = '0.0000';

            foreach ($itemsInput as $line) {
                $custody = StockInTransitCustody::query()
                    ->where('business_id', $lockedDispatch->business_id)
                    ->where('dispatch_id', $lockedDispatch->id)
                    ->lockForUpdate()
                    ->findOrFail((int) $line['custody_id']);

                $saleable = (string) ($line['saleable_quantity'] ?? '0');
                $damaged = (string) ($line['damaged_quantity'] ?? '0');
                $expired = (string) ($line['expired_quantity'] ?? '0');
                $quarantined = (string) ($line['quarantined_quantity'] ?? '0');
                $missing = (string) ($line['missing_quantity'] ?? '0');

                $lineAccounted = bcadd(
                    bcadd($saleable, bcadd($damaged, $expired, self::SCALE), self::SCALE),
                    bcadd($quarantined, $missing, self::SCALE),
                    self::SCALE
                );

                if (bccomp($lineAccounted, '0', self::SCALE) <= 0) {
                    throw ValidationException::withMessages(['items' => 'Receiving quantity must be greater than zero.']);
                }

                if (bccomp($lineAccounted, (string) $custody->remaining_quantity, self::SCALE) > 0) {
                    throw ValidationException::withMessages([
                        'items' => "Over-receiving rejected for variant #{$custody->variant_id}: accounted ({$lineAccounted}) exceeds remaining in-transit ({$custody->remaining_quantity}).",
                    ]);
                }

                // Proportional / residual carrying value allocation
                $isFinal = bccomp($lineAccounted, (string) $custody->remaining_quantity, self::SCALE) === 0;
                if ($isFinal) {
                    $lineValue = (string) $custody->remaining_carrying_value;
                } else {
                    $ratio = bcdiv($lineAccounted, (string) $custody->remaining_quantity, 10);
                    $lineValue = bcmul((string) $custody->remaining_carrying_value, $ratio, 4);
                }

                // Update transit custody
                $newRemainingQty = bcsub((string) $custody->remaining_quantity, $lineAccounted, self::SCALE);
                $newRemainingVal = bcsub((string) $custody->remaining_carrying_value, $lineValue, 4);
                $custody->update([
                    'remaining_quantity' => $newRemainingQty,
                    'remaining_carrying_value' => $newRemainingVal,
                    'custody_status' => bccomp($newRemainingQty, '0', self::SCALE) === 0 ? 'closed' : 'partially_received',
                ]);

                $movementId = null;

                // 1. Saleable stock restoration into destination warehouse
                if (bccomp($saleable, '0', self::SCALE) > 0) {
                    $destBalance = StockBalance::query()
                        ->where('business_id', $lockedDispatch->business_id)
                        ->where('warehouse_id', $lockedDispatch->destination_warehouse_id)
                        ->where('variant_id', $custody->variant_id)
                        ->lockForUpdate()
                        ->first();

                    if ($destBalance) {
                        $destBalance->update([
                            'quantity_on_hand' => bcadd((string) $destBalance->quantity_on_hand, $saleable, self::SCALE),
                            'version' => ($destBalance->version ?? 0) + 1,
                        ]);
                    } else {
                        $sourceBalance = StockBalance::query()
                            ->where('business_id', $lockedDispatch->business_id)
                            ->where('variant_id', $custody->variant_id)
                            ->first();
                        $destBalance = StockBalance::create([
                            'business_id' => $lockedDispatch->business_id,
                            'warehouse_id' => $lockedDispatch->destination_warehouse_id,
                            'variant_id' => $custody->variant_id,
                            'base_unit_id' => $sourceBalance?->base_unit_id ?? 1,
                            'quantity_on_hand' => $saleable,
                            'version' => 1,
                        ]);
                    }

                    $movement = StockMovement::create([
                        'business_id' => $lockedDispatch->business_id,
                        'variant_id' => $custody->variant_id,
                        'warehouse_id' => $lockedDispatch->destination_warehouse_id,
                        'movement_type' => 'transfer_in',
                        'direction' => 'in',
                        'quantity' => $saleable,
                        'unit_id' => $destBalance->base_unit_id,
                        'conversion_numerator' => 1,
                        'conversion_denominator' => 1,
                        'base_unit_id' => $destBalance->base_unit_id,
                        'base_quantity' => $saleable,
                        'source_type' => StockTransferReceipt::class,
                        'source_id' => $receipt->id,
                        'idempotency_key' => "gstr-{$receipt->id}-{$custody->id}",
                        'occurred_at' => now(),
                        'posted_at' => now(),
                        'notes' => "Transfer receipt {$receipt->receipt_number}",
                        'created_by' => $actorId,
                    ]);
                    $movementId = $movement->id;
                }

                // 2. Segregated restricted stock (damaged, expired, quarantined)
                foreach (['damaged' => $damaged, 'expired' => $expired, 'quarantined' => $quarantined] as $cond => $qty) {
                    if (bccomp($qty, '0', self::SCALE) > 0) {
                        $condValue = bcmul($lineValue, bcdiv($qty, $lineAccounted, 10), 4);
                        RestrictedStockBalance::create([
                            'business_id' => $lockedDispatch->business_id,
                            'warehouse_id' => $lockedDispatch->destination_warehouse_id,
                            'variant_id' => $custody->variant_id,
                            'batch_id' => $custody->batch_id,
                            'condition_type' => $cond,
                            'quantity' => $qty,
                            'carrying_value' => $condValue,
                            'source_reference' => $receipt->receipt_number,
                            'notes' => $line['notes'] ?? null,
                        ]);

                        StockTransferDiscrepancy::create([
                            'business_id' => $lockedDispatch->business_id,
                            'stock_transfer_id' => $lockedTransfer->id,
                            'dispatch_id' => $lockedDispatch->id,
                            'receipt_id' => $receipt->id,
                            'variant_id' => $custody->variant_id,
                            'batch_id' => $custody->batch_id,
                            'discrepancy_type' => $cond,
                            'quantity' => $qty,
                            'carrying_value' => $condValue,
                            'investigation_status' => 'damaged_confirmed',
                            'reported_by' => $actorId,
                            'reported_at' => now(),
                            'reason' => $line['notes'] ?? "{$cond} on receipt",
                        ]);
                    }
                }

                // 3. Missing stock under investigation
                if (bccomp($missing, '0', self::SCALE) > 0) {
                    $missingValue = bcmul($lineValue, bcdiv($missing, $lineAccounted, 10), 4);
                    StockTransferDiscrepancy::create([
                        'business_id' => $lockedDispatch->business_id,
                        'stock_transfer_id' => $lockedTransfer->id,
                        'dispatch_id' => $lockedDispatch->id,
                        'receipt_id' => $receipt->id,
                        'variant_id' => $custody->variant_id,
                        'batch_id' => $custody->batch_id,
                        'discrepancy_type' => 'missing',
                        'quantity' => $missing,
                        'carrying_value' => $missingValue,
                        'investigation_status' => 'awaiting_investigation',
                        'reported_by' => $actorId,
                        'reported_at' => now(),
                        'reason' => $line['notes'] ?? 'Reported missing on receipt',
                    ]);
                }

                StockTransferReceiptItem::create([
                    'business_id' => $lockedDispatch->business_id,
                    'receipt_id' => $receipt->id,
                    'custody_id' => $custody->id,
                    'variant_id' => $custody->variant_id,
                    'batch_id' => $custody->batch_id,
                    'saleable_quantity' => $saleable,
                    'damaged_quantity' => $damaged,
                    'expired_quantity' => $expired,
                    'quarantined_quantity' => $quarantined,
                    'missing_quantity' => $missing,
                    'allocated_carrying_value' => $lineValue,
                    'stock_movement_id' => $movementId,
                    'notes' => $line['notes'] ?? null,
                ]);

                $totalSaleable = bcadd($totalSaleable, $saleable, self::SCALE);
                $totalRestricted = bcadd($totalRestricted, bcadd($damaged, bcadd($expired, $quarantined, self::SCALE), self::SCALE), self::SCALE);
                $totalMissing = bcadd($totalMissing, $missing, self::SCALE);
                $totalCost = bcadd($totalCost, $lineValue, 4);
            }

            $receipt->update([
                'total_saleable_quantity' => $totalSaleable,
                'total_restricted_quantity' => $totalRestricted,
                'total_missing_quantity' => $totalMissing,
                'total_allocated_cost' => $totalCost,
            ]);

            $this->refreshTransferStatuses($lockedTransfer);

            StockTransferAuditLog::create([
                'business_id' => $lockedTransfer->business_id,
                'stock_transfer_id' => $lockedTransfer->id,
                'actor_id' => $actorId,
                'event' => 'received',
                'metadata' => ['receipt_number' => $receipt->receipt_number],
            ]);

            return $receipt->load('items');
        });
    }

    public function refreshTransferStatuses(StockTransfer $transfer): void
    {
        $openTransit = StockInTransitCustody::query()
            ->where('stock_transfer_id', $transfer->id)
            ->where('remaining_quantity', '>', 0)
            ->exists();

        $openDiscrepancies = StockTransferDiscrepancy::query()
            ->where('stock_transfer_id', $transfer->id)
            ->whereIn('investigation_status', ['awaiting_investigation', 'confirmed_in_transit'])
            ->exists();

        $physicalStatus = $openTransit ? 'partially_received' : 'received';
        $reconciliationStatus = $openDiscrepancies ? 'discrepancy_pending' : 'reconciled';
        $docStatus = (! $openTransit && ! $openDiscrepancies) ? 'completed' : $transfer->document_status;

        $transfer->update([
            'physical_status' => $physicalStatus,
            'reconciliation_status' => $reconciliationStatus,
            'document_status' => $docStatus,
            'version' => $transfer->version + 1,
        ]);
    }
}
