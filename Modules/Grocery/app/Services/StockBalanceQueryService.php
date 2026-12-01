<?php

namespace Modules\Grocery\Services;

use InvalidArgumentException;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\StockBalance;

class StockBalanceQueryService
{
    public const SCALE = 6;

    public function __construct(
        protected UnitConversionService $conversionService
    ) {}

    public function exists(int $businessId, int $variantId, int $warehouseId): bool
    {
        return StockBalance::query()
            ->forBusiness($businessId)
            ->where('variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->exists();
    }

    public function getWarehouseBalance(int $businessId, int $variantId, int $warehouseId): ?string
    {
        $warehouse = Warehouse::query()->where('business_id', $businessId)->find($warehouseId);
        if (! $warehouse) {
            throw new InvalidArgumentException('Warehouse does not belong to this business.');
        }

        $balance = StockBalance::query()
            ->forBusiness($businessId)
            ->where('variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->first();

        return $balance ? $this->conversionService->trimDecimal($balance->quantity_on_hand) : null;
    }

    public function getShopAggregateQuantity(int $businessId, int $shopId, int $variantId): string
    {
        $shop = Shop::query()->where('business_id', $businessId)->find($shopId);
        if (! $shop) {
            throw new InvalidArgumentException('Shop does not belong to this business.');
        }

        $warehouseIds = Warehouse::query()
            ->where('business_id', $businessId)
            ->where('shop_id', $shopId)
            ->pluck('id');

        if ($warehouseIds->isEmpty()) {
            return '0';
        }

        $balances = StockBalance::query()
            ->forBusiness($businessId)
            ->where('variant_id', $variantId)
            ->whereIn('warehouse_id', $warehouseIds)
            ->pluck('quantity_on_hand');

        $total = '0';
        foreach ($balances as $qty) {
            $total = bcadd($total, (string) $qty, self::SCALE);
        }

        return $this->conversionService->trimDecimal($total);
    }

    public function getBusinessAggregateQuantity(int $businessId, int $variantId): string
    {
        $balances = StockBalance::query()
            ->forBusiness($businessId)
            ->where('variant_id', $variantId)
            ->pluck('quantity_on_hand');

        $total = '0';
        foreach ($balances as $qty) {
            $total = bcadd($total, (string) $qty, self::SCALE);
        }

        return $this->conversionService->trimDecimal($total);
    }
}
