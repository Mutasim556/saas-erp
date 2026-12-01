<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerOpeningBalance;
use Modules\Grocery\Services\CustomerAccountService;
use Modules\Grocery\Services\CustomerService;
use Tests\TestCase;

class CustomerOpeningBalanceTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(string $slug = 'mart-g048'): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'G048 Grocery Mart',
            'slug' => $slug,
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_scenarios_a_b_c_d_e_g_and_i(): void
    {
        [$owner, $business] = $this->createBusinessContext();
        $accountService = app(CustomerAccountService::class);
        $customerService = app(CustomerService::class);

        $custA = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Rahim Ahmed', 'customer_type' => 'retail']);
        $custB = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Green Leaf Restaurant', 'customer_type' => 'wholesale']);
        $custC = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Zero Buyer', 'customer_type' => 'retail']);
        $custD = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Uninitialized Buyer', 'customer_type' => 'retail']);
        $walkIn = $customerService->ensureWalkInCustomer($business->id, $owner->id);

        // Scenario D: Uninitialized customer
        $summaryD = $accountService->getAccountSummary($business->id, $custD->id);
        $this->assertFalse($summaryD['is_initialized']);

        // Scenario G: Draft has no posted financial effect
        $draftA = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $custA->id,
            'opening_type' => 'receivable',
            'amount' => '12500',
            'opening_date' => '2026-12-01',
        ]);
        $this->assertSame('COB-000001', $draftA->reference_number);
        $this->assertFalse($accountService->getAccountSummary($business->id, $custA->id)['is_initialized']);

        // Scenario A: Opening receivable 12500 BDT -> net +12500
        $accountService->postOpeningBalance($draftA, $owner->id, 'idem-a');
        $summaryA = $accountService->getAccountSummary($business->id, $custA->id);
        $this->assertTrue($summaryA['is_initialized']);
        $this->assertSame(0, bccomp($summaryA['gross_receivables'], '12500', 6));
        $this->assertSame(0, bccomp($summaryA['net_position'], '12500', 6));

        // Scenario E: Repeat identical posting -> idempotent, one financial effect
        $accountService->postOpeningBalance($draftA->fresh(), $owner->id, 'idem-a');
        $this->assertSame(1, $custA->hasMany(\Modules\Grocery\Models\CustomerAccountEntry::class, 'customer_id')->count());

        // Scenario B: Opening advance 5000 BDT -> net -5000
        $draftB = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $custB->id,
            'opening_type' => 'advance',
            'amount' => '5000',
            'opening_date' => '2026-12-01',
        ]);
        $accountService->postOpeningBalance($draftB, $owner->id, 'idem-b');
        $summaryB = $accountService->getAccountSummary($business->id, $custB->id);
        $this->assertSame(0, bccomp($summaryB['available_advances'], '5000', 6));
        $this->assertSame(0, bccomp($summaryB['net_position'], '-5000', 6));

        // Scenario C: Confirmed zero initialization
        $draftC = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $custC->id,
            'opening_type' => 'confirmed_zero',
            'opening_date' => '2026-12-01',
        ]);
        $accountService->postOpeningBalance($draftC, $owner->id, 'idem-c');
        $summaryC = $accountService->getAccountSummary($business->id, $custC->id);
        $this->assertTrue($summaryC['is_initialized']);
        $this->assertSame('confirmed_zero', $summaryC['initialization_type']);
        $this->assertSame(0, bccomp($summaryC['net_position'], '0', 6));

        // Scenario I: Walk-in customer rejected
        $this->expectException(ValidationException::class);
        $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $walkIn->id,
            'opening_type' => 'receivable',
            'amount' => '100',
            'opening_date' => '2026-12-01',
        ]);
    }

    public function test_scenario_k_consumed_advance_reversal_is_blocked(): void
    {
        [$owner, $business] = $this->createBusinessContext('mart-rev');
        $accountService = app(CustomerAccountService::class);
        $customer = app(CustomerService::class)->createCustomer($business->id, $owner->id, ['name' => 'Advance Buyer', 'customer_type' => 'retail']);

        $ob = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $customer->id,
            'opening_type' => 'advance',
            'amount' => '2000',
            'opening_date' => '2026-12-01',
        ]);
        $accountService->postOpeningBalance($ob, $owner->id);

        // Simulate consumption of advance
        CustomerAdvanceCredit::query()
            ->where('source_type', CustomerOpeningBalance::class)
            ->where('source_id', $ob->id)
            ->update(['remaining_amount' => '500.000000', 'status' => 'partially_used']);

        $this->expectException(ValidationException::class);
        $accountService->reverseOpeningBalance($ob->fresh(), $owner->id, 'Mistake');
    }
}
