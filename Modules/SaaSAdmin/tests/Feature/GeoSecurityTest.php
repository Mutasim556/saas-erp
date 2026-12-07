<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Modules\SaaSAdmin\Services\Security\GeographicPolicyEvaluator;
use Modules\SaaSAdmin\Services\Security\GeoLocationService;
use Modules\SaaSAdmin\Services\Security\TrustedClientIpResolver;
use Tests\TestCase;

class GeoSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_trusted_client_ip_resolver_classifies_loopback_private_and_public_ips(): void
    {
        $resolver = app(TrustedClientIpResolver::class);

        $this->assertEquals('loopback', $resolver->classifyIp('127.0.0.1')['address_type']);
        $this->assertEquals('loopback', $resolver->classifyIp('::1')['address_type']);
        $this->assertEquals('private_network', $resolver->classifyIp('192.168.36.44')['address_type']);
        $this->assertEquals('public_ipv4', $resolver->classifyIp('8.8.8.8')['address_type']);
        $this->assertEquals('public_ipv6', $resolver->classifyIp('2001:4860:4860::8888')['address_type']);
    }

    public function test_private_network_is_never_classified_as_bangladesh(): void
    {
        $geo = app(GeoLocationService::class);
        $result = $geo->lookup('192.168.36.44');

        $this->assertEquals('private_network', $result['lookup_status']);
        $this->assertNull($result['country_code']);
    }

    public function test_cidr_matching_and_policy_simulation_work_accurately(): void
    {
        $super = PlatformAdmin::create([
            'reference' => 'ADM-GEO001',
            'name' => 'Geo Admin',
            'email' => 'geo@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'super_admin',
            'status' => 'active',
            'is_protected' => true,
        ]);

        $this->actingAs($super, 'platform')->post('/admin/security/geo-restrictions/policies', [
            'name' => 'Bangladesh Allowlist',
            'mode' => 'allowlist',
            'scope' => 'entire_platform',
            'priority' => 10,
            'countries' => ['BD'],
            'ip_rules' => [],
            'unknown_location_action' => 'allow_record',
            'private_network_action' => 'allow_record',
        ])->assertRedirect();

        $policyId = \Illuminate\Support\Facades\DB::table('platform_geo_policies')->value('id');
        $this->actingAs($super, 'platform')->post("/admin/security/geo-restrictions/policies/{$policyId}/activate")->assertRedirect();

        $this->actingAs($super, 'platform')->postJson('/admin/security/geo-restrictions/simulate', [
            'ip' => '8.8.8.8',
            'country_override' => 'BD',
        ])->assertStatus(200)->assertJsonPath('decision', 'allow');

        $this->actingAs($super, 'platform')->postJson('/admin/security/geo-restrictions/simulate', [
            'ip' => '8.8.8.8',
            'country_override' => 'US',
        ])->assertStatus(200)->assertJsonPath('decision', 'deny')->assertJsonPath('http_status', 403);

        $evaluator = app(GeographicPolicyEvaluator::class);
        $this->assertTrue($evaluator->ipMatchesCidr('192.168.36.44', '192.168.36.0/24'));
        $this->assertFalse($evaluator->ipMatchesCidr('10.0.0.1', '192.168.36.0/24'));
    }
}
