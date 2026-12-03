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
use Modules\Grocery\Models\StockTransferDispatch;
use Modules\Grocery\Models\StockTransferDispatchItem;
use Modules\Grocery\Models\StockTransferItem;

class StockTransferDispatchService
{
    private const SCALE = 6;

    public function __construct(
        private readonly StockTransferService $transferService
    ) {}

    public function generateNextNumber(int $businessId): string
    {
        $last = StockTransferDispatch::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('dispatch_number');

        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $next = (int) $m[1] + 1;
        } else {
            $next = 1;
        }

        return sprintf('DSP-%06d', $next);
    }

    public function postDispatch(StockTransfer $transfer, array $data, int $actorId): StockTransferDispatch
    {
        return DB::transaction(function () use ($transfer, $data, $actorId) {
            $lockedTransfer = StockTransfer::query()
                ->where('business_id', $transfer->business_id)
                ->lockForUpdate()
                ->findOrFail($transfer->id);

            if ($lockedTransfer->approval_status !== 'approved') {
                throw ValidationException::withMessages([
                    'approval_status' => 'Only approved stock transfers can be dispatched.',
                ]);
            }

            if (in_array($lockedTransfer->document_status, ['cancelled', 'completed'], true)) {
                throw ValidationException::withMessages([
                    'document_status' => 'Cannot dispatch a cancelled or completed transfer.',
                ]);
            }

            $idempotencyKey = $data['idempotency_key'] ?? null;
            if ($idempotencyKey) {
                $existing = StockTransferDispatch::query()
                    ->where('business_id', $lockedTransfer->business_id)
                    ->where('idempotency_key', $idempotencyKey)
                    ->first();
                if ($existing) {
                    return $existing->load('items', 'custodies');
                }
            }

            $itemsInput = $data['items'] ?? [];
            if (count($itemsInput) === 0) {
                throw ValidationException::withMessages(['items' => 'At least one dispatch line is required.']);
            }

            $dispatch = StockTransferDispatch::create([
                'business_id' => $lockedTransfer->business_id,
                'stock_transfer_id' => $lockedTransfer->id,
                'dispatch_number' => $this->generateNextNumber($lockedTransfer->business_id),
                'source_warehouse_id' => $lockedTransfer->source_warehouse_id,
                'destination_warehouse_id' => $lockedTransfer->destination_warehouse_id,
                'status' => 'posted',
                'idempotency_key' => $idempotencyKey,
                'dispatched_at' => now(),
                'expected_arrival_at' => $data['expected_arrival_at'] ?? null,
                'dispatched_by' => $actorId,
                'transport_method' => $data['transport_method'] ?? null,
                'vehicle_reference' => $data['vehicle_reference'] ?? null,
                'driver_name' => $data['driver_name'] ?? null,
                'driver_contact' => $data['driver_contact'] ?? null,
                'delivery_reference' => $data['delivery_reference'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            $totalQty = '0.000000';
            $totalCost = '0.0000';
            $valuationMethod = $data['valuation_method'] ?? 'fifo';

            foreach ($itemsInput as $line) {
                $transferItem = StockTransferItem::query()
                    ->where('stock_transfer_id', $lockedTransfer->id)
                    ->lockForUpdate()
                    ->findOrFail((int) $line['stock_transfer_item_id']);

                $dispQty = (string) ($line['dispatched_quantity'] ?? '0');
                if (bccomp($dispQty, '0', self::SCALE) <= 0) {
                    throw ValidationException::withMessages(['items' => 'Dispatched quantity must be greater than zero.']);
                }

                $alreadyDispatched = (string) StockTransferDispatchItem::query()
                    ->where('stock_transfer_item_id', $transferItem->id)
                    ->whereHas('dispatch', fn ($q) => $q->where('status', 'posted'))
                    ->sum('dispatched_quantity');

                $remainingDispatchable = bcsub((string) $transferItem->requested_quantity, $alreadyDispatched, self::SCALE);
                if (bccomp($dispQty, $remainingDispatchable, self::SCALE) > 0) {
                    throw ValidationException::withMessages([
                        'items' => "Dispatched quantity ({$dispQty}) exceeds remaining approved quantity ({$remainingDispatchable}) for variant #{$transferItem->variant_id}.",
                    ]);
                }

                $baseQty = bcmul($dispQty, (string) ($transferItem->conversion_factor ?: '1'), self::SCALE);

                // Lock source stock balance
                $balance = StockBalance::query()
                    ->where('business_id', $lockedTransfer->business_id)
                    ->where('warehouse_id', $lockedTransfer->source_warehouse_id)
                    ->where('variant_id', $transferItem->variant_id)
                    ->lockForUpdate()
                    ->first();

                $onHand = (string) ($balance?->quantity_on_hand ?? '0.000000');
                if (bccomp($baseQty, $onHand, self::SCALE) > 0) {
                    throw ValidationException::withMessages([
                        'items' => "Insufficient source stock for variant #{$transferItem->variant_id} (requested {$baseQty}, on hand {$onHand}).",
                    ]);
                }

                $cost = $this->transferService->estimateProvisionalCost(
                    $lockedTransfer->business_id,
                    $lockedTransfer->source_warehouse_id,
                    $transferItem->variant_id,
                    $baseQty,
                    $valuationMethod
                );

                // Deduct source stock
                $balance->update([
                    'quantity_on_hand' => bcsub($onHand, $baseQty, self::SCALE),
                    'version' => ($balance->version ?? 0) + 1,
                ]);

                // Record immutable stock movement
                $movement = StockMovement::create([
                    'business_id' => $lockedTransfer->business_id,
                    'variant_id' => $transferItem->variant_id,
                    'warehouse_id' => $lockedTransfer->source_warehouse_id,
                    'movement_type' => 'transfer_out',
                    'direction' => 'out',
                    'quantity' => $dispQty,
                    'unit_id' => $transferItem->sales_unit_id ?? $balance->base_unit_id,
                    'conversion_numerator' => $transferItem->conversion_numerator ?? 1,
                    'conversion_denominator' => $transferItem->conversion_denominator ?? 1,
                    'base_unit_id' => $balance->base_unit_id,
                    'base_quantity' => $baseQty,
                    'source_type' => StockTransferDispatch::class,
                    'source_id' => $dispatch->id,
                    'idempotency_key' => "gstd-{$dispatch->id}-{$transferItem->id}",
                    'occurred_at' => now(),
                    'posted_at' => now(),
                    'notes' => "Transfer dispatch {$dispatch->dispatch_number}",
                    'created_by' => $actorId,
                ]);

                $dispItem = StockTransferDispatchItem::create([
                    'business_id' => $lockedTransfer->business_id,
                    'dispatch_id' => $dispatch->id,
                    'stock_transfer_item_id' => $transferItem->id,
                    'variant_id' => $transferItem->variant_id,
                    'batch_id' => $line['batch_id'] ?? $transferItem->batch_id,
                    'dispatched_quantity' => $dispQty,
                    'base_quantity' => $baseQty,
                    'allocated_unit_cost' => $cost['unit_cost'],
                    'allocated_total_cost' => $cost['total_cost'],
                    'valuation_method' => $valuationMethod,
                    'stock_movement_id' => $movement->id,
                ]);

                // Create In-Transit Custody
                StockInTransitCustody::create([
                    'business_id' => $lockedTransfer->business_id,
                    'stock_transfer_id' => $lockedTransfer->id,
                    'dispatch_id' => $dispatch->id,
                    'dispatch_item_id' => $dispItem->id,
                    'source_warehouse_id' => $lockedTransfer->source_warehouse_id,
                    'destination_warehouse_id' => $lockedTransfer->destination_warehouse_id,
                    'variant_id' => $transferItem->variant_id,
                    'batch_id' => $dispItem->batch_id,
                    'expiry_date' => $line['expiry_date'] ?? null,
                    'dispatched_quantity' => $baseQty,
                    'remaining_quantity' => $baseQty,
                    'allocated_carrying_value' => $cost['total_cost'],
                    'remaining_carrying_value' => $cost['total_cost'],
                    'custody_status' => 'in_transit',
                ]);

                $totalQty = bcadd($totalQty, $dispQty, self::SCALE);
                $totalCost = bcadd($totalCost, (string) $cost['total_cost'], 4);
            }

            $dispatch->update([
                'total_dispatched_quantity' => $totalQty,
                'total_allocated_cost' => $totalCost,
            ]);

            $this->refreshTransferPhysicalStatus($lockedTransfer);

            StockTransferAuditLog::create([
                'business_id' => $lockedTransfer->business_id,
                'stock_transfer_id' => $lockedTransfer->id,
                'actor_id' => $actorId,
                'event' => 'dispatched',
                'metadata' => ['dispatch_number' => $dispatch->dispatch_number],
            ]);

            return $dispatch->load('items', 'custodies');
        });
    }

    public function refreshTransferPhysicalStatus(StockTransfer $transfer): void
    {
        $approvedTotal = (string) $transfer->items()->sum('requested_quantity');
        $dispatchedTotal = (string) StockTransferDispatchItem::query()
            ->whereHas('dispatch', fn ($q) => $q->where('stock_transfer_id', $transfer->id)->where('status', 'posted'))
            ->sum('dispatched_quantity');

        $physicalStatus = bccomp($dispatchedTotal, $approvedTotal, self::SCALE) >= 0
            ? 'in_transit'
            : 'partially_dispatched';

        $transfer->update([
            'physical_status' => $physicalStatus,
            'version' => $transfer->version + 1,
        ]);
    }
}
