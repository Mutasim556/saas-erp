<?php

namespace Tests\Feature\Platform;

use App\Models\PlatformAdmin;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PlatformAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_business_owner_cannot_access_platform_dashboard(): void
    {
        $owner = User::factory()->create();

        $this->actingAs($owner, 'web')
            ->get('/admin/dashboard')
            ->assertRedirect('/admin/login');
    }

    public function test_platform_admin_cli_bootstrap_and_login(): void
    {
        $this->artisan('platform:admin:create', [
            '--name' => 'Root Admin',
            '--email' => 'root@platform.local',
            '--password' => 'secret1234',
            '--role' => 'super_admin',
        ])->assertSuccessful();

        $this->assertDatabaseHas('platform_admins', [
            'email' => 'root@platform.local',
            'role' => 'super_admin',
            'status' => 'active',
        ]);

        $this->post('/admin/login', [
            'email' => 'root@platform.local',
            'password' => 'secret1234',
        ])->assertRedirect('/admin/dashboard');

        $admin = PlatformAdmin::where('email', 'root@platform.local')->first();

        $this->actingAs($admin, 'platform')->get('/admin/dashboard')->assertOk();
        $this->actingAs($admin, 'platform')->get('/admin/businesses')->assertOk();
        $this->actingAs($admin, 'platform')->get('/admin/administrators')->assertOk();
        $this->actingAs($admin, 'platform')->get('/admin/activity')->assertOk();
        $this->actingAs($admin, 'platform')->get('/admin/settings')->assertOk();
    }

    public function test_cannot_suspend_final_active_super_admin(): void
    {
        $admin = PlatformAdmin::create([
            'name' => 'Sole Super',
            'email' => 'sole@platform.local',
            'password' => Hash::make('secret1234'),
            'role' => 'super_admin',
            'status' => 'active',
        ]);

        $this->actingAs($admin, 'platform')
            ->post("/admin/administrators/{$admin->id}/toggle")
            ->assertSessionHasErrors('status');

        $this->assertDatabaseHas('platform_admins', [
            'id' => $admin->id,
            'status' => 'active',
        ]);
    }
}
