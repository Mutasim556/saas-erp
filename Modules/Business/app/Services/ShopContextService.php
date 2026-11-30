<?php

namespace Modules\Business\Services;

use App\Models\User;
use Illuminate\Http\Request;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;

class ShopContextService
{
    public const SESSION_KEY = 'active_shop_id';

    public function __construct(
        private readonly BusinessContextService $businessContext,
    ) {}

    public function resolve(Request $request): ?Shop
    {
        $user = $request->user();
        $business = $this->businessContext->resolve($request);

        if (! $user || ! $business) {
            return null;
        }

        $sessionShopId = $request->session()->get(self::SESSION_KEY);
        if ($sessionShopId) {
            $shop = $this->findAuthorizedActiveShop($user, $business, (int) $sessionShopId);
            if ($shop) {
                return $shop;
            }
            $request->session()->forget(self::SESSION_KEY);
        }

        $primary = $business->primaryShop();
        if ($primary) {
            $request->session()->put(self::SESSION_KEY, $primary->id);

            return $primary;
        }

        $firstActive = $business->shops()->active()->orderBy('id')->first();
        if ($firstActive) {
            $request->session()->put(self::SESSION_KEY, $firstActive->id);

            return $firstActive;
        }

        return null;
    }

    public function switchTo(Request $request, Business $business, Shop $shop): bool
    {
        $user = $request->user();
        if (! $user) {
            return false;
        }

        $authorized = $this->findAuthorizedActiveShop($user, $business, $shop->id);
        if (! $authorized) {
            return false;
        }

        $request->session()->put(self::SESSION_KEY, $authorized->id);

        return true;
    }

    public function clear(Request $request): void
    {
        $request->session()->forget(self::SESSION_KEY);
    }

    public function findAuthorizedActiveShop(User $user, Business $business, int $shopId): ?Shop
    {
        if (! $this->businessContext->findAuthorizedActiveBusiness($user, $business->id)) {
            return null;
        }

        return $business->shops()
            ->where('id', $shopId)
            ->where('status', ShopStatus::Active->value)
            ->first();
    }
}
