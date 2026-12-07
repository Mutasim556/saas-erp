<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PlatformSettingsCenterTest extends TestCase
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

    public function test_super_admin_can_view_settings_center(): void
    {
        $super = $this->createSuperAdmin();

        $this->actingAs($super, 'platform')
            ->get('/admin/settings')
            ->assertStatus(200);
    }

    public function test_general_settings_persist_and_record_audit_log(): void
    {
        $super = $this->createSuperAdmin();

        $this->actingAs($super, 'platform')
            ->put('/admin/settings/general', [
                'platform_name' => 'Acme SaaS Control Plane',
                'support_email' => 'ops@acme.test',
                'default_country' => 'Bangladesh',
                'default_language' => 'en',
                'default_timezone' => 'Asia/Dhaka',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('platform_settings', [
            'key' => 'platform_name',
            'value' => 'Acme SaaS Control Plane',
        ]);
        $this->assertDatabaseHas('platform_audit_logs', [
            'action' => 'platform_settings_general_updated',
            'resource_type' => 'PlatformSettings',
        ]);
    }

    public function test_personal_appearance_preferences_are_isolated_per_admin(): void
    {
        $super1 = $this->createSuperAdmin('super1@platform.test');
        $super2 = $this->createSuperAdmin('super2@platform.test');

        $this->actingAs($super1, 'platform')
            ->put('/admin/settings/appearance', [
                'mode' => 'dark',
                'palette' => 'violet',
                'sidebar_style' => 'gradient',
                'sidebar_palette' => 'violet',
                'topbar_style' => 'solid',
                'topbar_match_sidebar' => true,
                'topbar_palette' => 'violet',
                'kpi_appearance' => 'colorful_gradient',
                'density' => 'compact',
                'animations_enabled' => true,
                'animation_speed' => 100,
                'card_radius' => 16,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('platform_admin_preferences', [
            'platform_admin_id' => $super1->id,
        ]);
        $this->assertDatabaseMissing('platform_admin_preferences', [
            'platform_admin_id' => $super2->id,
        ]);
    }

    public function test_restricted_auditor_cannot_update_platform_settings(): void
    {
        $auditor = PlatformAdmin::create([
            'reference' => 'ADM-AUD001',
            'name' => 'Auditor',
            'email' => 'auditor@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'auditor',
            'status' => 'active',
        ]);

        $this->actingAs($auditor, 'platform')
            ->put('/admin/settings/general', [
                'platform_name' => 'Hacked Name',
                'support_email' => 'hack@test.com',
                'default_country' => 'Bangladesh',
                'default_language' => 'en',
                'default_timezone' => 'Asia/Dhaka',
            ])
            ->assertStatus(403);
    }
}
