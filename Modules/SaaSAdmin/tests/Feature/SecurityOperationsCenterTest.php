<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SecurityOperationsCenterTest extends TestCase
{
    use RefreshDatabase;

    private function createPlatformAdmin(): PlatformAdmin
    {
        return PlatformAdmin::create([
            'reference' => 'ADM-SOC001',
            'name' => 'SOC Admin',
            'email' => 'soc@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'platform_admin',
            'status' => 'active',
        ]);
    }

    public function test_unauthenticated_and_tenant_users_cannot_access_security_operations_center(): void
    {
        $this->get('/admin/security/incidents')->assertRedirect('/admin/login');

        $user = User::factory()->create();
        $this->actingAs($user, 'web')
            ->get('/admin/security/incidents')
            ->assertRedirect('/admin/login');
    }

    public function test_platform_admin_can_access_all_sec007_workspaces_and_update_incident_status(): void
    {
        $admin = $this->createPlatformAdmin();

        // Trigger a real sensitive-file incident
        $this->get('/.env')->assertStatus(404);
        $incident = DB::table('platform_security_incidents')->first();
        $this->assertNotNull($incident);

        $routes = [
            '/admin/security/live-monitoring',
            '/admin/security/threat-map',
            '/admin/security/incidents',
            '/admin/security/restricted-activity',
            '/admin/security/sensitive-file-attempts',
            '/admin/security/user-investigations',
            '/admin/security/network-intelligence',
            '/admin/security/analytics',
            '/admin/security/reports',
            '/admin/security/health',
            '/admin/security/settings',
        ];

        foreach ($routes as $route) {
            $this->actingAs($admin, 'platform')->get($route)->assertStatus(200);
        }

        $this->actingAs($admin, 'platform')
            ->post("/admin/security/incidents/{$incident->id}/status", [
                'investigation_status' => 'under_review',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('platform_security_incidents', [
            'id' => $incident->id,
            'investigation_status' => 'under_review',
        ]);

        $this->actingAs($admin, 'platform')
            ->get('/admin/security/reports/export')
            ->assertStatus(200);
    }
}
