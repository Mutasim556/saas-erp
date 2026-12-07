<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Modules\SaaSAdmin\Services\Security\SecurityEvidenceService;
use Tests\TestCase;

class SecurityEvidenceTest extends TestCase
{
    use RefreshDatabase;

    public function test_protected_file_probe_generates_evidence_and_verifies_sha256_integrity(): void
    {
        Storage::fake('local');

        $this->get('/.env')->assertStatus(404);
        $this->get('/.env')->assertStatus(404);

        $this->assertEquals(1, DB::table('platform_security_incidents')->count());
        $this->assertEquals(1, DB::table('platform_security_evidence')->count());

        $evd = DB::table('platform_security_evidence')->first();
        $this->assertNotNull($evd->json_sha256);
        $this->assertNotNull($evd->png_sha256);
        $this->assertNotNull($evd->pdf_sha256);

        $service = app(SecurityEvidenceService::class);
        $this->assertEquals('verified', $service->verifyIntegrity($evd->id)['status']);

        // Tamper with JSON file and verify mismatch detection
        Storage::disk('local')->put($evd->json_path, '{"tampered":true}');
        $this->assertEquals('mismatch', $service->verifyIntegrity($evd->id)['status']);
    }

    public function test_super_admin_can_view_evidence_center_and_download_files(): void
    {
        Storage::fake('local');
        $this->get('/.env')->assertStatus(404);
        $evd = DB::table('platform_security_evidence')->first();

        $super = PlatformAdmin::create([
            'reference' => 'ADM-EVD001',
            'name' => 'Evidence Admin',
            'email' => 'evd@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'super_admin',
            'status' => 'active',
            'is_protected' => true,
        ]);

        $this->actingAs($super, 'platform')->get('/admin/security/evidence')->assertStatus(200);
        $this->actingAs($super, 'platform')->get("/admin/security/evidence/{$evd->id}/download/json")->assertStatus(200);
        $this->actingAs($super, 'platform')->get("/admin/security/evidence/{$evd->id}/download/png")->assertStatus(200);
        $this->actingAs($super, 'platform')->get("/admin/security/evidence/{$evd->id}/download/pdf")->assertStatus(200);
    }
}
