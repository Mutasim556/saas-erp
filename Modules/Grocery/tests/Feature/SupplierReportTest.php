<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Tests\TestCase;

class SupplierReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_supplier_report_routes(): void
    {
        $this->get('/grocery/reports/suppliers')->assertRedirect('/login');
        $this->get('/grocery/reports/suppliers/performance')->assertRedirect('/login');
        $this->get('/grocery/reports/suppliers/preview')->assertRedirect('/login');
        $this->get('/grocery/reports/suppliers/export')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_all_supplier_report_tabs_and_exports(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Supplier Report Test Mart',
            'slug' => 'supplier-report-test-mart',
            'code' => 'SUPR-1',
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
            '/grocery/reports/suppliers',
            '/grocery/reports/suppliers/performance',
            '/grocery/reports/suppliers/purchase-history',
            '/grocery/reports/suppliers/products-prices',
            '/grocery/reports/suppliers/delivery',
            '/grocery/reports/suppliers/payables-aging',
            '/grocery/reports/suppliers/payments',
            '/grocery/reports/suppliers/advances',
            '/grocery/reports/suppliers/returns',
            '/grocery/reports/suppliers/reconciliation',
        ];

        foreach ($tabs as $url) {
            $this->actingAs($owner)
                ->withSession(['current_business_id' => $business->id])
                ->get($url)
                ->assertOk();
        }

        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/suppliers/preview')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/suppliers/export?format=csv')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/suppliers/export?format=pdf')->assertOk();
    }
}
