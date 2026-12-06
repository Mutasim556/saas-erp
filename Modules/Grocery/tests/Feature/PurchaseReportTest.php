<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Tests\TestCase;

class PurchaseReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_purchase_report_routes(): void
    {
        $this->get('/grocery/reports/purchases')->assertRedirect('/login');
        $this->get('/grocery/reports/purchases/register')->assertRedirect('/login');
        $this->get('/grocery/reports/purchases/preview')->assertRedirect('/login');
        $this->get('/grocery/reports/purchases/export')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_all_purchase_report_tabs_and_exports(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Purchase Report Test Mart',
            'slug' => 'purchase-report-test-mart',
            'code' => 'PRTM-1',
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
            '/grocery/reports/purchases',
            '/grocery/reports/purchases/register',
            '/grocery/reports/purchases/periodic',
            '/grocery/reports/purchases/products',
            '/grocery/reports/purchases/suppliers',
            '/grocery/reports/purchases/price-history',
            '/grocery/reports/purchases/landed-cost',
            '/grocery/reports/purchases/receiving',
            '/grocery/reports/purchases/payments',
            '/grocery/reports/purchases/returns-discounts',
        ];

        foreach ($tabs as $url) {
            $this->actingAs($owner)
                ->withSession(['current_business_id' => $business->id])
                ->get($url)
                ->assertOk();
        }

        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/purchases/preview')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/purchases/export?format=csv')->assertOk();
        $this->actingAs($owner)->withSession(['current_business_id' => $business->id])->get('/grocery/reports/purchases/export?format=pdf')->assertOk();
    }
}
