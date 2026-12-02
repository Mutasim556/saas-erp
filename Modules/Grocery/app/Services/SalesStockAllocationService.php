<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Exceptions\Inventory\InsufficientStockException;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\SaleInvoiceBatchAllocation;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\StockMovementBatchAllocation;

class SalesStockAllocationService
{
    public const SCALE = 6;

    public function __construct(
        protected ExpiryTrackingService $expiryService,
    ) {}

    /**
     * Allocate and deduct physical batches (FEFO by default for expiry-tracked variants)
     * inside the active transaction, persisting StockMovementBatchAllocation and SaleInvoiceBatchAllocation.
     *
     * @return array<int, SaleInvoiceBatchAllocation>
     */
    public function allocateAndDeductBatches(
        SaleInvoiceLine $line,
        StockMovement $movement,
        string $requiredBaseQty,
        string $strategy = 'fefo',
    ): array {
        $hasBatches = BatchStockBalance::query()
            ->where('business_id', $movement->business_id)
            ->where('variant_id', $movement->variant_id)
            ->where('warehouse_id', $movement->warehouse_id)
            ->where('quantity_on_hand', '>', 0)
            ->exists();

        if (! $hasBatches) {
            return [];
        }

        $businessToday = $this->expiryService->getBusinessToday($movement->business_id)->toDateString();

        $query = BatchStockBalance::query()
            ->where('grocery_batch_stock_balances.business_id', $movement->business_id)
            ->where('grocery_batch_stock_balances.variant_id', $movement->variant_id)
            ->where('grocery_batch_stock_balances.warehouse_id', $movement->warehouse_id)
            ->where('grocery_batch_stock_balances.quantity_on_hand', '>', 0)
            ->join('grocery_batches', 'grocery_batches.id', '=', 'grocery_batch_stock_balances.batch_id')
            ->where('grocery_batches.status', BatchStatus::Active->value)
            ->where(function ($q) use ($businessToday) {
                $q->whereNull('grocery_batches.expiry_date')
                    ->orWhereDate('grocery_batches.expiry_date', '>=', $businessToday);
            })
            ->select(
                'grocery_batch_stock_balances.*',
                'grocery_batches.batch_code as joined_batch_code',
                'grocery_batches.manufacturer_batch_number as joined_lot',
                'grocery_batches.expiry_date as joined_expiry_date',
            );

        if ($strategy === 'fefo') {
            $query->orderByRaw('CASE WHEN grocery_batches.expiry_date IS NULL THEN 1 ELSE 0 END ASC')
                ->orderBy('grocery_batches.expiry_date')
                ->orderBy('grocery_batches.id');
        } else {
            $query->orderBy('grocery_batches.id');
        }

        $balances = $query->lockForUpdate()->get();
        $remaining = $requiredBaseQty;
        $created = [];

        foreach ($balances as $balance) {
            if (bccomp($remaining, '0', self::SCALE) <= 0) {
                break;
            }

            $available = (string) $balance->quantity_on_hand;
            $take = bccomp($available, $remaining, self::SCALE) >= 0 ? $remaining : $available;

            if (bccomp($take, '0', self::SCALE) <= 0) {
                continue;
            }

            $afterBatchQty = bcsub($available, $take, self::SCALE);
            $balance->update([
                'quantity_on_hand' => $afterBatchQty,
            ]);

            $smba = StockMovementBatchAllocation::create([
                'business_id' => $movement->business_id,
                'stock_movement_id' => $movement->id,
                'batch_id' => $balance->batch_id,
                'base_quantity' => $take,
                'base_unit_id' => $movement->base_unit_id,
                'created_at' => now(),
            ]);

            $created[] = SaleInvoiceBatchAllocation::create([
                'business_id' => $movement->business_id,
                'sale_invoice_id' => $line->sale_invoice_id,
                'sale_invoice_line_id' => $line->id,
                'batch_id' => $balance->batch_id,
                'stock_movement_batch_allocation_id' => $smba->id,
                'allocated_base_quantity' => $take,
                'remaining_batch_quantity_after' => $afterBatchQty,
                'expiry_date_snapshot' => $balance->joined_expiry_date,
                'batch_code_snapshot' => $balance->joined_batch_code,
                'manufacturer_lot_snapshot' => $balance->joined_lot,
            ]);

            $remaining = bcsub($remaining, $take, self::SCALE);
        }

        if (bccomp($remaining, '0', self::SCALE) > 0) {
            throw new InsufficientStockException(
                "Insufficient eligible non-expired batch stock during allocation (short by {$remaining})."
            );
        }

        return $created;
    }
}
