<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\OpeningStockStatus;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\OpeningStock;
use Modules\Grocery\Models\OpeningStockItem;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;

class OpeningStockService
{
    public const SCALE = 6;

    public function __construct(
        protected InventoryService $inventoryService,
    ) {}

    public function generateReferenceNumber(int $businessId): string
    {
        $last = OpeningStock::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('reference_number');

        $nextNumber = 1;
        if (is_string($last) && preg_match('/OS-(\d+)/', $last, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return 'OS-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createDraft(int $businessId, int $actorId, array $data): OpeningStock
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $warehouse = Warehouse::query()
                ->where('business_id', $businessId)
                ->findOrFail((int) $data['warehouse_id']);

            $openingStock = OpeningStock::create([
                'business_id' => $businessId,
                'warehouse_id' => $warehouse->id,
                'reference_number' => $this->generateReferenceNumber($businessId),
                'opening_date' => $data['opening_date'],
                'status' => OpeningStockStatus::Draft,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
                'updated_by' => $actorId,
                'version' => 1,
            ]);

            $this->syncItems($openingStock, $businessId, $data['items'] ?? []);

            return $openingStock->load(['warehouse', 'items.variant.product', 'items.baseUnit']);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateDraft(OpeningStock $openingStock, int $actorId, array $data): OpeningStock
    {
        if ($openingStock->status !== OpeningStockStatus::Draft) {
            throw new InvalidInventoryOperationException('Only draft opening stock documents can be edited.');
        }

        return DB::transaction(function () use ($openingStock, $actorId, $data) {
            $locked = OpeningStock::query()
                ->where('business_id', $openingStock->business_id)
                ->lockForUpdate()
                ->findOrFail($openingStock->id);

            if ($locked->status !== OpeningStockStatus::Draft) {
                throw new InvalidInventoryOperationException('Only draft opening stock documents can be edited.');
            }

            $warehouse = Warehouse::query()
                ->where('business_id', $locked->business_id)
                ->findOrFail((int) $data['warehouse_id']);

            $locked->update([
                'warehouse_id' => $warehouse->id,
                'opening_date' => $data['opening_date'],
                'notes' => $data['notes'] ?? null,
                'updated_by' => $actorId,
                'version' => $locked->version + 1,
            ]);

            $locked->items()->delete();
            $this->syncItems($locked, $locked->business_id, $data['items'] ?? []);

            return $locked->load(['warehouse', 'items.variant.product', 'items.baseUnit']);
        });
    }

    /**
     * @return array{valid: bool, errors: array<int, string>, warnings: array<int, string>}
     */
    public function validateDocument(OpeningStock $openingStock): array
    {
        $errors = [];
        $warnings = [];

        $openingStock->loadMissing(['warehouse', 'items.variant.product', 'items.baseUnit']);

        if (! $openingStock->warehouse || (int) $openingStock->warehouse->business_id !== (int) $openingStock->business_id) {
            $errors[] = 'Selected warehouse is invalid or does not belong to this business.';
        }

        if ($openingStock->items->isEmpty()) {
            $errors[] = 'At least one product variant line is required.';
        }

        foreach ($openingStock->items as $index => $item) {
            $lineNo = $index + 1;
            $variant = $item->variant;

            if (! $variant || (int) $variant->business_id !== (int) $openingStock->business_id) {
                $errors[] = "Line {$lineNo}: Product variant does not belong to this business.";
                continue;
            }

            if ($variant->track_batches || $variant->track_expiry) {
                $errors[] = "Line {$lineNo} ({$variant->sku}): Batch/expiry-tracked variants cannot be posted until G028/G029 batch allocation is available.";
            }

            if (bccomp((string) $item->quantity, '0', self::SCALE) <= 0) {
                $errors[] = "Line {$lineNo} ({$variant->sku}): Opening quantity must be greater than zero.";
            }

            $duplicatePosted = OpeningStockItem::query()
                ->where('business_id', $openingStock->business_id)
                ->where('variant_id', $variant->id)
                ->whereHas('openingStock', function ($q) use ($openingStock) {
                    $q->where('warehouse_id', $openingStock->warehouse_id)
                        ->where('status', OpeningStockStatus::Posted->value)
                        ->where('id', '!=', $openingStock->id);
                })
                ->exists();

            if ($duplicatePosted) {
                $errors[] = "Line {$lineNo} ({$variant->sku}): Opening stock has already been posted for this variant and warehouse.";
            }

            if ($item->opening_unit_cost === null) {
                $warnings[] = "Line {$lineNo} ({$variant->sku}): Acquisition cost is marked as unknown.";
            }
        }

        return [
            'valid' => empty($errors),
            'errors' => $errors,
            'warnings' => $warnings,
        ];
    }

    public function post(OpeningStock $openingStock, int $actorId, ?string $idempotencyKey = null): OpeningStock
    {
        $key = $idempotencyKey ?: ('os-post-'.$openingStock->id.'-v'.$openingStock->version);

        return DB::transaction(function () use ($openingStock, $actorId, $key) {
            $locked = OpeningStock::query()
                ->where('business_id', $openingStock->business_id)
                ->lockForUpdate()
                ->findOrFail($openingStock->id);

            if ($locked->status === OpeningStockStatus::Posted) {
                if ($locked->idempotency_key === $key) {
                    return $locked->load(['warehouse', 'items.variant.product', 'items.baseUnit']);
                }
                throw new InvalidInventoryOperationException('This opening stock document has already been posted.');
            }

            if ($locked->status !== OpeningStockStatus::Draft) {
                throw new InvalidInventoryOperationException('Only draft opening stock documents can be posted.');
            }

            $validation = $this->validateDocument($locked);
            if (! $validation['valid']) {
                throw new InvalidInventoryOperationException(implode(' ', $validation['errors']));
            }

            $groupId = (string) Str::uuid();
            $commands = [];

            foreach ($locked->items as $item) {
                $unitId = $item->variantUnit?->unit_id ?? $item->base_unit_id;
                $commands[] = new StockMovementCommand(
                    businessId: $locked->business_id,
                    actorId: $actorId,
                    variantId: $item->variant_id,
                    warehouseId: $locked->warehouse_id,
                    movementType: StockMovementType::OpeningStock,
                    quantity: (string) $item->quantity,
                    unitId: $unitId,
                    sourceType: 'opening_stock',
                    sourceId: $locked->id,
                    idempotencyKey: "{$key}:item:{$item->id}",
                    sourceLineId: $item->id,
                    movementGroupId: $groupId,
                    notes: $item->notes ?: "Opening stock {$locked->reference_number}",
                );
            }

            $results = $this->inventoryService->postMovementGroup($commands);

            foreach ($locked->items as $index => $item) {
                if (isset($results[$index]['movement'])) {
                    $item->update([
                        'stock_movement_id' => $results[$index]['movement']->id,
                    ]);
                }
            }

            $locked->update([
                'status' => OpeningStockStatus::Posted,
                'movement_group_id' => $groupId,
                'idempotency_key' => $key,
                'posted_by' => $actorId,
                'posted_at' => now(),
                'updated_by' => $actorId,
                'version' => $locked->version + 1,
            ]);

            return $locked->load(['warehouse', 'items.variant.product', 'items.baseUnit']);
        });
    }

    public function cancelDraft(OpeningStock $openingStock, int $actorId): OpeningStock
    {
        if ($openingStock->status !== OpeningStockStatus::Draft) {
            throw new InvalidInventoryOperationException('Only draft opening stock documents can be cancelled.');
        }

        $openingStock->update([
            'status' => OpeningStockStatus::Cancelled,
            'cancelled_by' => $actorId,
            'cancelled_at' => now(),
            'updated_by' => $actorId,
            'version' => $openingStock->version + 1,
        ]);

        return $openingStock;
    }

    public function reverse(OpeningStock $openingStock, int $actorId, string $reason): OpeningStock
    {
        if (trim($reason) === '') {
            throw new InvalidInventoryOperationException('A reversal reason is required.');
        }

        return DB::transaction(function () use ($openingStock, $actorId, $reason) {
            $locked = OpeningStock::query()
                ->where('business_id', $openingStock->business_id)
                ->lockForUpdate()
                ->findOrFail($openingStock->id);

            if ($locked->status !== OpeningStockStatus::Posted) {
                throw new InvalidInventoryOperationException('Only posted opening stock documents can be reversed.');
            }

            $locked->load('items');
            $reversalGroupId = (string) Str::uuid();
            $commands = [];

            foreach ($locked->items as $item) {
                $unitId = $item->variantUnit?->unit_id ?? $item->base_unit_id;
                $commands[] = new StockMovementCommand(
                    businessId: $locked->business_id,
                    actorId: $actorId,
                    variantId: $item->variant_id,
                    warehouseId: $locked->warehouse_id,
                    movementType: StockMovementType::AdjustmentOut,
                    quantity: (string) $item->quantity,
                    unitId: $unitId,
                    sourceType: 'opening_stock_reversal',
                    sourceId: $locked->id,
                    idempotencyKey: "os-rev-{$locked->id}-item-{$item->id}-v{$locked->version}",
                    sourceLineId: $item->id,
                    movementGroupId: $reversalGroupId,
                    notes: "Reversal of {$locked->reference_number}: {$reason}",
                );
            }

            $this->inventoryService->postMovementGroup($commands);

            $locked->update([
                'status' => OpeningStockStatus::Reversed,
                'reversal_reason' => $reason,
                'reversed_by' => $actorId,
                'reversed_at' => now(),
                'updated_by' => $actorId,
                'version' => $locked->version + 1,
            ]);

            return $locked->load(['warehouse', 'items.variant.product', 'items.baseUnit']);
        });
    }

    /**
     * @param  array<int, array<string, mixed>>  $items
     */
    protected function syncItems(OpeningStock $openingStock, int $businessId, array $items): void
    {
        foreach ($items as $itemData) {
            $variant = ProductVariant::query()
                ->where('business_id', $businessId)
                ->findOrFail((int) $itemData['variant_id']);

            $variantUnitId = isset($itemData['variant_unit_id']) && $itemData['variant_unit_id'] !== ''
                ? (int) $itemData['variant_unit_id']
                : null;

            $numerator = '1.000000';
            $denominator = '1.000000';

            if ($variantUnitId !== null) {
                $variantUnit = VariantUnit::query()
                    ->where('business_id', $businessId)
                    ->where('variant_id', $variant->id)
                    ->findOrFail($variantUnitId);

                $numerator = number_format((float) $variantUnit->conversion_factor, self::SCALE, '.', '');
            }

            $quantity = number_format((float) $itemData['quantity'], self::SCALE, '.', '');
            $baseQuantity = bcmul($quantity, bcdiv($numerator, $denominator, 12), self::SCALE);

            $unitCost = isset($itemData['opening_unit_cost']) && $itemData['opening_unit_cost'] !== '' && $itemData['opening_unit_cost'] !== null
                ? number_format((float) $itemData['opening_unit_cost'], self::SCALE, '.', '')
                : null;

            $baseUnitCost = null;
            $totalCost = null;

            if ($unitCost !== null) {
                $factor = bcdiv($numerator, $denominator, 12);
                $baseUnitCost = bccomp($factor, '0', 12) > 0
                    ? bcdiv($unitCost, $factor, self::SCALE)
                    : $unitCost;
                $totalCost = bcmul($quantity, $unitCost, self::SCALE);
            }

            OpeningStockItem::create([
                'business_id' => $businessId,
                'opening_stock_id' => $openingStock->id,
                'variant_id' => $variant->id,
                'variant_unit_id' => $variantUnitId,
                'quantity' => $quantity,
                'conversion_numerator' => $numerator,
                'conversion_denominator' => $denominator,
                'base_unit_id' => $variant->base_unit_id,
                'base_quantity' => $baseQuantity,
                'opening_unit_cost' => $unitCost,
                'opening_base_unit_cost' => $baseUnitCost,
                'opening_total_cost' => $totalCost,
                'notes' => $itemData['notes'] ?? null,
            ]);
        }
    }
}
