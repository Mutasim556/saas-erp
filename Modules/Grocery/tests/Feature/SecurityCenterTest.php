<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SecurityCenterTest extends TestCase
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

    public function test_g101_security_center_routes_and_settings_work(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $this->get('/grocery/security')->assertStatus(200);
        $this->get('/grocery/security/login-history')->assertStatus(200);
        $this->get('/grocery/security/sessions')->assertStatus(200);
        $this->get('/grocery/security/settings')->assertStatus(200);

        $this->post('/grocery/security/settings', [
            'max_login_attempts' => 6,
            'session_timeout_minutes' => 90,
            'require_strong_password' => true,
            'notify_on_new_session' => true,
        ])->assertRedirect();

        $this->assertDatabaseHas('grocery_security_settings', [
            'max_login_attempts' => 6,
            'session_timeout_minutes' => 90,
        ]);
    }
}
