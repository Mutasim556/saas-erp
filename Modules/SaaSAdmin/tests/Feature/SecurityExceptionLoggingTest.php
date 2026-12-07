<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Modules\SaaSAdmin\Services\Security\SecurityIncidentRecorder;
use Modules\SaaSAdmin\Services\Security\SecurityRetentionService;
use Tests\TestCase;

class SecurityExceptionLoggingTest extends TestCase
{
    use RefreshDatabase;

    public function test_normal_allowed_requests_do_not_create_security_incident_records(): void
    {
        $this->get('/admin/login')->assertStatus(200);
        $this->assertEquals(0, DB::table('platform_security_incidents')->count());
    }

    public function test_repeated_sensitive_file_probes_aggregate_into_single_grouped_incident(): void
    {
        $recorder = app(SecurityIncidentRecorder::class);

        for ($i = 0; $i < 10; $i++) {
            $recorder->record([
                'category' => 'sensitive_resource',
                'subtype' => 'environment',
                'severity' => 'high',
                'trusted_ip' => '203.0.113.10',
                'address_type' => 'public_ipv4',
                'target_path' => '/.env',
                'http_status' => 404,
                'outcome' => 'denied',
            ]);
        }

        $this->assertEquals(1, DB::table('platform_security_incidents')->count());
        $this->assertEquals(10, DB::table('platform_security_incidents')->value('attempt_count'));
    }

    public function test_retention_cleanup_preserves_held_and_critical_incidents(): void
    {
        $oldDate = now()->subDays(120);

        DB::table('platform_security_incidents')->insert([
            [
                'incident_reference' => 'INC-EXPIRED',
                'grouping_key' => hash('sha256', 'expired'),
                'category' => 'geographic_restriction',
                'severity' => 'low',
                'trusted_ip' => '203.0.113.1',
                'address_type' => 'public_ipv4',
                'target_path' => '/',
                'outcome' => 'denied',
                'attempt_count' => 1,
                'first_observed_at' => $oldDate,
                'last_observed_at' => $oldDate,
                'investigation_hold' => false,
            ],
            [
                'incident_reference' => 'INC-HELD',
                'grouping_key' => hash('sha256', 'held'),
                'category' => 'sensitive_resource',
                'severity' => 'high',
                'trusted_ip' => '203.0.113.2',
                'address_type' => 'public_ipv4',
                'target_path' => '/.env',
                'outcome' => 'denied',
                'attempt_count' => 5,
                'first_observed_at' => $oldDate,
                'last_observed_at' => $oldDate,
                'investigation_hold' => true,
            ],
        ]);

        $deleted = app(SecurityRetentionService::class)->runCleanup(90);

        $this->assertEquals(1, $deleted);
        $this->assertDatabaseMissing('platform_security_incidents', ['incident_reference' => 'INC-EXPIRED']);
        $this->assertDatabaseHas('platform_security_incidents', ['incident_reference' => 'INC-HELD']);
    }

    public function test_super_admin_can_view_security_overview_vulnerabilities_and_logging_settings(): void
    {
        $super = PlatformAdmin::create([
            'reference' => 'ADM-SEC001',
            'name' => 'Security Admin',
            'email' => 'sec@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'super_admin',
            'status' => 'active',
            'is_protected' => true,
        ]);

        $this->actingAs($super, 'platform')->get('/admin/security')->assertStatus(200);
        $this->actingAs($super, 'platform')->get('/admin/security/vulnerabilities')->assertStatus(200);
        $this->actingAs($super, 'platform')->get('/admin/security/settings/logging')->assertStatus(200);
    }
}
