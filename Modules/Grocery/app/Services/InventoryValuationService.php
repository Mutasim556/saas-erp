<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Enums\CostingMethod;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\InventoryValuationMovement;
use Modules\Grocery\Models\StockMovement;

class InventoryValuationService
{
    public const SCALE = 6;

    public function resolveMethod(int $businessId): CostingMethod
    {
        $method = InventoryCostingSetting::query()
            ->where('business_id', $businessId)
            ->value('costing_method');

        if ($method instanceof CostingMethod) {
            return $method;
        }

        return CostingMethod::tryFrom((string) $method) ?? CostingMethod::WeightedAverage;
    }

    /**
     * Record an incoming valued or unknown-cost receipt.
     */
    public function recordIncoming(
        StockMovement $movement,
        ?string $totalAcquisitionValue,
        int $actorId,
        ?int $batchId = null,
        ?string $idempotencyKey = null,
    ): InventoryValuationMovement {
        $key = $idempotencyKey ?: "val-in-{$movement->id}";

        return DB::transaction(function () use ($movement, $totalAcquisitionValue, $actorId, $batchId, $key) {
            $existing = InventoryValuationMovement::query()
                ->where('business_id', $movement->business_id)
                ->where('idempotency_key', $key)
                ->first();

            if ($existing) {
                return $existing;
            }

            $method = $this->resolveMethod($movement->business_id);
            $qty = (string) $movement->base_quantity;
            $isCostKnown = $totalAcquisitionValue !== null;
            $unitCost = $isCostKnown && bccomp($qty, '0', self::SCALE) > 0
                ? bcdiv($totalAcquisitionValue, $qty, self::SCALE)
                : null;

            $balance = InventoryValuationBalance::query()
                ->where('business_id', $movement->business_id)
                ->where('variant_id', $movement->variant_id)
                ->where('warehouse_id', $movement->warehouse_id)
                ->lockForUpdate()
                ->first();

            if (! $balance) {
                $balance = InventoryValuationBalance::create([
                    'business_id' => $movement->business_id,
                    'variant_id' => $movement->variant_id,
                    'warehouse_id' => $movement->warehouse_id,
                    'costing_method' => $method->value,
                    'valued_quantity' => '0.000000',
                    'known_inventory_value' => '0.000000',
                    'unresolved_cost_quantity' => '0.000000',
                    'cost_completeness_status' => 'fully_valued',
                    'version' => 1,
                ]);
            }

            InventoryCostLayer::create([
                'business_id' => $movement->business_id,
                'variant_id' => $movement->variant_id,
                'warehouse_id' => $movement->warehouse_id,
                'stock_movement_id' => $movement->id,
                'batch_id' => $batchId,
                'source_type' => $movement->source_type,
                'source_id' => $movement->source_id,
                'original_quantity' => $qty,
                'remaining_quantity' => $qty,
                'unit_cost' => $unitCost,
                'original_value' => $totalAcquisitionValue,
                'remaining_value' => $totalAcquisitionValue,
                'is_cost_known' => $isCostKnown,
                'acquired_at' => $movement->occurred_at ?? now(),
            ]);

            $valMovement = InventoryValuationMovement::create([
                'business_id' => $movement->business_id,
                'variant_id' => $movement->variant_id,
                'warehouse_id' => $movement->warehouse_id,
                'stock_movement_id' => $movement->id,
                'costing_method' => $method->value,
                'direction' => 'in',
                'quantity' => $qty,
                'unit_cost' => $unitCost,
                'value_change' => $totalAcquisitionValue,
                'is_cost_known' => $isCostKnown,
                'idempotency_key' => $key,
                'created_by' => $actorId,
            ]);

            $newValuedQty = $isCostKnown ? bcadd($balance->valued_quantity, $qty, self::SCALE) : $balance->valued_quantity;
            $newValue = $isCostKnown ? bcadd($balance->known_inventory_value, $totalAcquisitionValue, self::SCALE) : $balance->known_inventory_value;
            $newUnresolved = $isCostKnown ? $balance->unresolved_cost_quantity : bcadd($balance->unresolved_cost_quantity, $qty, self::SCALE);

            $balance->update([
                'valued_quantity' => $newValuedQty,
                'known_inventory_value' => $newValue,
                'unresolved_cost_quantity' => $newUnresolved,
                'cost_completeness_status' => $this->resolveCompleteness($newValuedQty, $newUnresolved),
                'last_valuation_movement_id' => $valMovement->id,
                'version' => $balance->version + 1,
            ]);

            return $valMovement;
        });
    }

