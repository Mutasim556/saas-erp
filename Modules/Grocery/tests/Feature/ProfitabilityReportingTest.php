<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Tests\TestCase;

class ProfitabilityReportingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_profitability_routes(): void
    {
        $this->get('/grocery/profitability')->assertRedirect('/login');
        $this->get('/grocery/profitability/products')->assertRedirect('/login');
        $this->get('/grocery/profitability/pdf')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_profitability_workspace_export_and_pdf(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Profitability Test Mart',
            'slug' => 'profitability-test-mart',
            'code' => 'PTM-1',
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
            'slug' => 'main-shop',
            'code' => 'MS-1',
            'status' => 'active',
            'is_primary' => true,
            'created_by' => $owner->id,
        ]);

        Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-1',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $this->actingAs($owner)->withSession(['active_business_id' => $business->id]);

        $this->get('/grocery/profitability')->assertOk();
        $this->get('/grocery/profitability/products')->assertOk();
        $this->get('/grocery/profitability/categories')->assertOk();
        $this->get('/grocery/profitability/shops')->assertOk();
        $this->get('/grocery/profitability/margins')->assertOk();
        $this->get('/grocery/profitability/discounts')->assertOk();
        $this->get('/grocery/profitability/returns')->assertOk();
        $this->get('/grocery/profitability/reports')->assertOk();
        $this->get('/grocery/profitability/settings')->assertOk();
        $this->get('/grocery/profitability/export')->assertOk();
        $this->get('/grocery/profitability/pdf')->assertOk();
    }
}
