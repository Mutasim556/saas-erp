<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RolePermissionTest extends TestCase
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

    public function test_g099_role_and_permission_routes_work(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $this->get('/grocery/roles')->assertStatus(200);
        $this->get('/grocery/roles/create')->assertStatus(200);
        $this->get('/grocery/permissions/matrix')->assertStatus(200);
        $this->get('/grocery/permissions/access-review')->assertStatus(200);

        $this->post('/grocery/roles', [
            'name' => 'Senior Cashier',
            'description' => 'POS and discount access',
            'permissions' => ['grocery.pos.access', 'grocery.pos.discount'],
        ])->assertRedirect('/grocery/roles');

        $this->assertDatabaseHas('grocery_roles', ['name' => 'Senior Cashier']);
    }
}
