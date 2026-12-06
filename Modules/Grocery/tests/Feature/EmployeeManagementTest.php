<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EmployeeManagementTest extends TestCase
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

    public function test_g098_employee_routes_and_creation_work(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $this->get('/grocery/employees/dashboard')->assertStatus(200);
        $this->get('/grocery/employees')->assertStatus(200);
        $this->get('/grocery/employees/create')->assertStatus(200);

        $this->post('/grocery/employees', [
            'name' => 'Rahim Uddin',
            'designation' => 'Cashier',
            'email' => 'rahim@sumitmart.test',
            'login_enabled' => true,
            'password' => 'secret123',
        ])->assertRedirect('/grocery/employees');

        $this->assertDatabaseHas('grocery_employees', ['name' => 'Rahim Uddin']);
        $this->assertDatabaseHas('users', ['email' => 'rahim@sumitmart.test']);
    }
}
