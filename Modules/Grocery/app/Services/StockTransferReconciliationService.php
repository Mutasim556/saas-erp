<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockInTransitCustody;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\StockTransfer;
use Modules\Grocery\Models\StockTransferAuditLog;
use Modules\Grocery\Models\StockTransferDiscrepancy;

class StockTransferReconciliationService
{
    private const SCALE = 6;

    public function __construct(
        private readonly StockTransferReceivingService $receivingService
    ) {}

    public function resolveDiscrepancy(StockTransferDiscrepancy $discrepancy, string $resolutionStatus, ?string $notes, int $actorId): StockTransferDiscrepancy
    {
        return DB::transaction(function () use ($discrepancy, $resolutionStatus, $notes, $actorId) {
            $locked = StockTransferDiscrepancy::query()
                ->where('business_id', $discrepancy->business_id)
                ->lockForUpdate()
                ->findOrFail($discrepancy->id);

            if ($locked->investigation_status === 'resolved') {
                throw ValidationException::withMessages(['investigation_status' => 'Discrepancy is already resolved.']);
            }

            $transfer = StockTransfer::query()
                ->where('business_id', $locked->business_id)
                ->lockForUpdate()
                ->findOrFail($locked->stock_transfer_id);

            // If recovered at destination or source, restore saleable stock
            if (in_array($resolutionStatus, ['recovered_at_destination', 'recovered_at_source'], true)) {
                $targetWarehouseId = $resolutionStatus === 'recovered_at_destination'
                    ? $transfer->destination_warehouse_id
                    : $transfer->source_warehouse_id;

                $balance = StockBalance::query()
                    ->where('business_id', $locked->business_id)
                    ->where('warehouse_id', $targetWarehouseId)
                    ->where('variant_id', $locked->variant_id)
                    ->lockForUpdate()
                    ->first();

                if ($balance) {
                    $balance->update([
                        'quantity_on_hand' => bcadd((string) $balance->quantity_on_hand, (string) $locked->quantity, self::SCALE),
                        'version' => ($balance->version ?? 0) + 1,
                    ]);
                }

                StockMovement::create([
                    'business_id' => $locked->business_id,
                    'variant_id' => $locked->variant_id,
                    'warehouse_id' => $targetWarehouseId,
                    'movement_type' => 'transfer_in',
                    'direction' => 'in',
                    'quantity' => $locked->quantity,
                    'unit_id' => $balance?->base_unit_id ?? 1,
                    'conversion_numerator' => 1,
                    'conversion_denominator' => 1,
                    'base_unit_id' => $balance?->base_unit_id ?? 1,
                    'base_quantity' => $locked->quantity,
                    'source_type' => StockTransferDiscrepancy::class,
                    'source_id' => $locked->id,
                    'idempotency_key' => "gstdisc-{$locked->id}",
                    'occurred_at' => now(),
                    'posted_at' => now(),
                    'notes' => "Discrepancy recovery ({$resolutionStatus})",
                    'created_by' => $actorId,
                ]);
            }

            $locked->update([
                'investigation_status' => $resolutionStatus,
                'resolved_by' => $actorId,
                'resolved_at' => now(),
                'resolution_notes' => $notes,
            ]);

            $this->receivingService->refreshTransferStatuses($transfer);

            StockTransferAuditLog::create([
                'business_id' => $transfer->business_id,
                'stock_transfer_id' => $transfer->id,
                'actor_id' => $actorId,
                'event' => 'discrepancy_resolved',
                'metadata' => ['discrepancy_id' => $locked->id, 'status' => $resolutionStatus],
            ]);

            return $locked->fresh();
        });
    }

    public function returnTransitToSource(StockInTransitCustody $custody, int $actorId, ?string $notes = null): StockInTransitCustody
    {
        return DB::transaction(function () use ($custody, $actorId, $notes) {
            $locked = StockInTransitCustody::query()
                ->where('business_id', $custody->business_id)
                ->lockForUpdate()
                ->findOrFail($custody->id);

            if (bccomp((string) $locked->remaining_quantity, '0', self::SCALE) <= 0) {
                throw ValidationException::withMessages(['remaining_quantity' => 'No remaining in-transit quantity to return.']);
            }

            $qty = (string) $locked->remaining_quantity;
            $balance = StockBalance::query()
                ->where('business_id', $locked->business_id)
                ->where('warehouse_id', $locked->source_warehouse_id)
                ->where('variant_id', $locked->variant_id)
                ->lockForUpdate()
                ->first();

            if ($balance) {
                $balance->update([
                    'quantity_on_hand' => bcadd((string) $balance->quantity_on_hand, $qty, self::SCALE),
                    'version' => ($balance->version ?? 0) + 1,
                ]);
            }

            StockMovement::create([
                'business_id' => $locked->business_id,
                'variant_id' => $locked->variant_id,
                'warehouse_id' => $locked->source_warehouse_id,
                'movement_type' => StockMovementType::TRANSFER_IN ?? 'transfer_in',
                'direction' => 'in',
                'quantity' => $qty,
                'unit_id' => $balance?->base_unit_id ?? 1,
                'conversion_numerator' => 1,
                'conversion_denominator' => 1,
                'base_unit_id' => $balance?->base_unit_id ?? 1,
                'base_quantity' => $qty,
                'source_type' => StockInTransitCustody::class,
                'source_id' => $locked->id,
                'idempotency_key' => "gstret-{$locked->id}",
                'occurred_at' => now(),
                'posted_at' => now(),
                'notes' => $notes ?? 'Returned to source warehouse',
                'created_by' => $actorId,
            ]);

            $locked->update([
                'remaining_quantity' => '0.000000',
                'remaining_carrying_value' => '0.0000',
                'custody_status' => 'returned',
            ]);

            $transfer = StockTransfer::findOrFail($locked->stock_transfer_id);
            $transfer->update([
                'reconciliation_status' => 'returned_to_source',
                'physical_status' => 'received',
            ]);

            return $locked->fresh();
        });
    }
}
