<?php

namespace Tests\Feature\Grocery;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\BackupCenterService;
use Tests\TestCase;

class BackupCenterTest extends TestCase
{
    use RefreshDatabase;

    private function createBusiness(): array
    {
        $user = User::factory()->create();
        $business = Business::create([
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-bkp-' . $user->id,
            'created_by' => $user->id,
            'status' => 'active',
            'timezone' => 'Asia/Dhaka',
        ]);
        $user->businesses()->attach($business->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_backup_center_page_renders(): void
    {
        [$user] = $this->createBusiness();

        $this->actingAs($user)->get('/grocery/settings/backups')->assertOk();
    }

    public function test_create_verify_and_isolated_restore_backup(): void
    {
        Storage::fake('local');
        [$user, $business] = $this->createBusiness();
        $service = app(BackupCenterService::class);

        $backup = $service->createBackup($business->id, $user, [
            'name' => 'Test Snapshot',
            'scope' => 'business_data',
            'retention_days' => 30,
        ]);

        $this->assertTrue(Storage::disk('local')->exists($backup->file_path));
        $this->assertTrue($service->verifyIntegrity($business->id, $backup->public_ref, $user));

        $restore = $service->runIsolatedRestoreVerification($business->id, $backup->public_ref, $user);
        $this->assertTrue($restore['verified']);

        // Corrupt file and verify integrity fails
        Storage::disk('local')->put($backup->file_path, 'corrupted-data');
        $this->assertFalse($service->verifyIntegrity($business->id, $backup->public_ref, $user));
    }

    public function test_cross_tenant_backup_download_is_denied(): void
    {
        Storage::fake('local');
        [$userA, $businessA] = $this->createBusiness();
        [$userB] = $this->createBusiness();

        $backup = app(BackupCenterService::class)->createBackup($businessA->id, $userA, [
            'name' => 'Tenant A Backup',
            'scope' => 'business_data',
        ]);

        $this->actingAs($userB)
            ->get("/grocery/settings/backups/{$backup->public_ref}/download")
            ->assertNotFound();
    }
}
