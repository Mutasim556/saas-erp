<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockTransfer;
use Modules\Grocery\Models\StockTransferAuditLog;
use Modules\Grocery\Models\StockTransferItem;

class StockTransferService
{
    private const SCALE = 6;

    public function generateNextNumber(int $businessId): string
    {
        $maxId = (int) StockTransfer::query()->where('business_id', $businessId)->max('id');

        return sprintf('TRF-%06d', $maxId + 1);
    }

    public function createDraft(int $businessId, int $actorId, array $data): StockTransfer
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $this->validateLocations($businessId, (int) $data['source_warehouse_id'], (int) $data['destination_warehouse_id']);
            $preparedItems = $this->prepareAndValidateItems($businessId, (int) $data['source_warehouse_id'], $data['items'] ?? []);

            $totalCost = '0.000000';
            foreach ($preparedItems as $item) {
                $totalCost = bcadd($totalCost, $item['provisional_total_cost'], self::SCALE);
            }

            $transfer = StockTransfer::create([
                'business_id' => $businessId,
                'transfer_number' => $this->generateNextNumber($businessId),
                'source_shop_id' => $data['source_shop_id'] ?? null,
                'source_warehouse_id' => (int) $data['source_warehouse_id'],
                'destination_shop_id' => $data['destination_shop_id'] ?? null,
                'destination_warehouse_id' => (int) $data['destination_warehouse_id'],
                'requested_date' => $data['requested_date'],
                'expected_dispatch_date' => $data['expected_dispatch_date'] ?? null,
                'expected_arrival_date' => $data['expected_arrival_date'] ?? null,
                'transfer_reason' => $data['transfer_reason'] ?? null,
                'notes' => $data['notes'] ?? null,
                'approval_status' => 'draft',
                'document_status' => 'draft',
                'version' => 1,
                'estimated_total_cost' => $totalCost,
                'requested_by' => $actorId,
            ]);

            foreach ($preparedItems as $item) {
                StockTransferItem::create(array_merge($item, [
                    'business_id' => $businessId,
                    'stock_transfer_id' => $transfer->id,
                ]));
            }

            StockTransferAuditLog::create([
                'business_id' => $businessId,
                'stock_transfer_id' => $transfer->id,
                'actor_id' => $actorId,
                'event' => 'created',
                'metadata_json' => ['transfer_number' => $transfer->transfer_number],
            ]);

