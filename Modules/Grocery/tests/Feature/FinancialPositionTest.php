<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Tests\TestCase;

class FinancialPositionTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_financial_position_routes(): void
    {
        $this->get('/grocery/financial-position')->assertRedirect('/login');
        $this->get('/grocery/financial-position/statement')->assertRedirect('/login');
        $this->get('/grocery/financial-position/pdf')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_financial_position_workspace_export_and_pdf(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Position Test Mart',
            'slug' => 'position-test-mart',
            'code' => 'FPM-1',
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
            'slug' => 'main-shop-fp',
            'code' => 'MS-FP',
            'status' => 'active',
            'is_primary' => true,
            'created_by' => $owner->id,
        ]);

        Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-FP',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $this->actingAs($owner)->withSession(['active_business_id' => $business->id]);

        $this->get('/grocery/financial-position')->assertOk();
        $this->get('/grocery/financial-position/assets')->assertOk();
        $this->get('/grocery/financial-position/liabilities')->assertOk();
        $this->get('/grocery/financial-position/working-capital')->assertOk();
        $this->get('/grocery/financial-position/obligations')->assertOk();
        $this->get('/grocery/financial-position/equity')->assertOk();
        $this->get('/grocery/financial-position/statement')->assertOk();
        $this->get('/grocery/financial-position/history')->assertOk();
        $this->get('/grocery/financial-position/reconciliation')->assertOk();
        $this->get('/grocery/financial-position/reports')->assertOk();
        $this->get('/grocery/financial-position/settings')->assertOk();
        $this->get('/grocery/financial-position/export')->assertOk();
        $this->get('/grocery/financial-position/pdf')->assertOk();
    }
}
