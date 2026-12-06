<?php

namespace Tests\Feature\Grocery;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Business;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    private function createBusiness(): array
    {
        $user = User::factory()->create();
        $business = Business::create([
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-g105-' . $user->id,
            'created_by' => $user->id,
            'status' => 'active',
            'timezone' => 'Asia/Dhaka',
        ]);
        $user->businesses()->attach($business->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_g105_security_pages_render(): void
    {
        [$user] = $this->createBusiness();

        $this->actingAs($user)->get('/grocery/security/protection')->assertOk();
        $this->actingAs($user)->get('/grocery/security/data-protection')->assertOk();
        $this->actingAs($user)->get('/grocery/security/security-events')->assertOk();
    }

    public function test_cross_tenant_access_review_is_denied(): void
    {
        [$userA, $businessA] = $this->createBusiness();
        [$userB] = $this->createBusiness();

        $empId = DB::table('grocery_employees')->insertGetId([
            'business_id' => $businessA->id,
            'name' => 'Business A Employee',
            'employee_code' => 'EMP-A1',
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($userB)
            ->postJson('/grocery/permissions/access-review/evaluate', [
                'employee_id' => $empId,
                'action_key' => 'products.view',
            ])
            ->assertNotFound();
    }
}
