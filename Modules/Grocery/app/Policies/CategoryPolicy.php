<?php

namespace Modules\Grocery\Policies;

use App\Models\User;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Category;

class CategoryPolicy
{
    public function viewAny(User $user, Business $business): bool
    {
        return $this->isActiveMember($user, $business);
    }

    public function view(User $user, Category $category): bool
    {
        return $this->isActiveMember($user, $category->business);
    }

    public function create(User $user, Business $business): bool
    {
        return $this->isActiveOwner($user, $business);
    }

    public function update(User $user, Category $category): bool
    {
        return $this->isActiveOwner($user, $category->business);
    }

    public function updateStatus(User $user, Category $category): bool
    {
        return $this->isActiveOwner($user, $category->business);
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
