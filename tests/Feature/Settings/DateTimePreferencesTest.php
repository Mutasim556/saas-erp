<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use App\Services\DateTimePreferenceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Tests\TestCase;

class DateTimePreferencesTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_date_time_settings(): void
    {
        $this->get('/settings/date-time')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_and_update_date_time_preferences(): void
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Date Time Test Mart',
            'slug' => 'date-time-test-mart',
            'code' => 'DTTM-1',
            'status' => 'active',
            'currency' => 'BDT',
            'timezone' => 'Asia/Dhaka',
            'created_by' => $user->id,
        ]);

        BusinessUser::create([
            'business_id' => $business->id,
            'user_id' => $user->id,
            'role' => 'owner',
            'status' => 'active',
            'joined_at' => now(),
        ]);

        $this->actingAs($user)
            ->withSession(['current_business_id' => $business->id])
            ->get('/settings/date-time')
            ->assertOk();

        $this->actingAs($user)
            ->withSession(['current_business_id' => $business->id])
            ->patch('/settings/date-time', [
                'scope' => 'business',
                'display_mode' => 'date_time',
                'date_format' => 'DD/MM/YYYY',
                'time_format' => '24h_seconds',
                'separator' => 'pipe',
                'language' => 'en',
                'numerals' => 'en',
                'enforce_business_default' => false,
                'use_business_default' => true,
            ])
            ->assertRedirect();

        $service = app(DateTimePreferenceService::class);
        $resolved = $service->resolve($business->id, $user->id, 'Asia/Dhaka');

        $this->assertSame('DD/MM/YYYY', $resolved['date_format']);
        $this->assertSame('24h_seconds', $resolved['time_format']);
        $this->assertSame('24/11/2026 | 15:45:28', $service->formatDateTime('2026-11-24 15:45:28', $resolved));
    }
}
