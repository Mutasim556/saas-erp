<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AppearanceUpdateTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_update_appearance_preferences(): void
    {
        $this->patch(route('appearance.update'), [
            'color_theme' => 'indigo',
            'appearance_mode' => 'dark',
        ])->assertRedirect(route('login'));
    }

    public function test_authenticated_user_can_save_valid_appearance_preferences(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->patch(route('appearance.update'), [
                'color_theme' => 'ocean',
                'appearance_mode' => 'dark',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'color_theme' => 'ocean',
            'appearance_mode' => 'dark',
        ]);
    }

    public function test_invalid_theme_or_mode_is_rejected(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->patch(route('appearance.update'), [
                'color_theme' => 'javascript:alert(1)',
                'appearance_mode' => 'invalid-mode',
            ])
            ->assertSessionHasErrors(['color_theme', 'appearance_mode']);
    }
}
