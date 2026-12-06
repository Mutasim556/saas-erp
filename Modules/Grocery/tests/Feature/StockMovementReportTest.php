<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class StockMovementReportTest extends TestCase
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

    public function test_stock_movement_report_routes_and_tabs_return_ok(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $routes = [
            '/grocery/reports/stock-movements',
            '/grocery/reports/stock-movements/register',
            '/grocery/reports/stock-movements/products',
            '/grocery/reports/stock-movements/warehouses',
            '/grocery/reports/stock-movements/in-out',
            '/grocery/reports/stock-movements/transfers',
            '/grocery/reports/stock-movements/adjustments',
            '/grocery/reports/stock-movements/losses',
            '/grocery/reports/stock-movements/batches-repacking',
            '/grocery/reports/stock-movements/reconciliation',
            '/grocery/reports/stock-movements/preview',
            '/grocery/reports/stock-movements/export',
        ];

        foreach ($routes as $route) {
            $this->get($route)->assertStatus(200);
        }
    }
}
