<?php

namespace Tests\Feature\Grocery;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\AccessReviewService;
use Tests\TestCase;

class AccessReviewTest extends TestCase
{
    use RefreshDatabase;

    private function createBusiness(): array
    {
        $owner = User::factory()->create();
        $business = Business::create([
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-ar-' . $owner->id,
            'created_by' => $owner->id,
            'status' => 'active',
            'timezone' => 'Asia/Dhaka',
        ]);
        $owner->businesses()->attach($business->id, ['role' => 'owner', 'status' => 'active']);

        return [$owner, $business];
    }

    public function test_access_review_page_renders_with_empty_employees(): void
    {
        [$owner] = $this->createBusiness();

        $this->actingAs($owner)
            ->get('/grocery/permissions/access-review')
            ->assertOk();
    }

    public function test_profile_only_and_suspended_employees_are_denied(): void
    {
        [$owner, $business] = $this->createBusiness();
        $service = app(AccessReviewService::class);

        $roleId = DB::table('grocery_roles')->insertGetId([
            'business_id' => $business->id,
            'name' => 'Cashier',
            'slug' => 'cashier',
            'permissions' => json_encode(['products.view', 'pos.post_sale']),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $profileOnlyId = DB::table('grocery_employees')->insertGetId([
            'business_id' => $business->id,
            'name' => 'Profile Only Staff',
            'employee_code' => 'EMP-001',
            'role_id' => $roleId,
            'status' => 'active',
            'user_id' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $res = $service->evaluate($business->id, $profileOnlyId, 'products.view');
        $this->assertSame('denied', $res['decision']);

        $loginUser = User::factory()->create();
        $suspendedId = DB::table('grocery_employees')->insertGetId([
            'business_id' => $business->id,
            'name' => 'Suspended Staff',
            'employee_code' => 'EMP-002',
            'role_id' => $roleId,
            'status' => 'suspended',
            'user_id' => $loginUser->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $res2 = $service->evaluate($business->id, $suspendedId, 'products.view');
        $this->assertSame('denied', $res2['decision']);
    }

    public function test_active_employee_with_permission_is_allowed_for_non_shift_action(): void
    {
        [$owner, $business] = $this->createBusiness();
        $loginUser = User::factory()->create();

        $roleId = DB::table('grocery_roles')->insertGetId([
            'business_id' => $business->id,
            'name' => 'Viewer',
            'slug' => 'viewer',
            'permissions' => json_encode(['products.view']),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $empId = DB::table('grocery_employees')->insertGetId([
            'business_id' => $business->id,
            'name' => 'Active Viewer',
            'employee_code' => 'EMP-003',
            'role_id' => $roleId,
            'status' => 'active',
            'user_id' => $loginUser->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $response = $this->actingAs($owner)->postJson('/grocery/permissions/access-review/evaluate', [
            'employee_id' => $empId,
            'action_key' => 'products.view',
        ]);

        $response->assertOk()->assertJsonPath('decision', 'allowed');
    }
}
