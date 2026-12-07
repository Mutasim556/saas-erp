<?php

namespace Tests\Feature\Platform;

use App\Models\PlatformAdmin;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CloudflareSecurityTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(): PlatformAdmin
    {
        return PlatformAdmin::create([
            'name' => 'CF Admin',
            'email' => 'cf.admin@platform.local',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'is_active' => true,
        ]);
    }

    public function test_business_owner_cannot_access_cloudflare_security(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get('/admin/security/cloudflare')
            ->assertRedirect('/admin/login');
    }

    public function test_platform_admin_can_save_connection_without_exposing_token(): void
    {
        $admin = $this->createAdmin();

        $this->actingAs($admin, 'platform')
            ->post('/admin/security/cloudflare/connection', [
                'environment' => 'staging',
                'account_id' => 'acc-123',
                'zone_id' => 'zone-456',
                'domain_name' => 'staging.example.com',
                'api_token' => 'super-secret-cf-token-value',
                'monitoring_only' => true,
                'verify_remote' => false,
            ])
            ->assertRedirect();

        $res = $this->actingAs($admin, 'platform')
            ->get('/admin/security/cloudflare');

        $res->assertOk();
        $res->assertDontSee('super-secret-cf-token-value');
    }

    public function test_free_plan_five_custom_rule_quota_is_enforced(): void
    {
        $admin = $this->createAdmin();

        for ($i = 1; $i <= 5; $i++) {
            $this->actingAs($admin, 'platform')
                ->post('/admin/security/cloudflare/rules', [
                    'name' => "Rule {$i}",
                    'expression' => '(http.request.uri.path contains "/.env")',
                    'action' => 'block',
                    'publish_now' => true,
                ])
                ->assertRedirect();
        }

        $this->actingAs($admin, 'platform')
            ->post('/admin/security/cloudflare/rules', [
                'name' => 'Rule 6',
                'expression' => '(http.request.uri.path contains "/.git")',
                'action' => 'block',
                'publish_now' => true,
            ])
            ->assertSessionHasErrors('name');
    }
}
