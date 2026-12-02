<?php

namespace Modules\Grocery\Policies;

use App\Models\User;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\CustomerOpeningBalance;

class CustomerOpeningBalancePolicy
{
    public function viewAny(User $user, ?Business $business = null): bool
    {
        $business ??= app(BusinessContextService::class)->resolve(request());

        return $business ? $this->isActiveMember($user, $business) : false;
    }

    public function view(User $user, CustomerOpeningBalance $openingBalance): bool
    {
        return $this->isActiveMember($user, $openingBalance->business);
    }

    public function create(User $user, ?Business $business = null): bool
    {
        $business ??= app(BusinessContextService::class)->resolve(request());

        return $business ? $this->isActiveOwner($user, $business) : false;
    }

    public function update(User $user, CustomerOpeningBalance $openingBalance): bool
    {
        return $this->isActiveOwner($user, $openingBalance->business);
    }

    public function post(User $user, CustomerOpeningBalance $openingBalance): bool
    {
        return $this->isActiveOwner($user, $openingBalance->business);
    }

    public function reverse(User $user, CustomerOpeningBalance $openingBalance): bool
    {
        return $this->isActiveOwner($user, $openingBalance->business);
    }

    private function isActiveMember(User $user, Business $business): bool
    {
        return $business->memberships()
            ->where('user_id', $user->id)
            ->where('status', MembershipStatus::Active->value)
            ->exists();
    }

    private function isActiveOwner(User $user, Business $business): bool
    {
        return $business->memberships()
            ->where('user_id', $user->id)
            ->where('status', MembershipStatus::Active->value)
            ->where('role', BusinessRole::Owner->value)
            ->exists();
    }
}
