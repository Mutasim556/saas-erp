<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Exceptions\Inventory\InsufficientStockException;
use Modules\Grocery\Models\BatchStockBalance;

class BatchSelectionService
{
    public const SCALE = 6;

    /**
     * Select eligible batches for outgoing stock using FIFO or FEFO.
     *
     * @param  string  $strategy  'fifo' | 'fefo'
     * @return array<int, array{batch_id: int, base_quantity: string}>
     */
    public function selectForOutgoing(
        int $businessId,
        int $variantId,
        int $warehouseId,
        string $requiredBaseQuantity,
        string $strategy = 'fefo',
    ): array {
        $query = BatchStockBalance::query()
            ->where('grocery_batch_stock_balances.business_id', $businessId)
            ->where('grocery_batch_stock_balances.variant_id', $variantId)
            ->where('grocery_batch_stock_balances.warehouse_id', $warehouseId)
            ->where('grocery_batch_stock_balances.quantity_on_hand', '>', 0)
            ->join('grocery_batches', 'grocery_batches.id', '=', 'grocery_batch_stock_balances.batch_id')
            ->where('grocery_batches.status', BatchStatus::Active->value)
            ->where(function ($q) {
                $q->whereNull('grocery_batches.expiry_date')
                    ->orWhereDate('grocery_batches.expiry_date', '>=', now()->toDateString());
            })
            ->select('grocery_batch_stock_balances.*');

        if ($strategy === 'fefo') {
            $query->orderByRaw('CASE WHEN grocery_batches.expiry_date IS NULL THEN 1 ELSE 0 END ASC')
                ->orderBy('grocery_batches.expiry_date')
                ->orderBy('grocery_batches.id');
        } else {
            $query->orderBy('grocery_batches.id');
        }

        $balances = $query->get();
        $remaining = $requiredBaseQuantity;
        $allocations = [];

        foreach ($balances as $balance) {
            if (bccomp($remaining, '0', self::SCALE) <= 0) {
                break;
            }

            $available = (string) $balance->quantity_on_hand;
            $take = bccomp($available, $remaining, self::SCALE) >= 0 ? $remaining : $available;

            if (bccomp($take, '0', self::SCALE) > 0) {
                $allocations[] = [
                    'batch_id' => $balance->batch_id,
                    'base_quantity' => $take,
                ];
                $remaining = bcsub($remaining, $take, self::SCALE);
            }
        }

        if (bccomp($remaining, '0', self::SCALE) > 0) {
            throw new InsufficientStockException('Insufficient eligible batch stock for the requested quantity.');
        }

        return $allocations;
    }
}
