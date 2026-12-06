<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Tests\TestCase;

class ExecutiveDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_executive_dashboard_routes(): void
    {
        $this->get('/grocery/dashboard')->assertRedirect('/login');
        $this->get('/grocery/dashboard/pdf')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_executive_dashboard_tabs_and_pdf(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Dashboard Test Mart',
            'slug' => 'dashboard-test-mart',
            'code' => 'DTM-1',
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
            'slug' => 'main-shop-ed',
            'code' => 'MS-ED',
            'status' => 'active',
            'is_primary' => true,
            'created_by' => $owner->id,
        ]);

        Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-ED',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $this->actingAs($owner)->withSession(['active_business_id' => $business->id]);

        $this->get('/grocery/dashboard')->assertOk();
        $this->get('/grocery/dashboard/overview')->assertOk();
        $this->get('/grocery/dashboard/sales')->assertOk();
        $this->get('/grocery/dashboard/inventory')->assertOk();
        $this->get('/grocery/dashboard/finance')->assertOk();
        $this->get('/grocery/dashboard/alerts')->assertOk();
        $this->get('/grocery/dashboard/settings')->assertOk();
        $this->get('/grocery/dashboard/pdf')->assertOk();
    }
}
