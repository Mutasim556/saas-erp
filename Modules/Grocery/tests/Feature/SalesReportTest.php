<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Tests\TestCase;

class SalesReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_sales_report_routes(): void
    {
        $this->get('/grocery/reports/sales')->assertRedirect('/login');
        $this->get('/grocery/reports/sales/register')->assertRedirect('/login');
        $this->get('/grocery/reports/sales/preview')->assertRedirect('/login');
        $this->get('/grocery/reports/sales/export')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_all_sales_report_tabs_and_exports(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Sales Report Test Mart',
            'slug' => 'sales-report-test-mart',
            'code' => 'SRTM-1',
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
            '/grocery/reports/sales',
            '/grocery/reports/sales/register',
            '/grocery/reports/sales/periodic',
            '/grocery/reports/sales/products',
            '/grocery/reports/sales/categories',
            '/grocery/reports/sales/customers',
            '/grocery/reports/sales/locations',
            '/grocery/reports/sales/payments',
            '/grocery/reports/sales/returns-discounts',
            '/grocery/reports/sales/profitability',
        ];

        foreach ($tabs as $url) {
            $this->actingAs($owner)
                ->withSession(['current_business_id' => $business->id])
                ->get($url)
                ->assertOk();
        }

        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/sales/preview')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/sales/export?format=csv')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/sales/export?format=pdf')->assertOk();
    }
}
