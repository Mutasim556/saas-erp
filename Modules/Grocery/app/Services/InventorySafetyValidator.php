<?php

namespace Modules\Grocery\Services;

use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\InventoryRejectionAudit;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;

class InventorySafetyValidator
{
    public const SCALE = 6;

    public function __construct(
        protected ExpiryTrackingService $expiryService,
    ) {}

    /**
     * Advisory read-only stock validation (does not reserve or mutate stock).
     *
     * @return array{valid: bool, error_code: string|null, message: string, physical_quantity: string, eligible_quantity: string, requested_quantity: string}
     */
    public function validateAdvisory(
        int $businessId,
        int $variantId,
        int $warehouseId,
        string $requestedBaseQuantity,
        ?int $batchId = null,
    ): array {
        if (! is_numeric($requestedBaseQuantity) || bccomp($requestedBaseQuantity, '0', self::SCALE) <= 0) {
            return [
                'valid' => false,
                'error_code' => 'INVALID_STOCK_QUANTITY',
                'message' => 'Requested quantity must be greater than zero.',
                'physical_quantity' => '0.000000',
                'eligible_quantity' => '0.000000',
                'requested_quantity' => '0.000000',
            ];
        }

        $variant = ProductVariant::query()->where('business_id', $businessId)->find($variantId);
        if (! $variant) {
            return [
                'valid' => false,
                'error_code' => 'VARIANT_ACCESS_DENIED',
                'message' => 'Product variant does not belong to this business.',
                'physical_quantity' => '0.000000',
                'eligible_quantity' => '0.000000',
                'requested_quantity' => $requestedBaseQuantity,
            ];
        }

        $warehouse = Warehouse::query()->where('business_id', $businessId)->find($warehouseId);
        if (! $warehouse) {
            return [
                'valid' => false,
                'error_code' => 'WAREHOUSE_ACCESS_DENIED',
                'message' => 'Warehouse does not belong to this business.',
                'physical_quantity' => '0.000000',
                'eligible_quantity' => '0.000000',
                'requested_quantity' => $requestedBaseQuantity,
            ];
        }

        $physical = (string) (StockBalance::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->value('quantity_on_hand') ?? '0.000000');

        if (bccomp($physical, $requestedBaseQuantity, self::SCALE) < 0) {
            return [
                'valid' => false,
                'error_code' => 'INSUFFICIENT_PHYSICAL_STOCK',
                'message' => "Insufficient physical stock in {$warehouse->name} (available: {$physical}, requested: {$requestedBaseQuantity}).",
                'physical_quantity' => $physical,
                'eligible_quantity' => $physical,
                'requested_quantity' => $requestedBaseQuantity,
            ];
        }

        $today = $this->expiryService->getBusinessToday($businessId);

        if ($batchId !== null) {
            $batch = Batch::query()->where('business_id', $businessId)->where('variant_id', $variantId)->find($batchId);
            if (! $batch) {
                return [
                    'valid' => false,
                    'error_code' => 'BATCH_ACCESS_DENIED',
                    'message' => 'Selected batch does not belong to this variant or business.',
                    'physical_quantity' => $physical,
                    'eligible_quantity' => '0.000000',
                    'requested_quantity' => $requestedBaseQuantity,
                ];
            }

            if ($batch->status !== BatchStatus::Active) {
                return [
                    'valid' => false,
                    'error_code' => 'BATCH_BLOCKED',
                    'message' => "Batch {$batch->batch_code} is {$batch->status->value} and ineligible for ordinary consumption.",
                    'physical_quantity' => $physical,
                    'eligible_quantity' => '0.000000',
                    'requested_quantity' => $requestedBaseQuantity,
                ];
            }

            $eval = $this->expiryService->evaluateBatch($batch, $today);
            if (! $eval['is_eligible_for_sale']) {
                return [
                    'valid' => false,
                    'error_code' => 'BATCH_EXPIRED',
                    'message' => "Batch {$batch->batch_code} is ineligible due to expiry policy ({$eval['status']->label()}).",
                    'physical_quantity' => $physical,
                    'eligible_quantity' => '0.000000',
                    'requested_quantity' => $requestedBaseQuantity,
                ];
            }

            $batchQty = (string) (BatchStockBalance::query()
                ->where('business_id', $businessId)
                ->where('batch_id', $batchId)
                ->where('warehouse_id', $warehouseId)
                ->value('quantity_on_hand') ?? '0.000000');

            if (bccomp($batchQty, $requestedBaseQuantity, self::SCALE) < 0) {
                return [
                    'valid' => false,
                    'error_code' => 'INSUFFICIENT_BATCH_STOCK',
                    'message' => "Insufficient stock in batch {$batch->batch_code} (available: {$batchQty}, requested: {$requestedBaseQuantity}).",
                    'physical_quantity' => $physical,
                    'eligible_quantity' => $batchQty,
                    'requested_quantity' => $requestedBaseQuantity,
                ];
            }

            return [
                'valid' => true,
                'error_code' => null,
                'message' => 'Advisory validation passed (stock is not reserved).',
                'physical_quantity' => $physical,
                'eligible_quantity' => $batchQty,
                'requested_quantity' => $requestedBaseQuantity,
            ];
        }

        // Union of restricted batch quantities
        $batchBalances = BatchStockBalance::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->where('quantity_on_hand', '>', 0)
            ->with('batch')
            ->get();

        $restricted = '0.000000';
        foreach ($batchBalances as $bb) {
            if (! $bb->batch) {
                continue;
            }
            $eval = $this->expiryService->evaluateBatch($bb->batch, $today);
            if ($bb->batch->status !== BatchStatus::Active || ! $eval['is_eligible_for_sale']) {
                $restricted = bcadd($restricted, (string) $bb->quantity_on_hand, self::SCALE);
            }
        }

        $eligible = bccomp($physical, $restricted, self::SCALE) >= 0
            ? bcsub($physical, $restricted, self::SCALE)
            : '0.000000';

        if (bccomp($eligible, $requestedBaseQuantity, self::SCALE) < 0) {
            return [
                'valid' => false,
                'error_code' => 'INSUFFICIENT_ELIGIBLE_STOCK',
                'message' => "Insufficient eligible stock in {$warehouse->name} (eligible: {$eligible}, physical: {$physical}, requested: {$requestedBaseQuantity}).",
                'physical_quantity' => $physical,
                'eligible_quantity' => $eligible,
                'requested_quantity' => $requestedBaseQuantity,
            ];
        }

        return [
            'valid' => true,
            'error_code' => null,
            'message' => 'Advisory validation passed (stock is not reserved).',
            'physical_quantity' => $physical,
            'eligible_quantity' => $eligible,
            'requested_quantity' => $requestedBaseQuantity,
        ];
    }

    public function recordRejection(
        int $businessId,
        ?int $actorId,
        ?int $warehouseId,
        ?int $variantId,
        string $operationType,
        string $requestedQuantity,
        string $errorCode,
        string $reason,
        ?string $sourceReference = null,
    ): InventoryRejectionAudit {
        return InventoryRejectionAudit::create([
            'business_id' => $businessId,
            'actor_id' => $actorId,
            'warehouse_id' => $warehouseId,
            'variant_id' => $variantId,
            'operation_type' => $operationType,
            'requested_quantity' => $requestedQuantity,
            'error_code' => $errorCode,
            'rejection_reason' => $reason,
            'source_reference' => $sourceReference,
        ]);
    }
}
