<?php

namespace Modules\Grocery\Services;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InsufficientStockException;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Exceptions\Inventory\InventoryIdempotencyConflictException;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;

class InventoryService
{
    public const SCALE = 6;

    public const RATIO_SCALE = 12;

    public function __construct(
        protected ProductTypeValidationService $typeValidation,
        protected UnitConversionService $conversionService
    ) {}

    public function postMovement(StockMovementCommand $command): array
    {
        return DB::transaction(fn () => $this->executeSingle($command));
    }

    /**
     * @param  array<int, StockMovementCommand>  $commands
     */
    public function postMovementGroup(array $commands): array
    {
        if (empty($commands)) {
            throw new InvalidInventoryOperationException('Movement group cannot be empty.');
        }

        return DB::transaction(function () use ($commands): array {
            $groupId = $commands[0]->movementGroupId ?? (string) Str::uuid();

            // Deterministic lock ordering by (business_id, warehouse_id, variant_id)
            $sorted = $commands;
            usort($sorted, function (StockMovementCommand $a, StockMovementCommand $b): int {
                return [$a->businessId, $a->warehouseId, $a->variantId]
                    <=> [$b->businessId, $b->warehouseId, $b->variantId];
            });

            $results = [];
            foreach ($sorted as $cmd) {
                $withGroup = new StockMovementCommand(
                    businessId: $cmd->businessId,
                    actorId: $cmd->actorId,
                    variantId: $cmd->variantId,
                    warehouseId: $cmd->warehouseId,
                    movementType: $cmd->movementType,
                    quantity: $cmd->quantity,
                    unitId: $cmd->unitId,
                    sourceType: $cmd->sourceType,
                    sourceId: $cmd->sourceId,
                    idempotencyKey: $cmd->idempotencyKey,
                    sourceLineId: $cmd->sourceLineId,
                    movementGroupId: $groupId,
                    occurredAt: $cmd->occurredAt,
                    notes: $cmd->notes,
                    directionOverride: $cmd->directionOverride,
                );
                $results[] = $this->executeSingle($withGroup);
            }

            return [
                'movement_group_id' => $groupId,
                'results' => $results,
            ];
        });
    }

    public function reverseMovement(
        int $businessId,
        int $movementId,
        int $actorId,
        string $idempotencyKey,
        string $reason
    ): array {
        return DB::transaction(function () use ($businessId, $movementId, $actorId, $idempotencyKey, $reason): array {
            $original = StockMovement::query()
                ->forBusiness($businessId)
                ->where('id', $movementId)
                ->lockForUpdate()
                ->first();

            if (! $original) {
                throw new InvalidInventoryOperationException('Original stock movement not found for this business.');
            }

            if ($original->movement_type === StockMovementType::Reversal) {
                throw new InvalidInventoryOperationException('Cannot reverse a reversal movement.');
            }

            $alreadyReversed = StockMovement::query()
                ->forBusiness($businessId)
                ->where('reversal_of_id', $original->id)
                ->exists();

            if ($alreadyReversed) {
                throw new InvalidInventoryOperationException('This stock movement has already been reversed.');
            }

            $reverseDirection = $original->direction === 'in' ? 'out' : 'in';

            $cmd = new StockMovementCommand(
                businessId: $businessId,
                actorId: $actorId,
                variantId: $original->variant_id,
                warehouseId: $original->warehouse_id,
                movementType: StockMovementType::Reversal,
                quantity: $original->quantity,
                unitId: $original->unit_id,
                sourceType: 'reversal',
                sourceId: $original->id,
                idempotencyKey: $idempotencyKey,
                notes: $reason,
                directionOverride: $reverseDirection,
            );

            return $this->executeSingle($cmd, $original->id);
        });
    }

