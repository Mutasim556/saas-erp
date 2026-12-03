<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\SaleInvoiceBatchAllocation;
use Modules\Grocery\Models\SaleInvoiceCostAllocation;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnCostAllocation;
use Modules\Grocery\Models\SalesReturnLine;
use Modules\Grocery\Models\SalesReturnLineCondition;
use Modules\Grocery\Models\SalesReturnRestrictedStockBalance;

class SalesReturnInventoryService
{
    public const SCALE = 6;

    public function __construct(
        protected InventoryService $inventoryService,
        protected InventoryValuationService $valuationService,
        protected ExpiryTrackingService $expiryService,
    ) {}

    /**
     * Restore physical inventory & original acquisition cost inside active DB transaction.
     *
     * @return array{restored_cost_total: string, impaired_cost_total: string, physical_status: string}
     */
    public function restoreForReturn(
        SalesReturn $salesReturn,
        Warehouse $receivingWarehouse,
        User $actor,
        string $idempotencyKey,
    ): array {
        if ($salesReturn->is_without_physical_return) {
            return [
                'restored_cost_total' => '0.000000',
                'impaired_cost_total' => '0.000000',
                'physical_status' => 'no_physical_return',
            ];
        }

        $salesReturn->loadMissing('lines.conditions', 'lines.saleInvoiceLine');
        $today = $this->expiryService->getBusinessToday($salesReturn->business_id);

        $totalRestored = '0.000000';
        $totalImpaired = '0.000000';

        /** @var SalesReturnLine $retLine */
        foreach ($salesReturn->lines as $retLine) {
            /** @var SaleInvoiceLine $invLine */
            $invLine = $retLine->saleInvoiceLine;

            // Resolve original unit acquisition cost from SaleInvoiceCostAllocation (never latest purchase price!)
            $origAllocations = SaleInvoiceCostAllocation::query()
                ->where('business_id', $salesReturn->business_id)
                ->where('sale_invoice_line_id', $invLine->id)
                ->orderBy('id')
                ->get();

            $origQtySum = '0.000000';
            $origCostSum = '0.000000';
            foreach ($origAllocations as $oa) {
                $origQtySum = bcadd($origQtySum, (string) $oa->base_quantity, self::SCALE);
                $origCostSum = bcadd($origCostSum, (string) $oa->allocated_cost, self::SCALE);
            }

            $origUnitCost = bccomp($origQtySum, '0', self::SCALE) > 0
                ? bcdiv($origCostSum, $origQtySum, self::SCALE)
                : (bccomp((string) $invLine->base_quantity, '0', self::SCALE) > 0
                    ? bcdiv((string) ($invLine->allocated_cost_total ?? '0'), (string) $invLine->base_quantity, self::SCALE)
                    : '0.000000');
            $valMethod = $origAllocations->first()?->valuation_method ?? 'weighted_average';
            $origCostLayerId = $origAllocations->first()?->inventory_cost_layer_id;
            $origCostAllocId = $origAllocations->first()?->id;

            // Original batch provenance if any
            $origBatchAlloc = SaleInvoiceBatchAllocation::query()
                ->where('business_id', $salesReturn->business_id)
                ->where('sale_invoice_line_id', $invLine->id)
                ->with('batch')
                ->orderBy('id')
                ->first();

            $lineRestored = '0.000000';
            $lineImpaired = '0.000000';

            /** @var SalesReturnLineCondition $cond */
            foreach ($retLine->conditions as $cond) {
                $condQty = (string) $cond->base_quantity;
                if (bccomp($condQty, '0', self::SCALE) <= 0) {
                    continue;
                }

                $effectiveCond = $cond->condition_type;
                $batchId = $cond->batch_id ?? $origBatchAlloc?->batch_id;

                // Revalidate expiry if returning as saleable with a batch
                if ($effectiveCond === 'saleable' && $batchId) {
                    $batch = $origBatchAlloc?->batch;
                    if ($batch && $batch->expiry_date && $batch->expiry_date->toDateString() < $today) {
                        $effectiveCond = 'expired';
                    }
                }

                $condCost = bcmul($condQty, $origUnitCost, self::SCALE);

                if ($effectiveCond === 'saleable') {
                    // Restore to saleable stock via authoritative InventoryService
                    $movRes = $this->inventoryService->postMovement(new StockMovementCommand(
                        businessId: $salesReturn->business_id,
                        actorId: $actor->id,
                        variantId: $retLine->variant_id,
                        warehouseId: $receivingWarehouse->id,
                        movementType: StockMovementType::SalesReturn,
                        quantity: $condQty,
                        unitId: $retLine->variant?->base_unit_id ?? $invLine->variant?->base_unit_id,
                        sourceType: SalesReturn::class,
                        sourceId: $salesReturn->id,
                        idempotencyKey: "sr-mov-{$idempotencyKey}-{$cond->id}",
                        notes: "Sales Return {$salesReturn->return_number} (Saleable)",
                    ));
                    $mov = $movRes['movement'];

                    // Restore original acquisition cost into InventoryValuationService
                    if (bccomp($condCost, '0', self::SCALE) > 0) {
                        $this->valuationService->recordIncoming(
                            $mov,
                            $condCost,
                            $actor->id,
                            $batchId,
                            "sr-val-{$idempotencyKey}-{$cond->id}",
                        );
                    }

                    // Restore batch stock if provenance is verified & unexpired
                    if ($batchId) {
                        $bsb = BatchStockBalance::query()
                            ->where('business_id', $salesReturn->business_id)
                            ->where('batch_id', $batchId)
                            ->where('warehouse_id', $receivingWarehouse->id)
                            ->lockForUpdate()
                            ->first();
                        if ($bsb) {
                            $bsb->update([
                                'quantity_on_hand' => bcadd((string) $bsb->quantity_on_hand, $condQty, self::SCALE),
                            ]);
                        }
                    }

                    $cond->update([
                        'condition_type' => $effectiveCond,
                        'batch_id' => $batchId,
                        'stock_movement_id' => $mov->id,
                        'restored_cost_amount' => $condCost,
                        'impaired_cost_amount' => '0.000000',
                    ]);

                    SalesReturnCostAllocation::create([
                        'business_id' => $salesReturn->business_id,
                        'sales_return_id' => $salesReturn->id,
                        'sales_return_line_id' => $retLine->id,
                        'sale_invoice_cost_allocation_id' => $origCostAllocId,
                        'inventory_cost_layer_id' => $origCostLayerId,
                        'warehouse_id' => $receivingWarehouse->id,
                        'variant_id' => $retLine->variant_id,
                        'condition_type' => $effectiveCond,
                        'valuation_method' => $valMethod,
                        'base_quantity' => $condQty,
                        'unit_cost' => $origUnitCost,
                        'restored_cost_amount' => $condCost,
                        'impaired_cost_amount' => '0.000000',
                    ]);

                    $lineRestored = bcadd($lineRestored, $condCost, self::SCALE);
                } elseif ($effectiveCond !== 'no_physical_return') {
                    // Restricted bucket (damaged, expired, quarantined, inspection_required) — NEVER increments saleable StockBalance
                    $restricted = SalesReturnRestrictedStockBalance::query()
                        ->where('business_id', $salesReturn->business_id)
                        ->where('variant_id', $retLine->variant_id)
                        ->where('warehouse_id', $receivingWarehouse->id)
                        ->where('condition_type', $effectiveCond)
                        ->where('batch_id', $batchId)
                        ->lockForUpdate()
                        ->first();

                    if ($restricted) {
                        $restricted->update([
                            'quantity' => bcadd((string) $restricted->quantity, $condQty, self::SCALE),
                            'impaired_cost_total' => bcadd((string) $restricted->impaired_cost_total, $condCost, self::SCALE),
                            'last_sales_return_id' => $salesReturn->id,
                        ]);
                    } else {
                        $restricted = SalesReturnRestrictedStockBalance::create([
                            'business_id' => $salesReturn->business_id,
                            'variant_id' => $retLine->variant_id,
                            'warehouse_id' => $receivingWarehouse->id,
                            'batch_id' => $batchId,
                            'condition_type' => $effectiveCond,
                            'quantity' => $condQty,
                            'impaired_cost_total' => $condCost,
                            'last_sales_return_id' => $salesReturn->id,
                        ]);
                    }

                    $cond->update([
                        'condition_type' => $effectiveCond,
                        'batch_id' => $batchId,
                        'restricted_stock_balance_id' => $restricted->id,
                        'restored_cost_amount' => '0.000000',
                        'impaired_cost_amount' => $condCost,
                    ]);

                    SalesReturnCostAllocation::create([
                        'business_id' => $salesReturn->business_id,
                        'sales_return_id' => $salesReturn->id,
                        'sales_return_line_id' => $retLine->id,
                        'sale_invoice_cost_allocation_id' => $origCostAllocId,
                        'inventory_cost_layer_id' => $origCostLayerId,
                        'warehouse_id' => $receivingWarehouse->id,
                        'variant_id' => $retLine->variant_id,
                        'condition_type' => $effectiveCond,
                        'valuation_method' => $valMethod,
                        'base_quantity' => $condQty,
                        'unit_cost' => $origUnitCost,
                        'restored_cost_amount' => '0.000000',
                        'impaired_cost_amount' => $condCost,
                    ]);

                    $lineImpaired = bcadd($lineImpaired, $condCost, self::SCALE);
                }
            }

            $retLine->update([
                'restored_cost_total' => $lineRestored,
                'impaired_cost_total' => $lineImpaired,
            ]);

            $totalRestored = bcadd($totalRestored, $lineRestored, self::SCALE);
            $totalImpaired = bcadd($totalImpaired, $lineImpaired, self::SCALE);
        }

        return [
            'restored_cost_total' => $totalRestored,
            'impaired_cost_total' => $totalImpaired,
            'physical_status' => 'received',
        ];
    }
}
