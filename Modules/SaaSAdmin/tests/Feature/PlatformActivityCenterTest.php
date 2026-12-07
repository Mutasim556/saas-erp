<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PlatformActivityCenterTest extends TestCase
{
    use RefreshDatabase;

    private function createSuperAdmin(): PlatformAdmin
    {
        return PlatformAdmin::create([
            'reference' => 'ADM-ACT001',
            'name' => 'Activity Admin',
            'email' => 'activity@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'super_admin',
            'status' => 'active',
            'is_protected' => true,
        ]);
    }

    public function test_super_admin_can_view_activity_center(): void
    {
        $super = $this->createSuperAdmin();

        $this->actingAs($super, 'platform')
            ->get('/admin/activity')
            ->assertStatus(200);
    }

    public function test_event_details_redacts_sensitive_metadata_and_distinguishes_failed_login(): void
    {
        $super = $this->createSuperAdmin();

        $id = DB::table('platform_audit_logs')->insertGetId([
            'admin_id' => $super->id,
            'action' => 'platform_login_failed',
            'resource_type' => 'PlatformAdmin',
            'details' => 'Failed login attempt',
            'previous_state' => json_encode(['password' => 'secret123', 'name' => 'Test']),
            'new_state' => json_encode(['token' => 'abc-token', 'status' => 'active']),
            'result' => 'failed',
            'ip_address' => '127.0.0.1',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($super, 'platform')
            ->getJson("/admin/activity/{$id}")
            ->assertStatus(200)
            ->assertJsonPath('event.actor_name', 'Unauthenticated Attempt')
            ->assertJsonPath('changes.previous.password', '[REDACTED]')
            ->assertJsonPath('changes.new.token', '[REDACTED]');
    }

    public function test_activity_export_streams_csv_without_formula_injection(): void
    {
        $super = $this->createSuperAdmin();

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $super->id,
            'action' => 'platform_login_success',
            'details' => '=CMD|calc',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $response = $this->actingAs($super, 'platform')->get('/admin/activity/export');
        $response->assertStatus(200);
        $this->assertStringContainsString("'=CMD|calc", $response->streamedContent());
    }
}
