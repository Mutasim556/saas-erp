<?php

namespace Modules\Business\Policies;

use App\Models\User;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;

class WarehousePolicy
{
    public function viewAny(User $user, Business $business): bool
    {
        return $this->isActiveMember($user, $business);
    }

    public function view(User $user, Warehouse $warehouse): bool
    {
        return $this->isActiveMember($user, $warehouse->business);
    }

    public function create(User $user, Business $business): bool
    {
        return $this->isActiveOwner($user, $business);
    }

    public function update(User $user, Warehouse $warehouse): bool
    {
        return $this->isActiveOwner($user, $warehouse->business);
    }

    public function updateStatus(User $user, Warehouse $warehouse): bool
    {
        return $this->isActiveOwner($user, $warehouse->business);
    }

    public function setDefault(User $user, Warehouse $warehouse): bool
    {
        return $warehouse->shop_id !== null
            && $warehouse->isActive()
            && $warehouse->is_sellable
            && $this->isActiveOwner($user, $warehouse->business);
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
