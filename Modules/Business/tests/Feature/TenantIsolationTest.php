<?php

namespace Modules\Business\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Business\Actions\CreateShopAction;
use Modules\Business\Actions\CreateWarehouseAction;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\BusinessStatus;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Enums\WarehouseStatus;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\BusinessUser;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Business\Services\WarehouseContextService;
use Tests\TestCase;

class TenantIsolationTest extends TestCase
{
    use RefreshDatabase;

    public function test_cross_tenant_isolation_for_businesses_shops_and_warehouses(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($userA, ['name' => 'Business A']);
        $bizB = app(CreateBusinessAction::class)->execute($userB, ['name' => 'Business B']);

        $shopB = app(CreateShopAction::class)->execute($userB, $bizB, ['name' => 'Shop B']);
        $whB = app(CreateWarehouseAction::class)->execute($userB, $bizB, [
            'shop_id' => $shopB->id,
            'name' => 'Warehouse B',
            'type' => WarehouseType::SalesFloor->value,
        ]);

        // User A cannot view, edit, or switch to Business B
        $this->actingAs($userA)->get(route('business.show', $bizB))->assertForbidden();
        $this->actingAs($userA)->get(route('business.edit', $bizB))->assertForbidden();
        $this->actingAs($userA)->post(route('business.switch', $bizB))->assertForbidden();

        // User A (in Business A context) cannot view, edit, or switch to Business B's shop
        $this->actingAs($userA)->withSession(['active_business_id' => $bizA->id])
            ->get(route('business.shops.show', $shopB))->assertForbidden();
        $this->actingAs($userA)->withSession(['active_business_id' => $bizA->id])
            ->get(route('business.shops.edit', $shopB))->assertForbidden();
        $this->actingAs($userA)->withSession(['active_business_id' => $bizA->id])
            ->post(route('business.shops.switch', $shopB))->assertForbidden();

        // User A cannot view, edit, or update Business B's warehouse
        $this->actingAs($userA)->withSession(['active_business_id' => $bizA->id])
            ->get(route('business.warehouses.show', $whB))->assertForbidden();
        $this->actingAs($userA)->withSession(['active_business_id' => $bizA->id])
            ->get(route('business.warehouses.edit', $whB))->assertForbidden();
    }

    public function test_inactive_membership_and_archived_business_deny_access(): void
    {
        $user = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($user, ['name' => 'Test Biz']);

        // Inactive membership
        BusinessUser::where('business_id', $biz->id)->where('user_id', $user->id)
            ->update(['status' => MembershipStatus::Inactive->value]);

        $this->actingAs($user)->withSession(['active_business_id' => $biz->id])
            ->get(route('grocery.dashboard'))
            ->assertRedirect(route('business.onboarding'));

        // Restore membership, archive business
        BusinessUser::where('business_id', $biz->id)->where('user_id', $user->id)
            ->update(['status' => MembershipStatus::Active->value]);
        $biz->update(['status' => BusinessStatus::Archived]);

        $this->actingAs($user)->withSession(['active_business_id' => $biz->id])
            ->get(route('grocery.dashboard'))
            ->assertRedirect(route('business.onboarding'));
    }

    public function test_regular_member_cannot_create_or_edit_shops_and_warehouses(): void
    {
        $owner = User::factory()->create();
        $member = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Owner Biz']);

        BusinessUser::create([
            'business_id' => $biz->id,
            'user_id' => $member->id,
            'role' => BusinessRole::Member,
            'status' => MembershipStatus::Active,
            'joined_at' => now(),
        ]);

        $this->actingAs($member)->withSession(['active_business_id' => $biz->id])
            ->get(route('business.shops.create'))
            ->assertForbidden();

        $this->actingAs($member)->withSession(['active_business_id' => $biz->id])
            ->get(route('business.warehouses.create'))
            ->assertForbidden();
    }

    public function test_stale_browser_tab_context_is_rejected(): void
    {
        $user = User::factory()->create();
        $bizA = app(CreateBusinessAction::class)->execute($user, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($user, ['name' => 'Biz B']);

        // Session is on Biz B, but form submits context_business_id = Biz A
        $this->actingAs($user)
            ->withSession(['active_business_id' => $bizB->id])
            ->post(route('business.shops.store'), [
                'context_business_id' => $bizA->id,
                'name' => 'Stale Tab Shop',
                'type' => 'retail',
            ])
            ->assertSessionHasErrors('context_business_id');

        $this->assertDatabaseMissing('shops', ['name' => 'Stale Tab Shop']);
    }

    public function test_warehouse_attached_to_inactive_shop_is_not_resolvable_by_context_service(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Biz']);
        $shop = app(CreateShopAction::class)->execute($owner, $biz, ['name' => 'Shop']);
        $wh = app(CreateWarehouseAction::class)->execute($owner, $biz, [
            'shop_id' => $shop->id,
            'name' => 'WH',
            'type' => WarehouseType::SalesFloor->value,
        ]);

        $shop->update(['status' => ShopStatus::Inactive]);

        $resolved = app(WarehouseContextService::class)->resolveForBusiness($owner, $biz, $wh->id);
        $this->assertNull($resolved);
    }
}
