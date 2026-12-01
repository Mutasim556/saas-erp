<?php

namespace Modules\Grocery\Policies;

use App\Models\User;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Customer;

class CustomerPolicy
{
    public function viewAny(User $user, ?Business $business = null): bool
    {
        $business ??= app(BusinessContextService::class)->resolve(request());

        return $business ? $this->isActiveMember($user, $business) : false;
    }

    public function view(User $user, Customer $customer): bool
    {
        return $this->isActiveMember($user, $customer->business);
    }

    public function viewPersonalData(User $user, ?Business $business = null): bool
    {
        $business ??= app(BusinessContextService::class)->resolve(request());

        return $business ? $this->isActiveOwner($user, $business) : false;
    }

    public function create(User $user, ?Business $business = null): bool
    {
        $business ??= app(BusinessContextService::class)->resolve(request());

        return $business ? $this->isActiveOwner($user, $business) : false;
    }

    public function update(User $user, Customer $customer): bool
    {
        return $this->isActiveOwner($user, $customer->business);
    }

    public function delete(User $user, Customer $customer): bool
    {
        return $this->isActiveOwner($user, $customer->business);
    }

    public function export(User $user, ?Business $business = null): bool
    {
        $business ??= app(BusinessContextService::class)->resolve(request());

        return $business ? $this->isActiveOwner($user, $business) : false;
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
