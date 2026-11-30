<?php

namespace Modules\Business\Services;

use App\Models\User;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Enums\WarehouseStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class WarehouseContextService
{
    public function __construct(
        private readonly BusinessContextService $businessContext,
    ) {}

    public function resolveForBusiness(User $user, Business $business, int $warehouseId): ?Warehouse
    {
        if (! $this->businessContext->findAuthorizedActiveBusiness($user, $business->id)) {
            return null;
        }

        $warehouse = $business->warehouses()
            ->where('id', $warehouseId)
            ->where('status', WarehouseStatus::Active->value)
            ->first();

        if (! $warehouse) {
            return null;
        }

        if ($warehouse->shop_id !== null && $warehouse->shop?->status !== ShopStatus::Active) {
            return null;
        }

        return $warehouse;
    }

    public function resolveDefaultForShop(Shop $shop): ?Warehouse
    {
        if ($shop->status !== ShopStatus::Active) {
            return null;
        }

        return $shop->defaultWarehouse();
    }
}
