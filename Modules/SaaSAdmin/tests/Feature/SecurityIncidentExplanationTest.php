<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Modules\SaaSAdmin\Services\Security\SecurityIncidentRecorder;
use Tests\TestCase;

class SecurityIncidentExplanationTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_probe_records_unknown_visitor_and_bilingual_explanation(): void
    {
        Storage::fake('local');

        $this->get('/.env')->assertStatus(404);

        $incident = DB::table('platform_security_incidents')->first();
        $this->assertEquals('unauthenticated', $incident->actor_type);

        $explanation = json_decode($incident->explanation, true);
        $this->assertEquals('Confidential Environment File Probe (.env)', $explanation['title']);
        $this->assertStringContainsString('গোপন এনভায়রনমেন্ট ফাইল', $explanation['title_bn']);
    }

    public function test_two_authenticated_accounts_on_same_ip_are_not_merged(): void
    {
        Storage::fake('local');

        $admin1 = PlatformAdmin::create([
            'reference' => 'ADM-EXP001',
            'name' => 'Admin One',
            'email' => 'one@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'platform_admin',
            'status' => 'active',
        ]);

        $admin2 = PlatformAdmin::create([
            'reference' => 'ADM-EXP002',
            'name' => 'Admin Two',
            'email' => 'two@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'support_admin',
            'status' => 'active',
        ]);

        $recorder = app(SecurityIncidentRecorder::class);

        $this->actingAs($admin1, 'platform');
        $recorder->record([
            'category' => 'sensitive_resource',
            'trusted_ip' => '192.168.36.44',
            'target_path' => '/.env',
            'http_status' => 404,
            'outcome' => 'denied',
        ]);

        $this->actingAs($admin2, 'platform');
        $recorder->record([
            'category' => 'sensitive_resource',
            'trusted_ip' => '192.168.36.44',
            'target_path' => '/.env',
            'http_status' => 404,
            'outcome' => 'denied',
        ]);

        $this->assertEquals(2, DB::table('platform_security_incidents')->count());
    }

    public function test_authenticated_web_user_probing_env_is_attributed_in_incident(): void
    {
        Storage::fake('local');

        $user = \App\Models\User::factory()->create([
            'name' => 'Grocery Owner',
            'email' => 'owner@grocery.test',
        ]);

        $this->actingAs($user, 'web')
            ->get('/.env')
            ->assertStatus(404);

        $incident = DB::table('platform_security_incidents')->latest('id')->first();
        $this->assertNotNull($incident);
        $this->assertEquals('tenant_user', $incident->actor_type);

        $snapshot = json_decode($incident->actor_snapshot, true);
        $this->assertEquals('Grocery Owner', $snapshot['name'] ?? null);
        $this->assertEquals('owner@grocery.test', $snapshot['email'] ?? null);
    }
}
