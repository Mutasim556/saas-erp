<?php

namespace Modules\Business\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Business\Actions\CreateShopAction;
use Modules\Business\Actions\CreateWarehouseAction;
use Modules\Business\Enums\WarehouseStatus;
use Modules\Business\Enums\WarehouseType;
use Tests\TestCase;

class WarehouseManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_warehouse_routes(): void
    {
        $this->get(route('business.warehouses.index'))->assertRedirect(route('login'));
        $this->get(route('business.warehouses.create'))->assertRedirect(route('login'));
    }

    public function test_owner_can_create_shop_and_independent_warehouses(): void
    {
        $owner = User::factory()->create();
        $business = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);
        $shop = app(CreateShopAction::class)->execute($owner, $business, ['name' => 'Main Shop']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('business.warehouses.store'), [
                'shop_id' => $shop->id,
                'name' => 'Main Sales Floor',
                'type' => WarehouseType::SalesFloor->value,
            ])
            ->assertRedirect();

        $shopWh = $business->warehouses()->where('name', 'Main Sales Floor')->firstOrFail();
        $this->assertTrue($shopWh->is_default);
        $this->assertTrue($shopWh->is_sellable);
        $this->assertSame('WH-001', $shopWh->code);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('business.warehouses.store'), [
                'shop_id' => null,
                'name' => 'Central Godown',
                'type' => WarehouseType::CentralWarehouse->value,
            ])
            ->assertRedirect();

        $indWh = $business->warehouses()->where('name', 'Central Godown')->firstOrFail();
        $this->assertNull($indWh->shop_id);
        $this->assertFalse($indWh->is_default);
    }

    public function test_quarantine_warehouse_is_non_sellable_and_cannot_be_default(): void
    {
        $owner = User::factory()->create();
        $business = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);
        $shop = app(CreateShopAction::class)->execute($owner, $business, ['name' => 'Main Shop']);

        $quarantine = app(CreateWarehouseAction::class)->execute($owner, $business, [
            'shop_id' => $shop->id,
            'name' => 'Quarantine Zone',
            'type' => WarehouseType::Quarantine->value,
            'is_default' => true,
        ]);

        $this->assertFalse($quarantine->is_sellable);
        $this->assertFalse($quarantine->is_default);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('business.warehouses.default', $quarantine))
            ->assertForbidden();
    }

    public function test_cross_business_shop_id_and_warehouse_access_are_rejected(): void
    {
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($ownerA, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($ownerB, ['name' => 'Biz B']);

        $shopA = app(CreateShopAction::class)->execute($ownerA, $bizA, ['name' => 'Shop A']);
        $whA = app(CreateWarehouseAction::class)->execute($ownerA, $bizA, [
            'shop_id' => $shopA->id,
            'name' => 'WH A',
            'type' => WarehouseType::SalesFloor->value,
        ]);

        // Owner B cannot attach a warehouse to Biz A's shop
        $this->actingAs($ownerB)
            ->withSession(['active_business_id' => $bizB->id])
            ->post(route('business.warehouses.store'), [
                'shop_id' => $shopA->id,
                'name' => 'Cross Biz WH',
                'type' => WarehouseType::SalesFloor->value,
            ])
            ->assertSessionHasErrors('shop_id');

        // Owner B cannot view Biz A's warehouse
        $this->actingAs($ownerB)
            ->withSession(['active_business_id' => $bizB->id])
            ->get(route('business.warehouses.show', $whA))
            ->assertForbidden();
    }

    public function test_deactivating_default_warehouse_promotes_next_eligible_shop_warehouse(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Biz']);
        $shop = app(CreateShopAction::class)->execute($owner, $biz, ['name' => 'Shop']);

        $wh1 = app(CreateWarehouseAction::class)->execute($owner, $biz, [
            'shop_id' => $shop->id,
            'name' => 'WH 1',
            'type' => WarehouseType::SalesFloor->value,
        ]);
        $wh2 = app(CreateWarehouseAction::class)->execute($owner, $biz, [
            'shop_id' => $shop->id,
            'name' => 'WH 2',
            'type' => WarehouseType::Backroom->value,
        ]);

        $this->assertTrue($wh1->is_default);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->patch(route('business.warehouses.status', $wh1), ['status' => WarehouseStatus::Inactive->value])
            ->assertRedirect();

        $this->assertFalse($wh1->fresh()->is_default);
        $this->assertTrue($wh2->fresh()->is_default);
    }
}
