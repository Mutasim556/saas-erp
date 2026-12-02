<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Services\CustomerAccountService;
use Modules\Grocery\Services\CustomerCollectionService;
use Modules\Grocery\Services\CustomerCreditControlService;
use Modules\Grocery\Services\CustomerService;
use Tests\TestCase;

class CustomerCollectionTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'G051 Grocery Mart',
            'slug' => 'mart-g051',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);

        $cashMethod = PaymentMethod::create(['business_id' => $business->id, 'name' => 'Cash', 'code' => 'CASH', 'method_type' => 'cash', 'status' => 'active']);
        $bkashMethod = PaymentMethod::create(['business_id' => $business->id, 'name' => 'bKash', 'code' => 'BKASH', 'method_type' => 'mobile_wallet', 'status' => 'active']);
        $cashAccount = FinancialAccount::create(['business_id' => $business->id, 'name' => 'Main Cash', 'code' => 'ACC-CASH', 'account_type' => 'cash', 'opening_balance' => '0', 'current_balance' => '0', 'status' => 'active', 'created_by' => $user->id]);
        $bkashAccount = FinancialAccount::create(['business_id' => $business->id, 'name' => 'bKash Merchant', 'code' => 'ACC-BKASH', 'account_type' => 'mobile_wallet', 'opening_balance' => '0', 'current_balance' => '0', 'status' => 'active', 'created_by' => $user->id]);

        return [$user, $business, $cashMethod, $bkashMethod, $cashAccount, $bkashAccount];
    }

    public function test_scenarios_a_b_c_d_e_g_h(): void
    {
        [$owner, $business, $cashMethod, $bkashMethod, $cashAccount, $bkashAccount] = $this->createBusinessContext();
        $customerService = app(CustomerService::class);
        $accountService = app(CustomerAccountService::class);
        $collectionService = app(CustomerCollectionService::class);

        $cust = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Rahim', 'customer_type' => 'retail']);
        $ob = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $cust->id,
            'opening_type' => 'receivable',
            'amount' => '12500',
            'opening_date' => '2026-12-01',
        ]);
        $accountService->postOpeningBalance($ob, $owner->id);

        // Scenario B: Cash 3000 + bKash 2000 -> Remaining due 7500, separate financial account movements
        $col1 = $collectionService->createDraft($business->id, $owner->id, [
            'customer_id' => $cust->id,
            'collection_type' => 'due_collection',
            'collection_date' => '2026-12-01',
            'tenders' => [
                ['payment_method_id' => $cashMethod->id, 'financial_account_id' => $cashAccount->id, 'amount' => '3000'],
                ['payment_method_id' => $bkashMethod->id, 'financial_account_id' => $bkashAccount->id, 'amount' => '2000'],
            ],
        ]);
        $collectionService->postCollection($col1, $owner->id, 'idem-col-1');

        // Scenario G: Repeat same posting -> idempotent
        $collectionService->postCollection($col1->fresh(), $owner->id, 'idem-col-1');

        $this->assertSame(0, bccomp((string) $cashAccount->fresh()->current_balance, '3000', 6));
        $this->assertSame(0, bccomp((string) $bkashAccount->fresh()->current_balance, '2000', 6));
        $summary = $accountService->getAccountSummary($business->id, $cust->id);
        $this->assertSame(0, bccomp($summary['gross_receivables'], '7500', 6));

        // Scenario D: Overpayment 9500 against 7500 due -> remaining due 0, new advance 2000
        // Also Scenario H: Suspend credit first -> collection still permitted
        app(CustomerCreditControlService::class)->suspend($cust, $owner->id, 'Overdue');
        $col2 = $collectionService->createDraft($business->id, $owner->id, [
            'customer_id' => $cust->id,
            'collection_type' => 'due_collection',
            'collection_date' => '2026-12-01',
            'tenders' => [
                ['payment_method_id' => $cashMethod->id, 'financial_account_id' => $cashAccount->id, 'amount' => '9500'],
            ],
        ]);
        $collectionService->postCollection($col2, $owner->id);

        $summaryAfter = $accountService->getAccountSummary($business->id, $cust->id);
        $this->assertSame(0, bccomp($summaryAfter['gross_receivables'], '0', 6));
        $this->assertSame(0, bccomp($summaryAfter['available_advances'], '2000', 6));

        // HTTP routes
        $this->actingAs($owner)->get('/grocery/customer-collections')->assertOk();
        $this->actingAs($owner)->get('/grocery/customer-collections/export')->assertOk();
    }

    public function test_multiple_obligation_automatic_and_manual_allocation(): void
    {
        [$owner, $business, $cashMethod, , $cashAccount] = $this->createBusinessContext();
        $customerService = app(CustomerService::class);
        $accountService = app(CustomerAccountService::class);
        $collectionService = app(CustomerCollectionService::class);

        // 1. Automatic oldest-first allocation: A=250, B=250, Payment=300 -> A=0 (settled), B=200 (partially_settled)
        $custAuto = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Auto Alloc', 'customer_type' => 'retail']);
        $obA = \Modules\Grocery\Models\CustomerReceivableObligation::create([
            'business_id' => $business->id,
            'customer_id' => $custAuto->id,
            'source_type' => \Modules\Grocery\Models\CustomerOpeningBalance::class,
            'source_id' => 1,
            'reference_number' => 'INV-A',
            'original_amount' => '250.000000',
            'remaining_amount' => '250.000000',
            'due_date' => '2026-11-10',
            'status' => 'open',
        ]);
        $obB = \Modules\Grocery\Models\CustomerReceivableObligation::create([
            'business_id' => $business->id,
            'customer_id' => $custAuto->id,
            'source_type' => \Modules\Grocery\Models\CustomerOpeningBalance::class,
            'source_id' => 2,
            'reference_number' => 'INV-B',
            'original_amount' => '250.000000',
            'remaining_amount' => '250.000000',
            'due_date' => '2026-11-20',
            'status' => 'open',
        ]);

        $colAuto = $collectionService->createDraft($business->id, $owner->id, [
            'customer_id' => $custAuto->id,
            'collection_type' => 'due_collection',
            'collection_date' => '2026-12-01',
            'tenders' => [['payment_method_id' => $cashMethod->id, 'financial_account_id' => $cashAccount->id, 'amount' => '300']],
        ]);
        $collectionService->postCollection($colAuto, $owner->id);

        $this->assertSame('settled', $obA->fresh()->status);
        $this->assertSame(0, bccomp((string) $obA->fresh()->remaining_amount, '0', 6));
        $this->assertSame('partially_settled', $obB->fresh()->status);
        $this->assertSame(0, bccomp((string) $obB->fresh()->remaining_amount, '200', 6));
        $this->assertSame(0, bccomp($accountService->getAccountSummary($business->id, $custAuto->id)['gross_receivables'], '200', 6));

        // 2. Manual allocation: A=150, B=150 -> both retain 100
        $custManual = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Manual Alloc', 'customer_type' => 'retail']);
        $obM1 = \Modules\Grocery\Models\CustomerReceivableObligation::create([
            'business_id' => $business->id,
            'customer_id' => $custManual->id,
            'source_type' => \Modules\Grocery\Models\CustomerOpeningBalance::class,
            'source_id' => 3,
            'reference_number' => 'INV-M1',
            'original_amount' => '250.000000',
            'remaining_amount' => '250.000000',
            'due_date' => '2026-11-10',
            'status' => 'open',
        ]);
        $obM2 = \Modules\Grocery\Models\CustomerReceivableObligation::create([
            'business_id' => $business->id,
            'customer_id' => $custManual->id,
            'source_type' => \Modules\Grocery\Models\CustomerOpeningBalance::class,
            'source_id' => 4,
            'reference_number' => 'INV-M2',
            'original_amount' => '250.000000',
            'remaining_amount' => '250.000000',
            'due_date' => '2026-11-20',
            'status' => 'open',
        ]);

        $colManual = $collectionService->createDraft($business->id, $owner->id, [
            'customer_id' => $custManual->id,
            'collection_type' => 'due_collection',
            'collection_date' => '2026-12-01',
            'tenders' => [['payment_method_id' => $cashMethod->id, 'financial_account_id' => $cashAccount->id, 'amount' => '300']],
            'allocations' => [
                ['obligation_id' => $obM1->id, 'allocated_amount' => '150'],
                ['obligation_id' => $obM2->id, 'allocated_amount' => '150'],
            ],
        ]);
        $collectionService->postCollection($colManual, $owner->id);

        $this->assertSame('partially_settled', $obM1->fresh()->status);
        $this->assertSame(0, bccomp((string) $obM1->fresh()->remaining_amount, '100', 6));
        $this->assertSame('partially_settled', $obM2->fresh()->status);
        $this->assertSame(0, bccomp((string) $obM2->fresh()->remaining_amount, '100', 6));
        $this->assertSame(0, bccomp($accountService->getAccountSummary($business->id, $custManual->id)['gross_receivables'], '200', 6));
    }
}
