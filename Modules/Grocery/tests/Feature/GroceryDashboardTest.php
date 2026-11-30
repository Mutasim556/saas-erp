<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Modules\Business\Actions\CreateBusinessAction;
use Tests\TestCase;

class GroceryDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_login(): void
    {
        $response = $this->get(route('grocery.dashboard'));

        $response->assertRedirect(route('login'));
    }

    public function test_authenticated_user_without_business_is_redirected_to_onboarding(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get(route('grocery.dashboard'));

        $response->assertRedirect(route('business.onboarding'));
    }

    public function test_authenticated_users_with_active_business_can_view_grocery_welcome_page(): void
    {
        $user = User::factory()->create();
        app(CreateBusinessAction::class)->execute($user, ['name' => 'Test Grocery']);

        $response = $this->actingAs($user)->get(route('grocery.dashboard'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Grocery::Dashboard/Index', false)
            ->where('module.name', 'Grocery')
            ->where('module.identifier', 'grocery')
            ->where('module.version', '1.0.0')
            ->where('module.currency', 'BDT')
            ->where('module.timezone', 'Asia/Dhaka')
            ->where('business.current.name', 'Test Grocery')
        );
    }
}
