<?php

namespace Modules\Business\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Business\Actions\CreateShopAction;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Enums\ShopType;
use Tests\TestCase;

class ShopManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_shop_routes(): void
    {
        $this->get(route('business.shops.index'))->assertRedirect(route('login'));
        $this->get(route('business.shops.create'))->assertRedirect(route('login'));
    }

    public function test_owner_can_create_multiple_shops_and_first_becomes_primary(): void
    {
        $user = User::factory()->create();
        $business = app(CreateBusinessAction::class)->execute($user, ['name' => 'Dhaka Mart']);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('business.shops.store'), [
                'name' => 'Mirpur Branch',
                'type' => ShopType::Retail->value,
                'phone' => '01712345678',
            ])
            ->assertRedirect();

        $first = $business->shops()->where('name', 'Mirpur Branch')->firstOrFail();
        $this->assertTrue($first->is_primary);
        $this->assertSame('SHP-001', $first->code);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('business.shops.store'), [
                'name' => 'Uttara Branch',
                'type' => ShopType::Wholesale->value,
            ])
            ->assertRedirect();

        $second = $business->shops()->where('name', 'Uttara Branch')->firstOrFail();
        $this->assertFalse($second->is_primary);
        $this->assertSame('SHP-002', $second->code);
    }

    public function test_shop_code_is_unique_within_business_but_allowed_across_businesses(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($userA, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($userB, ['name' => 'Biz B']);

        app(CreateShopAction::class)->execute($userA, $bizA, ['name' => 'Shop A1', 'code' => 'MAIN']);
        app(CreateShopAction::class)->execute($userB, $bizB, ['name' => 'Shop B1', 'code' => 'MAIN']);

        $this->actingAs($userA)
            ->withSession(['active_business_id' => $bizA->id])
            ->post(route('business.shops.store'), [
                'name' => 'Shop A2',
                'code' => 'MAIN',
                'type' => ShopType::Retail->value,
            ])
            ->assertSessionHasErrors('code');
    }

    public function test_cross_business_shop_access_is_denied(): void
    {
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($ownerA, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($ownerB, ['name' => 'Biz B']);

        $shopA = app(CreateShopAction::class)->execute($ownerA, $bizA, ['name' => 'Shop A']);

        $this->actingAs($ownerB)
            ->withSession(['active_business_id' => $bizB->id])
            ->get(route('business.shops.show', $shopA))
            ->assertForbidden();

        $this->actingAs($ownerB)
            ->withSession(['active_business_id' => $bizB->id])
            ->post(route('business.shops.switch', $shopA))
            ->assertForbidden();
    }

    public function test_inactive_shop_cannot_be_selected_and_deactivating_primary_promotes_next(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Biz']);

        $shop1 = app(CreateShopAction::class)->execute($owner, $biz, ['name' => 'Shop 1']);
        $shop2 = app(CreateShopAction::class)->execute($owner, $biz, ['name' => 'Shop 2']);

        $this->assertTrue($shop1->is_primary);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id, 'active_shop_id' => $shop1->id])
            ->patch(route('business.shops.status', $shop1), ['status' => ShopStatus::Inactive->value])
            ->assertRedirect();

        $this->assertFalse($shop1->fresh()->is_primary);
        $this->assertTrue($shop2->fresh()->is_primary);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('business.shops.switch', $shop1))
            ->assertForbidden();
    }
}
