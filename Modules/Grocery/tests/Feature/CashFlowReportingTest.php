<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Tests\TestCase;

class CashFlowReportingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_cash_flow_routes(): void
    {
        $this->get('/grocery/cash-flow')->assertRedirect('/login');
        $this->get('/grocery/cash-flow/statement')->assertRedirect('/login');
        $this->get('/grocery/cash-flow/pdf')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_cash_flow_workspace_export_and_pdf(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'CashFlow Test Mart',
            'slug' => 'cashflow-test-mart',
            'code' => 'CFM-1',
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
            'slug' => 'main-shop-cf',
            'code' => 'MS-CF',
            'status' => 'active',
            'is_primary' => true,
            'created_by' => $owner->id,
        ]);

        Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-CF',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $this->actingAs($owner)->withSession(['active_business_id' => $business->id]);

        $this->get('/grocery/cash-flow')->assertOk();
        $this->get('/grocery/cash-flow/statement')->assertOk();
        $this->get('/grocery/cash-flow/inflows')->assertOk();
        $this->get('/grocery/cash-flow/outflows')->assertOk();
        $this->get('/grocery/cash-flow/operating')->assertOk();
        $this->get('/grocery/cash-flow/investing')->assertOk();
        $this->get('/grocery/cash-flow/financing')->assertOk();
        $this->get('/grocery/cash-flow/forecast')->assertOk();
        $this->get('/grocery/cash-flow/profit-comparison')->assertOk();
        $this->get('/grocery/cash-flow/financial-summary')->assertOk();
        $this->get('/grocery/cash-flow/reconciliation')->assertOk();
        $this->get('/grocery/cash-flow/reports')->assertOk();
        $this->get('/grocery/cash-flow/settings')->assertOk();
        $this->get('/grocery/cash-flow/export')->assertOk();
        $this->get('/grocery/cash-flow/pdf')->assertOk();
    }
}
