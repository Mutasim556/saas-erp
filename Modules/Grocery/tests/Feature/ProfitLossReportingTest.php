<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Tests\TestCase;

class ProfitLossReportingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_profit_loss_routes(): void
    {
        $this->get('/grocery/profit-loss')->assertRedirect('/login');
        $this->get('/grocery/profit-loss/statement')->assertRedirect('/login');
        $this->get('/grocery/profit-loss/pdf')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_profit_loss_workspace_export_and_pdf(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Profit Loss Test Mart',
            'slug' => 'profit-loss-test-mart',
            'code' => 'PLM-1',
            'status' => 'active',
            'currency' => 'BDT',
            'timezone' => 'Asia/Dhaka',
            'created_by' => $owner->id,
        ]);

        BusinessUser::create([
            'business_id' => $business->id,
            'user_id' => $owner->id,
            'role' => 'owner',
            'status' => 'active',
            'joined_at' => now(),
        ]);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-pl',
            'code' => 'MS-PL',
            'status' => 'active',
            'is_primary' => true,
            'created_by' => $owner->id,
        ]);

        Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-PL',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $this->actingAs($owner)->withSession(['active_business_id' => $business->id]);

        $this->get('/grocery/profit-loss')->assertOk();
        $this->get('/grocery/profit-loss/statement')->assertOk();
        $this->get('/grocery/profit-loss/expenses')->assertOk();
        $this->get('/grocery/profit-loss/other-income-expenses')->assertOk();
        $this->get('/grocery/profit-loss/inventory-losses')->assertOk();
        $this->get('/grocery/profit-loss/shops')->assertOk();
        $this->get('/grocery/profit-loss/comparison')->assertOk();
        $this->get('/grocery/profit-loss/reports')->assertOk();
        $this->get('/grocery/profit-loss/reconciliation')->assertOk();
        $this->get('/grocery/profit-loss/settings')->assertOk();
        $this->get('/grocery/profit-loss/export')->assertOk();
        $this->get('/grocery/profit-loss/pdf')->assertOk();
    }
}
