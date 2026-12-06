<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Modules\Grocery\Models\FinancialPeriod;
use Modules\Grocery\Services\FinancialClosingService;
use Tests\TestCase;

class FinancialClosingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_financial_closing_routes(): void
    {
        $this->get('/grocery/financial-closing')->assertRedirect('/login');
        $this->get('/grocery/financial-closing/periods')->assertRedirect('/login');
    }

    public function test_authorized_user_can_create_close_reopen_and_version_financial_period(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Closing Test Mart',
            'slug' => 'closing-test-mart',
            'code' => 'CTM-1',
            'status' => 'active',
            'currency' => 'BDT',
            'timezone' => 'Asia/Dhaka',
            'created_by' => $owner->id,
        ]);

        BusinessUser::create([
            'business_id' => $business->id,
            'user_id' => $owner->id,
            'role' => 'owner',
            'status' => 'active',
            'joined_at' => now(),
        ]);

        $this->actingAs($owner)->withSession(['active_business_id' => $business->id]);

        $this->get('/grocery/financial-closing')->assertOk();
        $this->get('/grocery/financial-closing/daily')->assertOk();
        $this->get('/grocery/financial-closing/monthly')->assertOk();
        $this->get('/grocery/financial-closing/annual')->assertOk();
        $this->get('/grocery/financial-closing/periods')->assertOk();

        $this->post('/grocery/financial-closing/periods', [
            'name' => 'Nov 2026',
            'period_type' => 'monthly',
            'start_date' => '2026-11-01',
            'end_date' => '2026-11-30',
        ])->assertRedirect();

        $period = FinancialPeriod::where('business_id', $business->id)->firstOrFail();

        $this->post("/grocery/financial-closing/periods/{$period->id}/close")->assertRedirect();
        $period->refresh();
        $this->assertEquals('closed', $period->status);
        $this->assertEquals(1, $period->closing_version);
        $this->assertTrue(app(FinancialClosingService::class)->isDateLocked($business->id, '2026-11-15'));

        $this->get("/grocery/financial-closing/periods/{$period->id}/pdf")->assertOk();

        $this->post("/grocery/financial-closing/periods/{$period->id}/reopen", [
            'reason' => 'Adjust November utility bill',
        ])->assertRedirect();
        $this->assertEquals('reopened', $period->fresh()->status);

        $this->post("/grocery/financial-closing/periods/{$period->id}/close")->assertRedirect();
        $this->assertEquals(2, $period->fresh()->closing_version);
        $this->assertEquals(2, $period->snapshots()->count());
    }
}
