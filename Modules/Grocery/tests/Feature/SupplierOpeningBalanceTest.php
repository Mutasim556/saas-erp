<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierAccountBalance;
use Modules\Grocery\Models\SupplierOpeningBalance;
use Tests\TestCase;

class SupplierOpeningBalanceTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner']);

        $supplier = Supplier::create([
            'business_id' => $business->id,
            'supplier_code' => 'SUP-000001',
            'name' => 'Bengal Rice Traders',
            'payment_terms_type' => 'credit',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        return compact('user', 'business', 'supplier');
    }

    public function test_guests_cannot_access_supplier_opening_balance_pages(): void
    {
        $this->get('/grocery/supplier-opening-balances')->assertRedirect('/login');
        $this->get('/grocery/supplier-opening-balances/create')->assertRedirect('/login');
    }

    public function test_authorized_user_can_create_post_and_reverse_supplier_opening_balance(): void
    {
        $ctx = $this->createBusinessContext();

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/supplier-opening-balances')->assertOk();
        $this->get('/grocery/supplier-opening-balances/create')->assertOk();

        $this->post('/grocery/supplier-opening-balances', [
            'supplier_id' => $ctx['supplier']->id,
            'opening_date' => '2026-12-01',
            'entry_mode' => 'summary',
            'payable_total' => '25000',
            'advance_total' => '5000',
            'notes' => 'Migration cutover',
        ])->assertRedirect();

        $doc = SupplierOpeningBalance::firstOrFail();
        $this->assertEquals('SOB-000001', $doc->reference_number);
        $this->assertEquals('draft', $doc->status);
        $this->assertEquals(0, bccomp($doc->net_opening_balance, '20000', 6));

        $this->get("/grocery/supplier-opening-balances/{$doc->id}")->assertOk();

        // Post
        $this->post("/grocery/supplier-opening-balances/{$doc->id}/post", [
            'idempotency_key' => 'sob-test-1',
        ])->assertRedirect("/grocery/supplier-opening-balances/{$doc->id}");

        $doc->refresh();
        $this->assertEquals('posted', $doc->status);

        $balance = SupplierAccountBalance::firstOrFail();
        $this->assertEquals(0, bccomp($balance->net_balance, '20000', 6));

        // Idempotent retry
        $this->post("/grocery/supplier-opening-balances/{$doc->id}/post", [
            'idempotency_key' => 'sob-test-1',
        ])->assertRedirect("/grocery/supplier-opening-balances/{$doc->id}");

        $balance->refresh();
        $this->assertEquals(0, bccomp($balance->net_balance, '20000', 6));

        // Export
        $this->get('/grocery/supplier-opening-balances/export')->assertOk();

        // Reverse
        $this->post("/grocery/supplier-opening-balances/{$doc->id}/reverse", [
            'reason' => 'Incorrect cutover amount',
        ])->assertRedirect("/grocery/supplier-opening-balances/{$doc->id}");

        $doc->refresh();
        $this->assertEquals('reversed', $doc->status);

        $balance->refresh();
        $this->assertEquals(0, bccomp($balance->net_balance, '0', 6));
    }
}
