<?php

namespace Modules\Grocery\Policies;

use App\Models\User;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Grocery\Models\ProductVariant;

class ProductVariantPolicy
{
    public function view(User $user, ProductVariant $variant): bool
    {
        return $variant->business->memberships()
            ->where('user_id', $user->id)
            ->where('status', MembershipStatus::Active->value)
            ->exists();
    }

    public function update(User $user, ProductVariant $variant): bool
    {
        return $variant->business->memberships()
            ->where('user_id', $user->id)
            ->where('status', MembershipStatus::Active->value)
            ->where('role', BusinessRole::Owner->value)
            ->exists();
    }
}
