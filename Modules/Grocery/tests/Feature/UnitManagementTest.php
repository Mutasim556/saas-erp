<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class UnitManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['grocery.units.view', 'grocery.units.create', 'grocery.units.update', 'grocery.units.delete'] as $perm) {
            Gate::define($perm, fn () => true);
        }
    }

    protected function createBusinessUser(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Dhaka Fresh Mart',
            'slug' => 'dhaka-fresh-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);
        $user->update(['active_business_id' => $business->id]);

        $business->memberships()->create([
            'user_id' => $user->id,
            'role' => BusinessRole::Owner->value,
            'status' => MembershipStatus::Active->value,
        ]);

        return [$user, $business];
    }

    public function test_authenticated_user_can_view_units_index(): void
    {
        [$user, $business] = $this->createBusinessUser();

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->get(route('grocery.units.index'))
            ->assertOk();
    }

    public function test_user_can_create_a_measurement_unit_with_auto_generated_code_and_decimal_precision(): void
    {
        [$user, $business] = $this->createBusinessUser();

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.units.store'), [
                'name' => 'Kilogram',
                'name_bn' => 'কেজি',
                'short_name' => 'kg',
                'short_name_bn' => 'কেজি',
                'unit_type' => 'weight',
                'allow_decimal' => true,
                'decimal_precision' => 3,
                'is_base_unit' => true,
            ])
            ->assertRedirect(route('grocery.units.index'));

        $unit = Unit::where('business_id', $business->id)->where('short_name', 'kg')->first();
        $this->assertNotNull($unit);
        $this->assertSame('UNIT-001', $unit->code);
        $this->assertTrue($unit->allow_decimal);
        $this->assertSame(3, $unit->decimal_precision);
        $this->assertTrue($unit->is_base_unit);
    }

    public function test_decimal_precision_is_forced_to_zero_when_allow_decimal_is_false(): void
    {
        [$user, $business] = $this->createBusinessUser();

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.units.store'), [
                'name' => 'Piece',
                'short_name' => 'pcs',
                'unit_type' => 'count',
                'allow_decimal' => false,
                'decimal_precision' => 3,
            ])
            ->assertRedirect(route('grocery.units.index'));

        $unit = Unit::where('business_id', $business->id)->where('short_name', 'pcs')->first();
        $this->assertFalse($unit->allow_decimal);
        $this->assertSame(0, $unit->decimal_precision);
    }

    public function test_user_can_toggle_unit_status_and_archive_restore(): void
    {
        [$user, $business] = $this->createBusinessUser();

        $unit = Unit::create([
            'business_id' => $business->id,
            'name' => 'Liter',
            'short_name' => 'L',
            'code' => 'UNIT-001',
            'unit_type' => 'volume',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
        ]);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->patch(route('grocery.units.status', $unit), ['status' => 'inactive'])
            ->assertRedirect();

        $this->assertSame('inactive', $unit->fresh()->status->value);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->patch(route('grocery.units.archive', $unit))
            ->assertRedirect();

        $this->assertSame('archived', $unit->fresh()->status->value);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->patch(route('grocery.units.restore', $unit))
            ->assertRedirect();

        $this->assertSame('active', $unit->fresh()->status->value);
    }

    public function test_user_can_import_bangladesh_grocery_unit_templates_without_duplicates(): void
    {
        [$user, $business] = $this->createBusinessUser();

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.units.import-templates'))
            ->assertRedirect();

        $this->assertSame(26, Unit::where('business_id', $business->id)->count());

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.units.import-templates'))
            ->assertRedirect();

        $this->assertSame(26, Unit::where('business_id', $business->id)->count());
    }

    public function test_user_cannot_view_another_business_unit(): void
    {
        [$user, $business] = $this->createBusinessUser();

        $otherBusiness = Business::create([
            'name' => 'Other Mart',
            'slug' => 'other-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $otherUnit = Unit::create([
            'business_id' => $otherBusiness->id,
            'name' => 'Gram',
            'short_name' => 'g',
            'code' => 'UNIT-001',
            'unit_type' => 'weight',
            'status' => 'active',
        ]);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->get(route('grocery.units.show', $otherUnit))
            ->assertForbidden();
    }
}
