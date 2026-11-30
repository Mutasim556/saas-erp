<?php

namespace Modules\Business\Policies;

use App\Models\User;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;

class ShopPolicy
{
    public function viewAny(User $user, Business $business): bool
    {
        return $this->isActiveMember($user, $business);
    }

    public function view(User $user, Shop $shop): bool
    {
        return $this->isActiveMember($user, $shop->business);
    }

    public function create(User $user, Business $business): bool
    {
        return $this->isActiveOwner($user, $business);
    }

    public function update(User $user, Shop $shop): bool
    {
        return $this->isActiveOwner($user, $shop->business);
    }

    public function updateStatus(User $user, Shop $shop): bool
    {
        return $this->isActiveOwner($user, $shop->business);
    }

    public function setPrimary(User $user, Shop $shop): bool
    {
        return $shop->isActive() && $this->isActiveOwner($user, $shop->business);
    }

    public function switch(User $user, Shop $shop): bool
    {
        return $shop->isActive() && $this->isActiveMember($user, $shop->business);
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
            ->where('role', BusinessRole::Owner->value)
            ->where('status', MembershipStatus::Active->value)
            ->exists();
    }
}
