<?php

namespace Modules\Business\Policies;

use App\Models\User;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;

class BusinessPolicy
{
    public function view(User $user, Business $business): bool
    {
        return $business->memberships()
            ->where('user_id', $user->id)
            ->where('status', MembershipStatus::Active->value)
            ->exists();
    }

    public function update(User $user, Business $business): bool
    {
        return $business->memberships()
            ->where('user_id', $user->id)
            ->where('role', BusinessRole::Owner->value)
            ->where('status', MembershipStatus::Active->value)
            ->exists();
    }

    public function switch(User $user, Business $business): bool
    {
        return $business->isActive() && $this->view($user, $business);
    }
}
