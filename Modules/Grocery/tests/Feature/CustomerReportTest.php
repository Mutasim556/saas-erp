<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Tests\TestCase;

class CustomerReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_customer_report_routes(): void
    {
        $this->get('/grocery/reports/customers')->assertRedirect('/login');
        $this->get('/grocery/reports/customers/performance')->assertRedirect('/login');
        $this->get('/grocery/reports/customers/preview')->assertRedirect('/login');
        $this->get('/grocery/reports/customers/export')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_all_customer_report_tabs_and_exports(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Customer Report Test Mart',
            'slug' => 'customer-report-test-mart',
            'code' => 'CRTM-1',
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
            '/grocery/reports/customers',
            '/grocery/reports/customers/performance',
            '/grocery/reports/customers/purchase-history',
            '/grocery/reports/customers/groups',
            '/grocery/reports/customers/credit',
            '/grocery/reports/customers/receivables-aging',
            '/grocery/reports/customers/collections',
            '/grocery/reports/customers/advances',
            '/grocery/reports/customers/retention',
            '/grocery/reports/customers/reconciliation',
        ];

        foreach ($tabs as $url) {
            $this->actingAs($owner)
                ->withSession(['current_business_id' => $business->id])
                ->get($url)
                ->assertOk();
        }

        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/customers/preview')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/customers/export?format=csv')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/customers/export?format=pdf')->assertOk();
    }
}