    /**
     * Record an outgoing inventory valuation movement using Weighted Average or FIFO.
     */
    public function recordOutgoing(
        StockMovement $movement,
        int $actorId,
        ?string $idempotencyKey = null,
    ): InventoryValuationMovement {
        return $this->recordOutgoingDetailed($movement, $actorId, $idempotencyKey)['movement'];
    }

    /**
     * Record an outgoing inventory valuation movement and return layer-level breakdown for sales cost allocation.
     *
     * @return array{
     *     movement: InventoryValuationMovement,
     *     method: CostingMethod,
     *     total_value_exact: string,
     *     layers: array<int, array{layer_id: int|null, quantity: string, unit_cost: string, value: string}>
     * }
     */
    public function recordOutgoingDetailed(
        StockMovement $movement,
        int $actorId,
        ?string $idempotencyKey = null,
    ): array {
        $key = $idempotencyKey ?: "val-out-{$movement->id}";

        return DB::transaction(function () use ($movement, $actorId, $key) {
            $existing = InventoryValuationMovement::query()
                ->where('business_id', $movement->business_id)
                ->where('idempotency_key', $key)
                ->first();

            if ($existing) {
                $existingMethod = CostingMethod::tryFrom((string) $existing->costing_method) ?? $this->resolveMethod($movement->business_id);
                $valAbs = ltrim((string) $existing->value_change, '-');

                return [
                    'movement' => $existing,
                    'method' => $existingMethod,
                    'total_value_exact' => $valAbs,
                    'layers' => [[
                        'layer_id' => null,
                        'quantity' => (string) $existing->quantity,
                        'unit_cost' => (string) $existing->unit_cost,
                        'value' => $valAbs,
                    ]],
                ];
            }

            $balance = InventoryValuationBalance::query()
                ->where('business_id', $movement->business_id)
                ->where('variant_id', $movement->variant_id)
                ->where('warehouse_id', $movement->warehouse_id)
                ->lockForUpdate()
                ->firstOrFail();

            if (bccomp($balance->unresolved_cost_quantity, '0', self::SCALE) > 0) {
                throw new InvalidInventoryOperationException('Cannot compute outgoing valuation while unresolved acquisition costs exist in this pool.');
            }

            $method = $this->resolveMethod($movement->business_id);
            $qty = (string) $movement->base_quantity;

            if (bccomp($balance->valued_quantity, $qty, self::SCALE) < 0) {
                throw new InvalidInventoryOperationException('Insufficient valued quantity for outgoing valuation.');
            }

            if ($method === CostingMethod::Fifo) {
                $fifo = $this->consumeFifoLayersWithBreakdown($movement->business_id, $movement->variant_id, $movement->warehouse_id, $qty);
                $outgoingValue = $fifo['total_value'];
                $layerBreakdown = $fifo['layers'];
            } else {
                // Moving weighted average with exact residual allocation on pool exhaustion
                if (bccomp($balance->valued_quantity, $qty, self::SCALE) === 0) {
                    $outgoingValue = $balance->known_inventory_value;
                } else {
                    $avg = bcdiv($balance->known_inventory_value, $balance->valued_quantity, 12);
                    $outgoingValue = bcmul($qty, $avg, self::SCALE);
                }
                $unitForRow = bccomp($qty, '0', self::SCALE) > 0 ? bcdiv($outgoingValue, $qty, self::SCALE) : '0.000000';
                $layerBreakdown = [[
                    'layer_id' => null,
                    'quantity' => $qty,
                    'unit_cost' => $unitForRow,
                    'value' => $outgoingValue,
                ]];
            }

            $unitCost = bccomp($qty, '0', self::SCALE) > 0 ? bcdiv($outgoingValue, $qty, self::SCALE) : '0.000000';

            $valMovement = InventoryValuationMovement::create([
                'business_id' => $movement->business_id,
                'variant_id' => $movement->variant_id,
                'warehouse_id' => $movement->warehouse_id,
                'stock_movement_id' => $movement->id,
                'costing_method' => $method->value,
                'direction' => 'out',
                'quantity' => $qty,
                'unit_cost' => $unitCost,
                'value_change' => bcsub('0', $outgoingValue, self::SCALE),
                'is_cost_known' => true,
                'idempotency_key' => $key,
                'created_by' => $actorId,
            ]);

            $newValuedQty = bcsub($balance->valued_quantity, $qty, self::SCALE);
            $newValue = bcsub($balance->known_inventory_value, $outgoingValue, self::SCALE);

            $balance->update([
                'valued_quantity' => $newValuedQty,
                'known_inventory_value' => $newValue,
                'last_valuation_movement_id' => $valMovement->id,
                'version' => $balance->version + 1,
            ]);

            return [
                'movement' => $valMovement,
                'method' => $method,
                'total_value_exact' => $outgoingValue,
                'layers' => $layerBreakdown,
            ];
        });
    }