            return $transfer->fresh(['items.product', 'items.variant']);
        });
    }

    public function updateDraft(StockTransfer $transfer, int $actorId, array $data): StockTransfer
    {
        return DB::transaction(function () use ($transfer, $actorId, $data) {
            $locked = StockTransfer::query()
                ->where('business_id', $transfer->business_id)
                ->lockForUpdate()
                ->findOrFail($transfer->id);

            if ($locked->document_status !== 'draft') {
                throw ValidationException::withMessages(['document_status' => 'Only draft transfer requests can be edited.']);
            }

            $this->validateLocations($locked->business_id, (int) $data['source_warehouse_id'], (int) $data['destination_warehouse_id']);
            $preparedItems = $this->prepareAndValidateItems($locked->business_id, (int) $data['source_warehouse_id'], $data['items'] ?? []);

            $totalCost = '0.000000';
            foreach ($preparedItems as $item) {
                $totalCost = bcadd($totalCost, $item['provisional_total_cost'], self::SCALE);
            }

            $locked->update([
                'source_shop_id' => $data['source_shop_id'] ?? null,
                'source_warehouse_id' => (int) $data['source_warehouse_id'],
                'destination_shop_id' => $data['destination_shop_id'] ?? null,
                'destination_warehouse_id' => (int) $data['destination_warehouse_id'],
                'requested_date' => $data['requested_date'],
                'expected_dispatch_date' => $data['expected_dispatch_date'] ?? null,
                'expected_arrival_date' => $data['expected_arrival_date'] ?? null,
                'transfer_reason' => $data['transfer_reason'] ?? null,
                'notes' => $data['notes'] ?? null,
                'estimated_total_cost' => $totalCost,
                'version' => $locked->version + 1,
            ]);

            $locked->items()->delete();
            foreach ($preparedItems as $item) {
                StockTransferItem::create(array_merge($item, [
                    'business_id' => $locked->business_id,
                    'stock_transfer_id' => $locked->id,
                ]));
            }

            StockTransferAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_transfer_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'updated',
                'metadata_json' => ['version' => $locked->version],
            ]);

            return $locked->fresh(['items.product', 'items.variant']);
        });
    }

    public function submit(StockTransfer $transfer, int $actorId): StockTransfer
    {
        return DB::transaction(function () use ($transfer, $actorId) {
            $locked = StockTransfer::query()
                ->where('business_id', $transfer->business_id)
                ->lockForUpdate()
                ->findOrFail($transfer->id);

            if ($locked->document_status !== 'draft') {
                throw ValidationException::withMessages(['document_status' => 'Only draft transfers can be submitted.']);
            }

            $locked->update([
                'approval_status' => 'pending_approval',
                'document_status' => 'submitted',
                'version' => $locked->version + 1,
            ]);

            StockTransferAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_transfer_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'submitted',
            ]);

            return $locked;
        });
    }

    public function approve(StockTransfer $transfer, int $actorId, ?int $expectedVersion = null): StockTransfer
    {
        return DB::transaction(function () use ($transfer, $actorId, $expectedVersion) {
            $locked = StockTransfer::query()
                ->where('business_id', $transfer->business_id)
                ->lockForUpdate()
                ->findOrFail($transfer->id);

            if ($expectedVersion !== null && $locked->version !== $expectedVersion) {
                throw ValidationException::withMessages(['version' => 'Transfer request was modified. Please refresh before approving.']);
            }

            if (! in_array($locked->document_status, ['draft', 'submitted'], true)) {
                throw ValidationException::withMessages(['document_status' => 'Transfer is not eligible for approval.']);
            }

            $locked->update([
                'approval_status' => 'approved',
                'document_status' => 'approved',
                'approved_by' => $actorId,
                'approved_at' => now('Asia/Dhaka'),
                'version' => $locked->version + 1,
            ]);

            StockTransferAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_transfer_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'approved',
                'metadata_json' => ['approved_version' => $locked->version],
            ]);

            return $locked;
        });
    }

    public function reject(StockTransfer $transfer, int $actorId, ?string $reason = null): StockTransfer
    {
        return DB::transaction(function () use ($transfer, $actorId, $reason) {
            $locked = StockTransfer::query()
                ->where('business_id', $transfer->business_id)
                ->lockForUpdate()
                ->findOrFail($transfer->id);

            if (! in_array($locked->document_status, ['draft', 'submitted'], true)) {
                throw ValidationException::withMessages(['document_status' => 'Transfer cannot be rejected in its current status.']);
            }

            $locked->update([
                'approval_status' => 'rejected',
                'document_status' => 'rejected',
                'rejected_by' => $actorId,
                'rejected_at' => now('Asia/Dhaka'),
                'rejection_reason' => $reason,
                'version' => $locked->version + 1,
            ]);

            StockTransferAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_transfer_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'rejected',
                'metadata_json' => ['reason' => $reason],
            ]);

            return $locked;
        });
    }

    public function cancel(StockTransfer $transfer, int $actorId, ?string $reason = null): StockTransfer
    {
        return DB::transaction(function () use ($transfer, $actorId, $reason) {
            $locked = StockTransfer::query()
                ->where('business_id', $transfer->business_id)
                ->lockForUpdate()
                ->findOrFail($transfer->id);

            if (in_array($locked->document_status, ['dispatched', 'in_transit', 'received', 'closed', 'cancelled'], true)) {
                throw ValidationException::withMessages(['document_status' => 'Transfer cannot be cancelled in its current status.']);
            }

            $locked->update([
                'document_status' => 'cancelled',
                'cancelled_by' => $actorId,
                'cancelled_at' => now('Asia/Dhaka'),
                'cancel_reason' => $reason,
                'version' => $locked->version + 1,
            ]);

            StockTransferAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_transfer_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'cancelled',
                'metadata_json' => ['reason' => $reason],
            ]);

            return $locked;
        });
    }

    public function estimateProvisionalCost(int $businessId, int $warehouseId, int $variantId, string $baseQuantity, string $method = 'fifo'): array
    {
        $layers = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('warehouse_id', $warehouseId)
            ->where('variant_id', $variantId)
            ->where('remaining_quantity', '>', 0)
            ->orderBy('acquired_at')
            ->orderBy('id')
            ->get(['remaining_quantity', 'unit_cost', 'is_cost_known']);

        if ($layers->isEmpty()) {
            return [
                'unit_cost' => '0.000000',
                'total_cost' => '0.000000',
                'cost_status' => 'unknown',
            ];
        }

        if ($method === 'weighted_average') {
            $totalQty = '0.000000';
            $totalVal = '0.000000';
            $hasKnown = false;
            $hasUnknown = false;
            foreach ($layers as $layer) {
                $q = (string) $layer->remaining_quantity;
                $c = (string) $layer->unit_cost;
                if ($layer->is_cost_known === false) {
                    $hasUnknown = true;
                } else {
                    $hasKnown = true;
                }
                $totalQty = bcadd($totalQty, $q, self::SCALE);
                $totalVal = bcadd($totalVal, bcmul($q, $c, self::SCALE), self::SCALE);
            }
            $unitCost = bccomp($totalQty, '0', self::SCALE) > 0
                ? bcdiv($totalVal, $totalQty, self::SCALE)
                : '0.000000';
            $totalCost = bcmul($baseQuantity, $unitCost, 2);
            $costStatus = $hasUnknown && $hasKnown ? 'partial' : ($hasUnknown ? 'unknown' : (bccomp($totalCost, '0', 2) === 0 ? 'zero_cost' : 'known'));

            return ['unit_cost' => $unitCost, 'total_cost' => $totalCost, 'cost_status' => $costStatus];
        }

        // FIFO provisional allocation
        $needed = $baseQuantity;
        $fifoValue = '0.000000';
        $hasKnown = false;
        $hasUnknown = false;
        foreach ($layers as $layer) {
            if (bccomp($needed, '0', self::SCALE) <= 0) {
                break;
            }
            $avail = (string) $layer->remaining_quantity;
            $take = bccomp($avail, $needed, self::SCALE) >= 0 ? $needed : $avail;
            if ($layer->is_cost_known === false) {
                $hasUnknown = true;
            } else {
                $hasKnown = true;
                $fifoValue = bcadd($fifoValue, bcmul($take, (string) $layer->unit_cost, self::SCALE), self::SCALE);
            }
            $needed = bcsub($needed, $take, self::SCALE);
        }

        if (bccomp($needed, '0', self::SCALE) > 0 && $hasKnown) {
            $hasUnknown = true;
        }

        $unitCost = bccomp($baseQuantity, '0', self::SCALE) > 0
            ? bcdiv($fifoValue, $baseQuantity, self::SCALE)
            : '0.000000';

        $costStatus = $hasUnknown && $hasKnown
            ? 'partial'
            : ($hasUnknown ? 'unknown' : (bccomp($fifoValue, '0', self::SCALE) === 0 ? 'zero_cost' : 'known'));

        return ['unit_cost' => $unitCost, 'total_cost' => $fifoValue, 'cost_status' => $costStatus];
    }

    private function validateLocations(int $businessId, int $sourceWarehouseId, int $destinationWarehouseId): void
    {
        if ($sourceWarehouseId === $destinationWarehouseId) {
            throw ValidationException::withMessages([
                'destination_warehouse_id' => 'Source and destination warehouses must be different.',
            ]);
        }

        $src = Warehouse::query()->where('business_id', $businessId)->find($sourceWarehouseId);
        $dst = Warehouse::query()->where('business_id', $businessId)->find($destinationWarehouseId);

        if (! $src || ! $dst) {
            throw ValidationException::withMessages([
                'source_warehouse_id' => 'Selected warehouses must belong to the active business.',
            ]);
        }
    }

    private function prepareAndValidateItems(int $businessId, int $sourceWarehouseId, array $items): array
    {
        if (count($items) === 0) {
            throw ValidationException::withMessages(['items' => 'At least one product line is required.']);
        }

        $prepared = [];
        $cumulativeByVariant = [];

        foreach ($items as $item) {
            $variantId = (int) ($item['variant_id'] ?? 0);
            $variant = ProductVariant::query()->where('business_id', $businessId)->findOrFail($variantId);

            $num = (string) ($item['conversion_numerator'] ?? '1');
            $den = (string) ($item['conversion_denominator'] ?? '1');
            $factor = bccomp($den, '0', self::SCALE) > 0 ? bcdiv($num, $den, self::SCALE) : (string) ($item['conversion_factor'] ?? '1');
            $reqQty = (string) ($item['requested_quantity'] ?? '0');

            if (bccomp($reqQty, '0', self::SCALE) <= 0) {
                throw ValidationException::withMessages(['items' => 'Requested quantity must be greater than zero.']);
            }

            $baseQty = bcmul($reqQty, $factor, self::SCALE);
            $cumulativeByVariant[$variantId] = bcadd($cumulativeByVariant[$variantId] ?? '0.000000', $baseQty, self::SCALE);

            $cost = $this->estimateProvisionalCost($businessId, $sourceWarehouseId, $variantId, $baseQty, 'fifo');

            $prepared[] = [
                'product_id' => $variant->product_id,
                'variant_id' => $variantId,
                'sales_unit_id' => $item['sales_unit_id'] ?? null,
                'conversion_numerator' => $num,
                'conversion_denominator' => $den,
                'conversion_factor' => $factor,
                'requested_quantity' => $reqQty,
                'base_quantity' => $baseQty,
                'batch_id' => $item['batch_id'] ?? null,
                'provisional_unit_cost' => $cost['unit_cost'],
                'provisional_total_cost' => $cost['total_cost'],
                'notes' => $item['notes'] ?? null,
            ];
        }

        foreach ($cumulativeByVariant as $variantId => $totalNeeded) {
            $balance = StockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $sourceWarehouseId)
                ->where('variant_id', $variantId)
                ->first();

            $saleable = $balance
                ? bcsub((string) ($balance->quantity_on_hand ?? '0'), (string) ($balance->reserved_quantity ?? '0'), self::SCALE)
                : '0.000000';
            if (bccomp($totalNeeded, $saleable, self::SCALE) > 0) {
                throw ValidationException::withMessages([
                    'items' => "Insufficient saleable stock in source warehouse for variant #{$variantId} (requested {$totalNeeded}, available {$saleable}).",
                ]);
            }
        }

        return $prepared;
    }
}
