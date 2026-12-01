<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\CustomerAccountService;
use Modules\Grocery\Services\CustomerService;
use Modules\Grocery\Services\CustomerStatementService;
use Tests\TestCase;

class CustomerStatementTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(string $slug = 'mart-g052'): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'G052 Grocery Mart',
            'slug' => $slug,
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_statement_generation_exports_and_cross_business_isolation(): void
    {
        [$owner, $business] = $this->createBusinessContext();
        $customerService = app(CustomerService::class);
        $accountService = app(CustomerAccountService::class);
        $statementService = app(CustomerStatementService::class);

        $cust = $customerService->createCustomer($business->id, $owner->id, ['name' => 'Karim', 'customer_type' => 'retail']);
        $ob = $accountService->createDraft($business->id, $owner->id, [
            'customer_id' => $cust->id,
            'opening_type' => 'receivable',
            'amount' => '12500',
            'opening_date' => '2026-12-01',
        ]);
        $accountService->postOpeningBalance($ob, $owner->id);

        $statement = $statementService->generateCustomerStatement($business->id, $cust);
        $this->assertTrue($statement['is_initialized']);
        $this->assertSame(0, bccomp($statement['summary']['closing_balance'], '12500', 6));

        $this->actingAs($owner)
            ->get("/grocery/customers/statements?customer_id={$cust->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Grocery::Customers/Statements/Index', false));

        $this->actingAs($owner)->get("/grocery/customers/statements/export?customer_id={$cust->id}&format=csv")->assertOk();
        $this->actingAs($owner)->get("/grocery/customers/statements/export?customer_id={$cust->id}&format=xlsx")->assertOk();

        // Cross-business rejection
        [$ownerB] = $this->createBusinessContext('mart-g052-b');
        $this->actingAs($ownerB)->get("/grocery/customers/statements?customer_id={$cust->id}")->assertNotFound();
    }
}
