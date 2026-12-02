<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\CustomerAccountReconciliationService;
use Modules\Grocery\Services\CustomerAccountService;
use Modules\Grocery\Services\CustomerLedgerQueryService;
use Modules\Grocery\Services\CustomerService;
use Tests\TestCase;

class CustomerLedgerTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(string $slug = 'mart-g050'): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'G050 Grocery Mart',
            'slug' => $slug,
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_ledger_running_balance_aging_reconciliation_and_cross_business_isolation(): void
    {
        [$owner, $business] = $this->createBusinessContext();
        $customerService = app(CustomerService::class);
        $accountService = app(CustomerAccountService::class);
        $ledgerService = app(CustomerLedgerQueryService::class);
        $reconciler = app(CustomerAccountReconciliationService::class);

        $cust = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Rahim Ahmed', 'customer_type' => 'retail']);

        $ob = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $cust->id,
            'opening_type' => 'receivable',
            'amount' => '12500',
            'opening_date' => '2026-11-01',
            'due_date' => '2026-11-15',
        ]);
        $accountService->postOpeningBalance($ob, $owner->id);

        $ledger = $ledgerService->getLedger($business->id, $cust, null, '2026-12-01');
        $this->assertTrue($ledger['is_initialized']);
        $this->assertSame(0, bccomp($ledger['summary']['closing_balance'], '12500', 6));
        $this->assertSame(0, bccomp($ledger['summary']['gross_receivables'], '12500', 6));
        $this->assertSame(0, bccomp($ledger['aging']['buckets']['overdue_8_30'], '12500', 6));

        $rec = $reconciler->reconcile($business->id, $cust);
        $this->assertTrue($rec['is_reconciled']);

        // HTTP route & export
        $this->actingAs($owner)
            ->get("/grocery/customers/ledger?customer_id={$cust->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Grocery::Customers/Ledger/Index', false));

        $this->actingAs($owner)
            ->get("/grocery/customers/ledger/export?customer_id={$cust->id}")
            ->assertOk();

        // Cross-business rejection
        [$ownerB] = $this->createBusinessContext('mart-g050-b');
        $this->actingAs($ownerB)
            ->get("/grocery/customers/ledger?customer_id={$cust->id}")
            ->assertNotFound();
    }
}
