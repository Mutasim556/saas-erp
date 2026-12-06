<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ReportCenterTest extends TestCase
{
    use RefreshDatabase;

    private function createAuthenticatedUserWithBusiness(): void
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
    }

    public function test_g096_report_center_routes_return_ok(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $this->get('/grocery/reports')->assertStatus(200);
        $this->get('/grocery/reports/builder/create')->assertStatus(200);
        $this->get('/grocery/reports/builder/create?dataset=sales_lines&run=1')->assertStatus(200);
        $this->get('/grocery/reports/saved')->assertStatus(200);
        $this->get('/grocery/reports/exports')->assertStatus(200);
    }
}
