<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ProfitabilityReportTest extends TestCase
{
    use RefreshDatabase;

    private function createAuthenticatedUserWithBusiness(): array
    {
        $user = User::factory()->create();

        $businessId = DB::table('businesses')->insertGetId([
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-test-' . uniqid(),
            'currency' => 'BDT',
            'timezone' => 'Asia/Dhaka',
            'created_by' => $user->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('business_users')->insert([
            'business_id' => $businessId,
            'user_id' => $user->id,
            'role' => 'owner',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($user);
        session(['current_business_id' => $businessId]);

        return [$user, $businessId];
    }

    public function test_profitability_report_routes_and_tabs_return_ok(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $routes = [
            '/grocery/reports/profitability',
            '/grocery/reports/profitability/products',
            '/grocery/reports/profitability/categories-brands',
            '/grocery/reports/profitability/shops',
            '/grocery/reports/profitability/sales-channels',
            '/grocery/reports/profitability/customers',
            '/grocery/reports/profitability/cost-prices',
            '/grocery/reports/profitability/discounts-returns',
            '/grocery/reports/profitability/margin-alerts',
            '/grocery/reports/profitability/reconciliation',
            '/grocery/reports/profitability/preview',
            '/grocery/reports/profitability/export',
        ];

        foreach ($routes as $route) {
            $this->get($route)->assertStatus(200);
        }
    }
}
