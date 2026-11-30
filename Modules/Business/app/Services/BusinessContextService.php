<?php

namespace Modules\Business\Services;

use App\Models\User;
use Illuminate\Http\Request;
use Modules\Business\Enums\BusinessStatus;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;

class BusinessContextService
{
    public const SESSION_KEY = 'active_business_id';

    public function resolve(Request $request): ?Business
    {
        $user = $request->user();
        if (! $user) {
            return null;
        }

        $sessionBusinessId = $request->session()->get(self::SESSION_KEY);

        if ($sessionBusinessId) {
            $business = $this->findAuthorizedActiveBusiness($user, (int) $sessionBusinessId);
            if ($business) {
                return $business;
            }
            $request->session()->forget(self::SESSION_KEY);
        }

        $activeBusinesses = $user->activeBusinesses()
            ->where('businesses.status', BusinessStatus::Active->value)
            ->orderBy('businesses.id')
            ->get();

        if ($activeBusinesses->count() === 1) {
            $business = $activeBusinesses->first();
            $request->session()->put(self::SESSION_KEY, $business->id);

            return $business;
        }

        return null;
    }

    public function switchTo(Request $request, Business $business): bool
    {
        $user = $request->user();
        if (! $user) {
            return false;
        }

        $authorized = $this->findAuthorizedActiveBusiness($user, $business->id);
        if (! $authorized) {
            return false;
        }

        $request->session()->put(self::SESSION_KEY, $authorized->id);
        $request->session()->forget('active_shop_id');

        return true;
    }

    public function clear(Request $request): void
    {
        $request->session()->forget([self::SESSION_KEY, 'active_shop_id']);
    }

    public function findAuthorizedActiveBusiness(User $user, int $businessId): ?Business
    {
        return $user->businesses()
            ->where('businesses.id', $businessId)
            ->where('businesses.status', BusinessStatus::Active->value)
            ->wherePivot('status', MembershipStatus::Active->value)
            ->first();
    }
}
