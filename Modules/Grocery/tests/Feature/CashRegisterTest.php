<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\CashRegister;
use Modules\Grocery\Services\CashRegisterService;
use Tests\TestCase;

class CashRegisterTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected int $businessId;
    protected CashRegister $register;
    protected CashRegisterService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->businessId = DB::table('businesses')->insertGetId([
            'name' => 'Test Cash Register Biz',
            'slug' => 'test-cash-register-biz-' . uniqid(),
            'created_by' => $this->user->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('business_users')->insert([
            'business_id' => $this->businessId,
            'user_id' => $this->user->id,
            'role' => 'owner',
            'status' => 'active',
        ]);

        $this->register = CashRegister::create([
            'business_id' => $this->businessId,
            'name' => 'Counter 01',
            'code' => 'CNT-01',
            'default_opening_float' => 5000,
            'status' => 'available',
            'is_active' => true,
            'created_by' => $this->user->id,
        ]);

        $this->service = app(CashRegisterService::class);
    }

    public function test_w1_open_shift_and_w12_duplicate_shift_prevention(): void
    {
        $shift = $this->service->openShift($this->businessId, $this->user->id, [
            'cash_register_id' => $this->register->id,
            'opening_cash' => 5000,
            'opening_source' => 'carried_forward',
        ]);

        $this->assertEquals('open', $shift->status);
        $this->assertEquals(5000.00, (float) $shift->expected_closing_cash);

        $this->expectException(ValidationException::class);
        $this->service->openShift($this->businessId, $this->user->id, [
            'cash_register_id' => $this->register->id,
            'opening_cash' => 5000,
        ]);
    }

    public function test_w8_cash_movements_and_shortage_closing(): void
    {
        $shift = $this->service->openShift($this->businessId, $this->user->id, [
            'cash_register_id' => $this->register->id,
            'opening_cash' => 5000,
        ]);

        $this->service->recordCashMovement($shift, $this->user->id, 'in', [
            'amount' => 1000,
            'reason' => 'Additional float',
        ]);

        $this->service->recordCashMovement($shift, $this->user->id, 'out', [
            'amount' => 500,
            'reason' => 'Safe drop',
        ]);

        $closed = $this->service->closeShift($shift, $this->user->id, [
            'counted_closing_cash' => 5450,
            'closing_disposition' => 'retain_float',
        ]);

        $this->assertEquals('closed', $closed->status);
        $this->assertEquals('shortage', $closed->reconciliation_status);
        $this->assertNull($closed->approved_at);
        $this->assertEquals(5500.00, (float) $closed->expected_closing_cash);
        $this->assertEquals(5450.00, (float) $closed->counted_closing_cash);
        $this->assertEquals(-50.00, (float) $closed->difference_amount);
    }

    public function test_w10_balanced_closing(): void
    {
        $shift = $this->service->openShift($this->businessId, $this->user->id, [
            'cash_register_id' => $this->register->id,
            'opening_cash' => 5000,
        ]);

        $closed = $this->service->closeShift($shift, $this->user->id, [
            'counted_closing_cash' => 5000,
        ]);

        $this->assertEquals('balanced', $closed->reconciliation_status);
        $this->assertEquals(0.00, (float) $closed->difference_amount);
    }

    public function test_cash_register_routes_render(): void
    {
        $this->actingAs($this->user)->withSession(['active_business_id' => $this->businessId]);

        $this->get('/grocery/cash-registers')->assertOk();
        $this->get('/grocery/cash-registers/registers')->assertOk();
        $this->get('/grocery/cash-registers/history')->assertOk();
        $this->get('/grocery/cash-registers/movements')->assertOk();
    }
    public function test_a_separate_owner_approves_a_closed_variance_without_altering_the_count(): void
    {
        $shift = $this->service->openShift($this->businessId, $this->user->id, [
            'cash_register_id' => $this->register->id,
            'opening_cash' => '50.10',
        ]);
        $closed = $this->service->closeShift($shift, $this->user->id, ['counted_closing_cash' => '50.01']);
        $path = '/grocery/cash-registers/shifts/' . $shift->id . '/approve-variance';
        $session = ['active_business_id' => $this->businessId];

        $this->actingAs($this->user)->withSession($session)->postJson($path)->assertForbidden();
        $this->postJson('/grocery/cash-registers/shifts/' . $shift->id . '/count', [
            'counted_total' => '50.10',
        ])->assertUnprocessable();

        $reviewer = User::factory()->create();
        DB::table('business_users')->insert([
            'business_id' => $this->businessId,
            'user_id' => $reviewer->id,
            'role' => 'owner',
            'status' => 'active',
        ]);
        $this->actingAs($reviewer)->withSession($session)->post($path)->assertRedirect();

        $closed->refresh();
        $this->assertEquals($reviewer->id, $closed->approved_by);
        $this->assertSame('-0.09', $closed->difference_amount);
        $this->assertSame('50.01', $closed->counted_closing_cash);
        $this->assertSame(1, $closed->counts()->count());
    }
    public function test_cash_movement_retries_are_idempotent_and_cross_business_requests_are_rejected(): void
    {
        $shift = $this->service->openShift($this->businessId, $this->user->id, [
            'cash_register_id' => $this->register->id,
            'opening_cash' => '12.30',
        ]);
        $payload = ['amount' => '0.15', 'reason' => 'Verified custody adjustment', 'request_id' => (string) Str::uuid()];
        $path = '/grocery/cash-registers/shifts/' . $shift->id . '/cash-in';

        $this->actingAs($this->user)->withSession(['active_business_id' => $this->businessId]);
        $this->post($path, $payload)->assertRedirect();
        $this->post($path, $payload)->assertRedirect();
        $this->postJson($path, array_replace($payload, ['amount' => '0.16']))->assertUnprocessable();
        $outsider = User::factory()->create();
        $otherBusinessId = DB::table('businesses')->insertGetId([
            'name' => 'Other register business',
            'slug' => 'other-register-business',
            'created_by' => $outsider->id,
        ]);
        DB::table('business_users')->insert([
            'business_id' => $otherBusinessId,
            'user_id' => $outsider->id,
            'role' => 'owner',
            'status' => 'active',
        ]);
        $this->actingAs($outsider)->withSession(['active_business_id' => $otherBusinessId])
            ->postJson($path, $payload)->assertNotFound();

        $this->assertSame('12.45', $shift->fresh()->expected_closing_cash);
        $this->assertSame(1, $shift->movements()->count());
    }
}
