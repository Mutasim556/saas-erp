<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EmployeeActivityTest extends TestCase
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

    public function test_g100_employee_activity_and_audit_logs_return_ok(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $this->get('/grocery/employees/activity')->assertStatus(200);
        $this->get('/grocery/audit-logs')->assertStatus(200);
    }
}
