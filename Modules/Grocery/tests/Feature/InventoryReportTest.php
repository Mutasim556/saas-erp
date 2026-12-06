<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Tests\TestCase;

class InventoryReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_inventory_report_routes(): void
    {
        $this->get('/grocery/reports/inventory')->assertRedirect('/login');
        $this->get('/grocery/reports/inventory/stock-position')->assertRedirect('/login');
        $this->get('/grocery/reports/inventory/preview')->assertRedirect('/login');
        $this->get('/grocery/reports/inventory/export')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_all_inventory_report_tabs_and_exports(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Inventory Report Test Mart',
            'slug' => 'inventory-report-test-mart',
            'code' => 'IRTM-1',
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

        $tabs = [
            '/grocery/reports/inventory',
            '/grocery/reports/inventory/stock-position',
            '/grocery/reports/inventory/movements',
            '/grocery/reports/inventory/valuation',
            '/grocery/reports/inventory/aging',
            '/grocery/reports/inventory/turnover',
            '/grocery/reports/inventory/warehouses',
            '/grocery/reports/inventory/risks',
            '/grocery/reports/inventory/losses',
            '/grocery/reports/inventory/reconciliation',
        ];

        foreach ($tabs as $url) {
            $this->actingAs($owner)
                ->withSession(['current_business_id' => $business->id])
                ->get($url)
                ->assertOk();
        }

        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/inventory/preview')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/inventory/export?format=csv')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/inventory/export?format=pdf')->assertOk();
    }
}
