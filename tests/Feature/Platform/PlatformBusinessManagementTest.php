<?php

namespace Tests\Feature\Platform;

use App\Models\PlatformAdmin;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Modules\Business\Models\Business;
use Tests\TestCase;

class PlatformBusinessManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createPlatformAdmin(): PlatformAdmin
    {
        return PlatformAdmin::create([
            'name' => 'Root Admin',
            'email' => 'root-g109@platform.local',
            'password' => Hash::make('password123'),
            'role' => 'super_admin',
            'status' => 'active',
        ]);
    }

    public function test_business_owner_cannot_access_g109_routes(): void
    {
        $owner = User::factory()->create();

        $this->actingAs($owner, 'web')
            ->get('/admin/businesses/create')
            ->assertRedirect('/admin/login');
    }

    public function test_platform_admin_can_register_suspend_and_reactivate_business(): void
    {
        $admin = $this->createPlatformAdmin();

        $this->actingAs($admin, 'platform')
            ->post('/admin/businesses', [
                'name' => 'Dhaka Fresh Mart',
                'business_type' => 'grocery',
                'address' => 'House 12, Road 5, Dhanmondi, Dhaka',
                'owner_mode' => 'new',
                'owner_name' => 'Owner One',
                'owner_email' => 'owner1@example.com',
                'shops' => [
                    ['name' => 'Main Shop', 'code' => 'SHP-001', 'status' => 'active'],
                ],
                'warehouses' => [
                    ['name' => 'Main Warehouse', 'code' => 'WH-001', 'shop_index' => 0, 'status' => 'active'],
                ],
                'activate_immediately' => true,
            ])
            ->assertRedirect('/admin/businesses/create');

        $business = Business::where('name', 'Dhaka Fresh Mart')->first();
        $this->assertNotNull($business);
        $this->assertSame('active', $business->status->value);

        // Suspend
        $this->actingAs($admin, 'platform')
            ->post("/admin/businesses/{$business->id}/status", [
                'status' => 'suspended',
                'reason' => 'Compliance review',
            ])
            ->assertRedirect();

        $this->assertSame('suspended', $business->fresh()->status->value);

        // Reactivate
        $this->actingAs($admin, 'platform')
            ->post("/admin/businesses/{$business->id}/status", [
                'status' => 'active',
                'reason' => 'Review cleared',
            ])
            ->assertRedirect();

        $this->assertSame('active', $business->fresh()->status->value);
        $this->actingAs($admin, 'platform')->get('/admin/businesses/lifecycle-history')->assertOk();
    }
}
