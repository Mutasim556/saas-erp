<?php

namespace Modules\Business\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\BusinessStatus;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Tests\TestCase;

class BusinessManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_business_routes(): void
    {
        $this->get(route('business.onboarding'))->assertRedirect(route('login'));
        $this->get(route('business.index'))->assertRedirect(route('login'));
        $this->get(route('business.create'))->assertRedirect(route('login'));
    }

    public function test_user_can_complete_business_onboarding_and_create_owner_membership(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('business.onboarding.store'), [
            'name' => 'Dhaka Fresh Mart',
            'name_bn' => 'ঢাকা ফ্রেশ মার্ট',
            'phone' => '01712345678',
            'email' => 'mart@example.com',
            'currency' => 'BDT',
            'timezone' => 'Asia/Dhaka',
            'locale' => 'en',
        ]);

        $response->assertRedirect(route('grocery.dashboard'));

        $this->assertDatabaseHas('businesses', [
            'name' => 'Dhaka Fresh Mart',
            'phone' => '+8801712345678',
            'currency' => 'BDT',
            'timezone' => 'Asia/Dhaka',
            'status' => BusinessStatus::Active->value,
            'created_by' => $user->id,
        ]);

        $business = Business::where('name', 'Dhaka Fresh Mart')->firstOrFail();

        $this->assertDatabaseHas('business_users', [
            'business_id' => $business->id,
            'user_id' => $user->id,
            'role' => BusinessRole::Owner->value,
            'status' => MembershipStatus::Active->value,
        ]);
    }

    public function test_duplicate_business_names_generate_unique_slugs(): void
    {
        $user = User::factory()->create();
        $action = app(CreateBusinessAction::class);

        $first = $action->execute($user, ['name' => 'Green Mart']);
        $second = $action->execute($user, ['name' => 'Green Mart']);

        $this->assertNotEquals($first->slug, $second->slug);
        $this->assertSame('green-mart', $first->slug);
        $this->assertSame('green-mart-1', $second->slug);
    }

    public function test_user_cannot_view_edit_or_switch_to_another_users_business(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $business = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Owner Store']);

        $this->actingAs($otherUser)->get(route('business.show', $business))->assertForbidden();
        $this->actingAs($otherUser)->get(route('business.edit', $business))->assertForbidden();
        $this->actingAs($otherUser)->post(route('business.switch', $business))->assertForbidden();
    }

    public function test_owner_can_switch_between_active_businesses_but_not_archived(): void
    {
        $user = User::factory()->create();
        $action = app(CreateBusinessAction::class);

        $first = $action->execute($user, ['name' => 'First Store']);
        $second = $action->execute($user, ['name' => 'Second Store']);
        $archived = $action->execute($user, ['name' => 'Old Store']);
        $archived->update(['status' => BusinessStatus::Archived]);

        $this->actingAs($user)
            ->post(route('business.switch', $first))
            ->assertRedirect(route('grocery.dashboard'));

        $this->assertSame($first->id, session('active_business_id'));

        $this->actingAs($user)
            ->post(route('business.switch', $archived))
            ->assertForbidden();
    }

    public function test_sole_owner_cannot_delete_account_while_active_business_exists(): void
    {
        $user = User::factory()->create();
        app(CreateBusinessAction::class)->execute($user, ['name' => 'Sole Owner Store']);

        $response = $this->actingAs($user)->delete('/settings/profile', [
            'password' => 'password',
        ]);

        $response->assertSessionHasErrors('password');
        $this->assertNotNull($user->fresh());
    }
}
