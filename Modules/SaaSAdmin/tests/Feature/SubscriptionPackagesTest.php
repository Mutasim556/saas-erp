<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SubscriptionPackagesTest extends TestCase
{
    use RefreshDatabase;

    private function createSuperAdmin(): PlatformAdmin
    {
        return PlatformAdmin::create([
            'reference' => 'ADM-PKG001',
            'name' => 'Package Admin',
            'email' => 'pkg@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'super_admin',
            'status' => 'active',
            'is_protected' => true,
        ]);
    }

    public function test_super_admin_can_create_publish_duplicate_archive_and_restore_package(): void
    {
        $super = $this->createSuperAdmin();

        $this->actingAs($super, 'platform')->post('/admin/packages', [
            'name' => 'Starter Plan',
            'code' => 'PKG-STARTER',
            'visibility' => 'public',
            'currency' => 'BDT',
            'is_free' => false,
            'prices' => [
                'monthly' => ['price' => 1500, 'enabled' => true],
                'yearly' => ['price' => 15000, 'enabled' => true],
            ],
            'modules' => ['Grocery'],
            'features' => ['pos.basic', 'inventory.products'],
            'resource_limits' => [
                'employees' => ['mode' => 'limited', 'value' => 10],
                'shops' => ['mode' => 'unlimited', 'value' => null],
            ],
            'trial_enabled' => true,
            'trial_days' => 14,
            'publish_now' => true,
        ])->assertRedirect('/admin/packages');

        $pkg = DB::table('platform_packages')->where('code', 'PKG-STARTER')->first();
        $this->assertNotNull($pkg);
        $this->assertEquals('published', $pkg->status);

        $this->actingAs($super, 'platform')->post("/admin/packages/{$pkg->id}/duplicate")->assertRedirect();
        $this->assertEquals(2, DB::table('platform_packages')->count());

        $this->actingAs($super, 'platform')->post("/admin/packages/{$pkg->id}/archive")->assertRedirect();
        $this->assertEquals('archived', DB::table('platform_packages')->where('id', $pkg->id)->value('status'));

        $this->actingAs($super, 'platform')->post("/admin/packages/{$pkg->id}/restore")->assertRedirect();
        $this->assertEquals('draft', DB::table('platform_packages')->where('id', $pkg->id)->value('status'));
    }

    public function test_feature_dependency_validation_rejects_inconsistent_package(): void
    {
        $super = $this->createSuperAdmin();

        $this->actingAs($super, 'platform')->post('/admin/packages', [
            'name' => 'Invalid Plan',
            'visibility' => 'public',
            'currency' => 'BDT',
            'is_free' => true,
            'prices' => ['monthly' => ['price' => 0, 'enabled' => true]],
            'modules' => ['Grocery'],
            'features' => ['pos.wholesale'], // requires pos.basic
            'resource_limits' => ['employees' => ['mode' => 'limited', 'value' => 5]],
        ])->assertSessionHasErrors('features');
    }

    public function test_restricted_auditor_cannot_create_package(): void
    {
        $auditor = PlatformAdmin::create([
            'reference' => 'ADM-AUD001',
            'name' => 'Auditor',
            'email' => 'auditor@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'auditor',
            'status' => 'active',
        ]);

        $this->actingAs($auditor, 'platform')->post('/admin/packages', [
            'name' => 'Blocked Plan',
            'visibility' => 'public',
            'currency' => 'BDT',
            'prices' => [],
            'resource_limits' => [],
        ])->assertStatus(403);
    }
}
