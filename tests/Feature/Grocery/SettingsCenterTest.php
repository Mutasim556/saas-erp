<?php

namespace Tests\Feature\Grocery;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\SettingsRegistryService;
use Tests\TestCase;

class SettingsCenterTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithBusiness(): array
    {
        $user = User::factory()->create();
        $business = Business::create([
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-test-' . $user->id,
            'created_by' => $user->id,
            'status' => 'active',
            'timezone' => 'Asia/Dhaka',
        ]);
        $user->businesses()->attach($business->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_settings_overview_and_category_pages_render(): void
    {
        [$user] = $this->createUserWithBusiness();

        $this->actingAs($user)->get('/grocery/settings')->assertOk();
        $this->actingAs($user)->get('/grocery/settings/pos')->assertOk();
        $this->actingAs($user)->get('/grocery/settings/system')->assertOk();
    }

    public function test_settings_save_audit_and_warehouse_inheritance(): void
    {
        [$user, $business] = $this->createUserWithBusiness();
        $service = app(SettingsRegistryService::class);

        $service->saveCategory($business->id, 'inventory', [
            'inventory.expiry_warning_days' => 30,
        ], $user, 'business', null);

        $service->saveCategory($business->id, 'inventory', [
            'inventory.expiry_warning_days' => 15,
        ], $user, 'warehouse', 101);

        $warehouseA = $service->getCategorySettings($business->id, 'inventory', 'warehouse', 101);
        $warehouseB = $service->getCategorySettings($business->id, 'inventory', 'warehouse', 102);

        $this->assertSame(15, $warehouseA[0]['value']);
        $this->assertSame('Warehouse Override', $warehouseA[0]['source']);
        $this->assertSame(30, $warehouseB[0]['value']);
        $this->assertSame('Business Default', $warehouseB[0]['source']);

        $this->assertDatabaseHas('erp_setting_audits', [
            'business_id' => $business->id,
            'key' => 'inventory.expiry_warning_days',
            'new_value' => '15',
            'scope_type' => 'warehouse',
        ]);
    }

    public function test_concurrent_update_version_conflict_is_rejected(): void
    {
        [$user, $business] = $this->createUserWithBusiness();
        $service = app(SettingsRegistryService::class);

        $service->saveCategory($business->id, 'reports', [
            'reports.default_page_size' => 25,
        ], $user);

        $this->expectException(\Illuminate\Validation\ValidationException::class);

        $service->saveCategory($business->id, 'reports', [
            'reports.default_page_size' => 50,
        ], $user, 'business', null, ['reports.default_page_size' => 0]);
    }
}