    protected function executeSingle(StockMovementCommand $cmd, ?int $reversalOfId = null): array
    {
        $payloadHash = $cmd->payloadHash();

        $existing = StockMovement::query()
            ->forBusiness($cmd->businessId)
            ->where('idempotency_key', $cmd->idempotencyKey)
            ->first();

        if ($existing) {
            if ($existing->payload_hash !== null && $existing->payload_hash !== $payloadHash) {
                throw new InventoryIdempotencyConflictException(
                    "Idempotency key \"{$cmd->idempotencyKey}\" was already used with a different payload."
                );
            }

            $balance = StockBalance::query()
                ->forBusiness($cmd->businessId)
                ->where('variant_id', $existing->variant_id)
                ->where('warehouse_id', $existing->warehouse_id)
                ->first();

            return [
                'status' => 'replayed',
                'idempotent_replay' => true,
                'movement' => $existing,
                'new_balance' => $balance ? $this->conversionService->trimDecimal($balance->quantity_on_hand) : '0',
            ];
        }

        $variant = ProductVariant::query()
            ->forBusiness($cmd->businessId)
            ->with(['product', 'baseUnit'])
            ->find($cmd->variantId);

        if (! $variant || ! $variant->product) {
            throw new InvalidInventoryOperationException('Variant does not belong to this business.');
        }

        $warehouse = Warehouse::query()
            ->where('business_id', $cmd->businessId)
            ->find($cmd->warehouseId);

        if (! $warehouse) {
            throw new InvalidInventoryOperationException('Warehouse does not belong to this business.');
        }

        if ($cmd->movementType === StockMovementType::Sale && ! $warehouse->is_sellable) {
            throw new InvalidInventoryOperationException('Sales cannot consume stock from a non-saleable warehouse.');
        }

        $unit = Unit::query()->forBusiness($cmd->businessId)->find($cmd->unitId);
        if (! $unit || $unit->status !== CategoryStatus::Active) {
            throw new InvalidInventoryOperationException('Transaction unit is invalid or inactive.');
        }

        // Resolve conversion factor
        if ($cmd->unitId === $variant->base_unit_id) {
            $num = '1';
            $den = '1';
            $validatedQty = $this->typeValidation->validateQuantity(
                $unit,
                $variant->product->product_type,
                $cmd->quantity
            );
        } else {
            $vu = VariantUnit::query()
                ->forBusiness($cmd->businessId)
                ->where('variant_id', $variant->id)
                ->where('unit_id', $cmd->unitId)
                ->where('status', CategoryStatus::Active->value)
                ->first();

            if (! $vu) {
                throw new InvalidInventoryOperationException('Transaction unit is not configured for this variant.');
            }
            $num = $vu->numerator;
            $den = $vu->denominator;
            $validatedQty = $this->typeValidation->validateQuantity(
                $unit,
                $variant->product->product_type,
                $cmd->quantity
            );
        }

        $baseQty = bcdiv(bcmul($validatedQty, $num, self::RATIO_SCALE), $den, self::SCALE);
        if (bccomp($baseQty, '0', self::SCALE) <= 0) {
            throw new InvalidInventoryOperationException('Converted base quantity must be positive.');
        }

        $balance = $this->lockOrInitializeBalance($cmd->businessId, $variant->id, $warehouse->id, $variant->base_unit_id);
        $previousQty = (string) $balance->quantity_on_hand;
        $direction = $cmd->direction();

        if ($direction === 'out') {
            if (bccomp($previousQty, $baseQty, self::SCALE) < 0) {
                throw new InsufficientStockException(
                    "Insufficient stock for {$variant->name}: available {$previousQty}, requested {$baseQty}."
                );
            }
            $newQty = bcsub($previousQty, $baseQty, self::SCALE);
        } else {
            $newQty = bcadd($previousQty, $baseQty, self::SCALE);
        }

        $now = now();
        $movement = StockMovement::create([
            'business_id' => $cmd->businessId,
            'variant_id' => $variant->id,
            'warehouse_id' => $warehouse->id,
            'movement_type' => $cmd->movementType->value,
            'direction' => $direction,
            'quantity' => $validatedQty,
            'unit_id' => $unit->id,
            'conversion_numerator' => $num,
            'conversion_denominator' => $den,
            'base_unit_id' => $variant->base_unit_id,
            'base_quantity' => $baseQty,
            'movement_group_id' => $cmd->movementGroupId,
            'source_type' => $cmd->sourceType,
            'source_id' => $cmd->sourceId,
            'source_line_id' => $cmd->sourceLineId,
            'reversal_of_id' => $reversalOfId,
            'idempotency_key' => $cmd->idempotencyKey,
            'payload_hash' => $payloadHash,
            'occurred_at' => $cmd->occurredAt ?? $now,
            'posted_at' => $now,
            'notes' => $cmd->notes,
            'created_by' => $cmd->actorId,
        ]);

        $balance->update([
            'quantity_on_hand' => $newQty,
            'last_movement_id' => $movement->id,
            'last_movement_at' => $now,
            'version' => $balance->version + 1,
        ]);

        return [
            'status' => 'posted',
            'idempotent_replay' => false,
            'movement' => $movement,
            'previous_balance' => $this->conversionService->trimDecimal($previousQty),
            'new_balance' => $this->conversionService->trimDecimal($newQty),
        ];
    }

    protected function lockOrInitializeBalance(int $businessId, int $variantId, int $warehouseId, int $baseUnitId): StockBalance
    {
        $balance = StockBalance::query()
            ->forBusiness($businessId)
            ->where('variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->lockForUpdate()
            ->first();

        if ($balance) {
            return $balance;
        }

        try {
            StockBalance::create([
                'business_id' => $businessId,
                'variant_id' => $variantId,
                'warehouse_id' => $warehouseId,
                'base_unit_id' => $baseUnitId,
                'quantity_on_hand' => '0',
                'version' => 1,
            ]);
        } catch (QueryException) {
            // Concurrent insert won the race; fall through to lockForUpdate
        }

        return StockBalance::query()
            ->forBusiness($businessId)
            ->where('variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->lockForUpdate()
            ->firstOrFail();
    }
}
