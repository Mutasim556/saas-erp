<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\CustomerAccountService;
use Modules\Grocery\Services\CustomerCreditControlService;
use Modules\Grocery\Services\CustomerCreditValidationService;
use Modules\Grocery\Services\CustomerGroupService;
use Modules\Grocery\Services\CustomerService;
use Tests\TestCase;

class CustomerCreditControlTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(string $slug = 'mart-g049'): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'G049 Grocery Mart',
            'slug' => $slug,
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_scenarios_a_b_c_d_e_g_h_i_j(): void
    {
        [$owner, $business] = $this->createBusinessContext();
        $customerService = app(CustomerService::class);
        $accountService = app(CustomerAccountService::class);
        $controlService = app(CustomerCreditControlService::class);
        $validator = app(CustomerCreditValidationService::class);

        $rahim = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Rahim Ahmed', 'customer_type' => 'retail']);
        $ob = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $rahim->id,
            'opening_type' => 'receivable',
            'amount' => '12500',
            'opening_date' => '2026-12-01',
        ]);
        $accountService->postOpeningBalance($ob, $owner->id);

        $controlService->saveCustomerPolicy($rahim, $owner->id, [
            'authorization_status' => 'approved',
            'credit_limit' => '20000',
            'credit_period_days' => 30,
            'overdue_policy' => 'block',
        ]);

        // Scenario A: Limit 20000, Exposure 12500 -> Unused 7500
        $resA = $validator->validate($business->id, $rahim, '0', '0', '0');
        $this->assertSame(0, bccomp($resA['available_unused_limit'], '7500', 6));

        // Scenario B: Sale 10000, Paid 3000 -> New 7000, Projected 19500 -> Approved + Due 2026-12-31
        $resB = $validator->validate($business->id, $rahim, '10000', '3000', '0', Carbon::parse('2026-12-01', 'Asia/Dhaka'));
        $this->assertTrue($resB['approved']);
        $this->assertSame(0, bccomp($resB['projected_exposure'], '19500', 6));
        $this->assertSame('2026-12-31', $resB['effective_due_date']);

        // Scenario C: Sale 10000, Paid 0 -> Projected 22500 -> Rejected, Excess 2500
        $resC = $validator->validate($business->id, $rahim, '10000', '0', '0');
        $this->assertFalse($resC['approved']);
        $this->assertSame(0, bccomp($resC['over_limit_amount'], '2500', 6));

        // Scenario D & E: Suspended credit blocks credit sale, allows fully paid sale
        $controlService->suspend($rahim, $owner->id, 'Late payment');
        $resD = $validator->validate($business->id, $rahim, '1000', '0', '0');
        $this->assertFalse($resD['approved']);
        $resE = $validator->validate($business->id, $rahim, '1000', '1000', '0');
        $this->assertTrue($resE['approved']);

        // Scenario G: Reinstate and lower limit below exposure -> over-limit, exposure unchanged
        $controlService->reinstate($rahim, $owner->id, 'Reviewed');
        $controlService->saveCustomerPolicy($rahim, $owner->id, ['authorization_status' => 'approved', 'credit_limit' => '10000']);
        $resG = $validator->validate($business->id, $rahim, '1', '0', '0');
        $this->assertFalse($resG['approved']);
        $this->assertSame(0, bccomp($resG['current_exposure'], '12500', 6));

        // Scenario H: Group recommends credit without individual authorization -> rejected
        $group = app(CustomerGroupService::class)->createGroup($business->id, $owner->id, ['name' => 'Wholesale', 'icon' => 'store', 'color' => 'indigo', 'pricing_preference' => 'wholesale', 'credit_preference' => 'recommended']);
        $unauth = $customerService->createCustomer($business->id, $owner->id, ['name' => 'No Auth', 'customer_type' => 'wholesale', 'customer_group_id' => $group->id]);
        $resH = $validator->validate($business->id, $unauth, '500', '0', '0');
        $this->assertFalse($resH['approved']);

        // Scenario I: Uninitialized account -> rejected for credit
        $this->assertFalse($resH['is_initialized']);

        // Scenario J: Requested advance exceeds available advance -> rejected
        $resJ = $validator->validate($business->id, $rahim, '500', '0', '100');
        $this->assertFalse($resJ['approved']);
    }
}
