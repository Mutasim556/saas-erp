<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use App\Services\LocalizationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LocalizationPreferencesTest extends TestCase
{
    use RefreshDatabase;

    public function test_localization_settings_page_can_be_rendered(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get('/settings/localization');

        $response->assertOk();
    }

    public function test_localization_preferences_can_be_updated_and_persisted(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->put('/settings/localization', [
            'locale' => 'bn',
            'numeral_style' => 'bengali',
            'number_grouping' => 'south_asian',
            'currency_display' => 'symbol_suffix',
            'document_language' => 'bilingual',
        ]);

        $response->assertRedirect();

        $this->assertDatabaseHas('localization_preferences', [
            'user_id' => $user->id,
            'locale' => 'bn',
            'numeral_style' => 'bengali',
            'number_grouping' => 'south_asian',
            'currency_display' => 'symbol_suffix',
            'document_language' => 'bilingual',
        ]);
    }

    public function test_topbar_locale_switch_updates_locale(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post('/localization/switch', [
            'locale' => 'bn',
        ]);

        $response->assertRedirect();

        $this->assertDatabaseHas('localization_preferences', [
            'user_id' => $user->id,
            'locale' => 'bn',
        ]);
    }

    public function test_localization_service_formats_numbers_and_currency(): void
    {
        $service = app(LocalizationService::class);

        $this->assertSame('12,34,567.89', $service->formatNumber(1234567.89, 2, [
            'number_grouping' => 'south_asian',
            'numeral_style' => 'latin',
        ]));

        $this->assertSame('১২,৩৪,৫৬৭.৮৯', $service->formatNumber(1234567.89, 2, [
            'number_grouping' => 'south_asian',
            'numeral_style' => 'bengali',
        ]));

        $this->assertSame('৳ ১,২৫,৪৫০.০০', $service->formatCurrency(125450, [
            'number_grouping' => 'south_asian',
            'numeral_style' => 'bengali',
            'currency_display' => 'symbol_prefix',
        ]));
    }
}
