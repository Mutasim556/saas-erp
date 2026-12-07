<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PlatformAdministratorManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createSuperAdmin(string $email = 'super@platform.test'): PlatformAdmin
    {
        return PlatformAdmin::create([
            'reference' => 'ADM-' . strtoupper(substr(md5($email), 0, 6)),
            'name' => 'Super Admin',
            'email' => $email,
            'password' => Hash::make('SecretPass123!'),
            'role' => 'super_admin',
            'status' => 'active',
            'is_protected' => true,
        ]);
    }

    public function test_super_admin_can_view_administrators_workspace(): void
    {
        $super = $this->createSuperAdmin();

        $response = $this->actingAs($super, 'platform')->get('/admin/administrators');
        $response->assertStatus(200);
    }

    public function test_super_admin_can_create_administrator_via_invitation(): void
    {
        $super = $this->createSuperAdmin();

        $response = $this->actingAs($super, 'platform')->post('/admin/administrators', [
            'name' => 'Support Lead',
            'email' => 'support@platform.test',
            'role' => 'support_admin',
            'activation_mode' => 'invitation',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('platform_admins', [
            'email' => 'support@platform.test',
            'role' => 'support_admin',
            'status' => 'pending',
            'invitation_status' => 'pending',
        ]);
        $this->assertDatabaseHas('platform_admin_invitations', [
            'email' => 'support@platform.test',
            'status' => 'pending',
        ]);
    }

    public function test_cannot_suspend_final_active_super_admin_or_self(): void
    {
        $super = $this->createSuperAdmin();

        $this->actingAs($super, 'platform')
            ->post("/admin/administrators/{$super->id}/suspend", ['reason' => 'Test'])
            ->assertSessionHasErrors('status');

        $this->assertEquals('active', $super->fresh()->status);
    }

    public function test_restricted_admin_cannot_escalate_to_super_admin(): void
    {
        $support = PlatformAdmin::create([
            'reference' => 'ADM-SUP001',
            'name' => 'Support Admin',
            'email' => 'sup@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'support_admin',
            'status' => 'active',
        ]);

        $this->actingAs($support, 'platform')
            ->post('/admin/administrators', [
                'name' => 'Rogue Super',
                'email' => 'rogue@platform.test',
                'role' => 'super_admin',
                'activation_mode' => 'invitation',
            ])
            ->assertStatus(403);
    }

    public function test_effective_access_evaluation_returns_accurate_decision(): void
    {
        $super = $this->createSuperAdmin();
        $auditor = PlatformAdmin::create([
            'reference' => 'ADM-AUD001',
            'name' => 'Auditor',
            'email' => 'auditor@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'auditor',
            'status' => 'active',
        ]);

        $this->actingAs($super, 'platform')
            ->postJson('/admin/administrators/access-review/evaluate', [
                'administrator_id' => $auditor->id,
                'permission' => 'administrators.suspend',
            ])
            ->assertStatus(200)
            ->assertJson(['decision' => 'denied']);
    }
}