    protected function consumeFifoLayers(int $businessId, int $variantId, int $warehouseId, string $qty): string
    {
        return $this->consumeFifoLayersWithBreakdown($businessId, $variantId, $warehouseId, $qty)['total_value'];
    }

    /**
     * @return array{total_value: string, layers: array<int, array{layer_id: int, quantity: string, unit_cost: string, value: string}>}
     */
    protected function consumeFifoLayersWithBreakdown(int $businessId, int $variantId, int $warehouseId, string $qty): array
    {
        $layers = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->where('remaining_quantity', '>', 0)
            ->orderBy('acquired_at')
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $remaining = $qty;
        $totalValue = '0.000000';
        $breakdown = [];

        foreach ($layers as $layer) {
            if (bccomp($remaining, '0', self::SCALE) <= 0) {
                break;
            }

            $avail = (string) $layer->remaining_quantity;
            if (bccomp($avail, $remaining, self::SCALE) <= 0) {
                $takeQty = $avail;
                $takeVal = (string) $layer->remaining_value;
            } else {
                $takeQty = $remaining;
                $takeVal = bcmul($takeQty, (string) $layer->unit_cost, self::SCALE);
            }

            $layer->update([
                'remaining_quantity' => bcsub($avail, $takeQty, self::SCALE),
                'remaining_value' => bcsub((string) $layer->remaining_value, $takeVal, self::SCALE),
            ]);

            $breakdown[] = [
                'layer_id' => $layer->id,
                'quantity' => $takeQty,
                'unit_cost' => (string) $layer->unit_cost,
                'value' => $takeVal,
            ];

            $totalValue = bcadd($totalValue, $takeVal, self::SCALE);
            $remaining = bcsub($remaining, $takeQty, self::SCALE);
        }

        return [
            'total_value' => $totalValue,
            'layers' => $breakdown,
        ];
    }

    protected function resolveCompleteness(string $valuedQty, string $unresolvedQty): string
    {
        $hasValued = bccomp($valuedQty, '0', self::SCALE) > 0;
        $hasUnresolved = bccomp($unresolvedQty, '0', self::SCALE) > 0;

        if ($hasUnresolved && $hasValued) {
            return 'partially_valued';
        }
        if ($hasUnresolved) {
            return 'unvalued';
        }

        return 'fully_valued';
    }
}
