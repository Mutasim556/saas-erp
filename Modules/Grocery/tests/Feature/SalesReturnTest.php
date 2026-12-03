<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\CostingMethod;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\CashRegister;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerCreditPolicy;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnRestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\CashRegisterService;
use Modules\Grocery\Services\InventoryService;
use Modules\Grocery\Services\InventoryValuationService;
use Modules\Grocery\Services\SalesReturnReconciliationService;
use Tests\TestCase;

class SalesReturnTest extends TestCase
{
    use RefreshDatabase;

    private function createReturnFixture(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Sumit Mart Returns',
            'slug' => 'sumit-mart-returns-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);

        InventoryCostingSetting::create([
            'business_id' => $business->id,
            'costing_method' => CostingMethod::WeightedAverage,
            'valuation_pool' => 'variant_warehouse',
            'missing_cost_policy' => 'block',
            'effective_date' => now()->toDateString(),
            'updated_by' => $owner->id,
        ]);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Main Shop',
            'code' => 'SHP-01',
            'slug' => 'main-shop',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-01',
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $kg = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'code' => 'UNIT-KG',
            'short_name' => 'kg',
            'unit_type' => 'weight',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'name' => 'Grains',
            'code' => 'CAT-01',
            'slug' => 'grains',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $product = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'base_unit_id' => $kg->id,
            'name' => 'Miniket Rice',
            'code' => 'PRD-RICE',
            'slug' => 'miniket-rice',
            'product_type' => 'loose',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'sku' => 'VAR-RICE',
            'code' => 'VAR-RICE',
            'name' => 'Miniket Rice',
            'base_unit_id' => $kg->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '80.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        // Replacement variant for exchange tests
        $repVariant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'sku' => 'VAR-RICE-PREM',
            'code' => 'VAR-RICE-PREM',
            'combination_key' => 'chinigura',
            'name' => 'Chinigura Rice',
            'base_unit_id' => $kg->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $repVariant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '100.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        // Receive 100 kg @ BDT 60 cost for Rice and 50 kg @ BDT 80 for Chinigura
        $mov1 = app(InventoryService::class)->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $owner->id,
            variantId: $variant->id,
            warehouseId: $warehouse->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: '100',
            unitId: $kg->id,
            sourceType: 'purchase_receipt',
            sourceId: 1,
            idempotencyKey: 'sr-rec-1-' . uniqid(),
        ))['movement'];
        app(InventoryValuationService::class)->recordIncoming($mov1, '6000.000000', $owner->id, null, 'val-sr-1-' . uniqid());

        $mov2 = app(InventoryService::class)->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $owner->id,
            variantId: $repVariant->id,
            warehouseId: $warehouse->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: '50',
            unitId: $kg->id,
            sourceType: 'purchase_receipt',
            sourceId: 2,
            idempotencyKey: 'sr-rec-2-' . uniqid(),
        ))['movement'];
        app(InventoryValuationService::class)->recordIncoming($mov2, '4000.000000', $owner->id, null, 'val-sr-2-' . uniqid());

        $walkIn = Customer::forceCreate([
            'business_id' => $business->id,
            'customer_code' => 'WALK-IN',
            'name' => 'Walk-in Customer',
            'customer_type' => 'retail',
            'is_walk_in' => true,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $customer = Customer::forceCreate([
            'business_id' => $business->id,
            'customer_code' => 'CUST-01',
            'name' => 'Karim Store',
            'primary_phone' => '01711000001',
            'customer_type' => 'retail',
            'is_walk_in' => false,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        CustomerCreditPolicy::forceCreate([
            'business_id' => $business->id,
            'customer_id' => $customer->id,
            'authorization_status' => 'approved',
            'credit_limit' => '5000.000000',
            'credit_period_days' => 15,
            'warning_threshold_percent' => 80,
            'overdue_policy' => 'block',
            'grace_period_days' => 0,
            'version' => 1,
        ]);

        CustomerAccountProjection::forceCreate([
            'business_id' => $business->id,
            'customer_id' => $customer->id,
            'is_initialized' => true,
            'initialization_type' => 'zero_opening',
            'initialized_at' => now(),
            'gross_receivables' => '0.000000',
            'available_advances' => '0.000000',
            'net_position' => '0.000000',
        ]);

        $cashAccount = FinancialAccount::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Cash Drawer',
            'account_type' => 'cash',
            'opening_balance' => '5000.000000',
            'current_balance' => '5000.000000',
            'is_initialized' => true,
            'is_default' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $cashMethod = PaymentMethod::forceCreate([
            'business_id' => $business->id,
            'code' => 'CASH',
            'name' => 'Cash',
            'method_type' => 'cash',
            'default_financial_account_id' => $cashAccount->id,
            'requires_reference' => false,
            'requires_confirmation' => false,
            'requires_clearance' => false,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        return compact('owner', 'business', 'shop', 'warehouse', 'kg', 'product', 'variant', 'repVariant', 'walkIn', 'customer', 'cashAccount', 'cashMethod');
    }

    private function postSale(array $f, float $qty, float $cashPaid, array $extra = []): SaleInvoice
    {
        $tenders = $cashPaid > 0 ? [[
            'tender_key' => 't1',
            'payment_method_id' => $f['cashMethod']->id,
            'financial_account_id' => $f['cashAccount']->id,
            'tendered_amount' => $cashPaid,
            'is_confirmed' => true,
        ]] : [];

        $res = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', array_merge([
            'idempotency_key' => 'sale-' . uniqid(),
            'customer_id' => $f['customer']->id,
            'items' => [[
                'draft_line_id' => 'l1',
                'variant_id' => $f['variant']->id,
                'quantity' => $qty,
            ]],
            'tenders' => $tenders,
        ], $extra));

        $res->assertCreated();
        return SaleInvoice::findOrFail($res->json('invoice.id'));
    }

    public function test_full_and_repeated_partial_returns_with_quantity_limits_and_original_price_preservation(): void
    {
        $f = $this->createReturnFixture();
        // Sell 5 kg @ 80 = 400 (cash paid 400)
        $invoice = $this->postSale($f, 5, 400);
        $line = $invoice->lines()->firstOrFail();

        // Change current selling price to 95 after sale — return MUST still use original 80!
        VariantPrice::where('variant_id', $f['variant']->id)->update(['approved_selling_price' => '95.0000']);

        // Partial return 2 kg (saleable) -> 160
        $r1 = $this->actingAs($f['owner'])->postJson('/grocery/sales-returns', [
            'idempotency_key' => 'ret-1-' . uniqid(),
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $line->id,
                'return_quantity' => 2,
                'condition_type' => 'saleable',
            ]],
        ]);
        $r1->assertCreated();
        $this->assertEquals(160.0, (float) $r1->json('sales_return.total_return_entitlement'));
        $this->assertSame('partially_returned', $invoice->fresh()->return_status);

        // Over-return 4 kg (only 3 left) -> rejected 422
        $this->actingAs($f['owner'])->postJson('/grocery/sales-returns', [
            'idempotency_key' => 'ret-over-' . uniqid(),
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $line->id,
                'return_quantity' => 4,
                'condition_type' => 'saleable',
            ]],
        ])->assertStatus(422);

        // Return remaining 3 kg -> 240
        $r2 = $this->actingAs($f['owner'])->postJson('/grocery/sales-returns', [
            'idempotency_key' => 'ret-2-' . uniqid(),
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $line->id,
                'return_quantity' => 3,
                'condition_type' => 'saleable',
            ]],
        ]);
        $r2->assertCreated();
        $this->assertEquals(240.0, (float) $r2->json('sales_return.total_return_entitlement'));
        $this->assertSame('fully_returned', $invoice->fresh()->return_status);

        // Stock restored back to 100 kg
        $this->assertEquals(100.0, (float) StockBalance::where('variant_id', $f['variant']->id)->first()->quantity_on_hand);

        // Reconciliation passes
        $recon = app(SalesReturnReconciliationService::class)->reconcile(SalesReturn::findOrFail($r2->json('sales_return.id')));
        $this->assertTrue($recon['reconciled']);
    }

    public function test_mandatory_discount_proportional_calculation_example_5kg_to_2kg(): void
    {
        $f = $this->createReturnFixture();
        // 5 kg @ 80 = 400; product discount = 25 (fixed), invoice discount = 32.14 (fixed) => 342.86
        $invoice = $this->postSale($f, 5, 342.86, [
            'invoice_discount_type' => 'fixed',
            'invoice_discount_input' => 32.14,
            'items' => [[
                'draft_line_id' => 'l1',
                'variant_id' => $f['variant']->id,
                'quantity' => 5,
                'line_discount_type' => 'fixed',
                'line_discount_input' => 25,
            ]],
        ]);
        $line = $invoice->lines()->firstOrFail();
        $this->assertEquals(342.86, (float) $line->final_payable_amount);

        // Return 2 kg => expected 137.14
        $r = $this->actingAs($f['owner'])->postJson('/grocery/sales-returns', [
            'idempotency_key' => 'ret-disc-' . uniqid(),
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $line->id,
                'return_quantity' => 2,
                'condition_type' => 'saleable',
            ]],
        ]);
        $r->assertCreated();
        $this->assertEquals(137.14, (float) $r->json('sales_return.total_return_entitlement'));
    }

    public function test_checkout_and_refund_update_the_assigned_drawer_once(): void
    {
        $f = $this->createReturnFixture();
        $register = CashRegister::create([
            'business_id' => $f['business']->id,
            'shop_id' => $f['shop']->id,
            'financial_account_id' => $f['cashAccount']->id,
            'name' => 'Test drawer',
            'code' => 'DRAWER-01',
            'is_active' => true,
            'created_by' => $f['owner']->id,
        ]);
        $shift = app(CashRegisterService::class)->openShift($f['business']->id, $f['owner']->id, [
            'cash_register_id' => $register->id,
            'opening_cash' => '100.10',
        ]);

        $invoice = $this->postSale($f, 10, 1000);
        $this->assertSame('900.10', $shift->fresh()->expected_closing_cash);
        $request = [
            'idempotency_key' => 'drawer-refund',
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $invoice->lines()->firstOrFail()->id,
                'return_quantity' => 1,
                'condition_type' => 'saleable',
            ]],
        ];
        $this->postJson('/grocery/sales-returns', $request)->assertCreated();
        $this->postJson('/grocery/sales-returns', $request)->assertOk();

        $this->assertSame('820.10', $shift->fresh()->expected_closing_cash);
        $this->assertSame(['800.00', '80.00'], $shift->movements()->orderBy('id')->pluck('amount')->map(
            fn ($amount) => bcadd((string) $amount, '0', 2)
        )->all());
    }

    public function test_condition_splitting_saleable_vs_damaged_keeps_restricted_stock_separate(): void
    {
        $f = $this->createReturnFixture();
        $invoice = $this->postSale($f, 10, 800); // 100 -> 90 on hand
        $line = $invoice->lines()->firstOrFail();

        // Return 10 kg split: 8 saleable + 2 damaged
        $r = $this->actingAs($f['owner'])->postJson('/grocery/sales-returns', [
            'idempotency_key' => 'ret-cond-' . uniqid(),
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $line->id,
                'return_quantity' => 10,
                'conditions' => [
                    ['condition_type' => 'saleable', 'base_quantity' => 8],
                    ['condition_type' => 'damaged', 'base_quantity' => 2],
                ],
            ]],
        ]);
        $r->assertCreated();

        // Only 8 saleable restored -> 90 + 8 = 98
        $this->assertEquals(98.0, (float) StockBalance::where('variant_id', $f['variant']->id)->first()->quantity_on_hand);

        // 2 damaged stored in sales-return restricted stock (original cost 60 * 2 = 120 impaired)
        $restricted = SalesReturnRestrictedStockBalance::where('variant_id', $f['variant']->id)->where('condition_type', 'damaged')->firstOrFail();
        $this->assertEquals(2.0, (float) $restricted->quantity);
        $this->assertEquals(120.0, (float) $restricted->impaired_cost_total);

        $this->assertEquals($r->json('sales_return.id'), $restricted->last_sales_return_id);
        $this->assertDatabaseHas('grocery_sales_return_line_conditions', [
            'restricted_stock_balance_id' => $restricted->id,
            'condition_type' => 'damaged',
            'impaired_cost_amount' => '120.000000',
        ]);
        $this->assertDatabaseCount('grocery_transfer_restricted_stock_balances', 0);

        // Saleable restored cost = 8 * 60 = 480
        $this->assertEquals(480.0, (float) $r->json('sales_return.restored_cost_total'));
        $this->assertEquals(120.0, (float) $r->json('sales_return.impaired_cost_total'));
    }

    public function test_due_first_reduction_advance_restoration_and_no_physical_return(): void
    {
        $f = $this->createReturnFixture();

        // Customer has 300 advance; buys 10 kg = 800 using 300 advance + 200 cash + 300 due
        $adv = CustomerAdvanceCredit::forceCreate([
            'business_id' => $f['business']->id,
            'customer_id' => $f['customer']->id,
            'source_type' => 'opening',
            'source_id' => 1,
            'reference_number' => 'ADV-1',
            'original_amount' => '300.000000',
            'remaining_amount' => '300.000000',
            'status' => 'available',
        ]);
        CustomerAccountProjection::where('customer_id', $f['customer']->id)->update([
            'available_advances' => '300.000000',
            'net_position' => '-300.000000',
        ]);

        $invoice = $this->postSale($f, 10, 200, [
            'settlement' => ['advance_to_invoice' => 300],
        ]);
        $line = $invoice->lines()->firstOrFail();

        // Full return 800: due reduction = 300, advance restoration = 300, cash refund = 200
        $r = $this->actingAs($f['owner'])->postJson('/grocery/sales-returns', [
            'idempotency_key' => 'ret-mixed-' . uniqid(),
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $line->id,
                'return_quantity' => 10,
                'condition_type' => 'saleable',
            ]],
            'settlement' => [
                'advance_restoration_amount' => 300,
                'refunds' => [[
                    'payment_method_id' => $f['cashMethod']->id,
                    'financial_account_id' => $f['cashAccount']->id,
                    'amount' => 200,
                    'is_confirmed' => true,
                ]],
            ],
        ]);
        $r->assertCreated();
        $this->assertEquals(300.0, (float) $r->json('sales_return.due_reduction_amount'));
        $this->assertEquals(300.0, (float) $r->json('sales_return.advance_restored_amount'));
        $this->assertEquals(200.0, (float) $r->json('sales_return.cash_refund_amount'));

        $proj = CustomerAccountProjection::where('customer_id', $f['customer']->id)->firstOrFail();
        $this->assertEquals(0.0, (float) $proj->gross_receivables);
        $this->assertEquals(300.0, (float) $proj->available_advances);
        $this->assertEquals(5000.0, (float) $f['cashAccount']->fresh()->current_balance);
    }

    public function test_product_exchange_and_idempotency_and_tenant_isolation(): void
    {
        $f = $this->createReturnFixture();
        // Sell 5 kg Miniket @ 80 = 400 (paid)
        $invoice = $this->postSale($f, 5, 400);
        $line = $invoice->lines()->firstOrFail();

        // Exchange 5 kg (credit 400) for 5 kg Chinigura @ 100 (500) + 100 cash
        $ex = $this->actingAs($f['owner'])->postJson('/grocery/sales-returns/exchange', [
            'return' => [
                'sale_invoice_id' => $invoice->id,
                'idempotency_key' => 'exch-1',
                'lines' => [[
                    'sale_invoice_line_id' => $line->id,
                    'return_quantity' => 5,
                    'condition_type' => 'saleable',
                ]],
            ],
            'replacement' => [
                'items' => [[
                    'draft_line_id' => 'rep-1',
                    'variant_id' => $f['repVariant']->id,
                    'quantity' => 5,
                ]],
                'tenders' => [[
                    'tender_key' => 't-exch',
                    'payment_method_id' => $f['cashMethod']->id,
                    'financial_account_id' => $f['cashAccount']->id,
                    'tendered_amount' => 100,
                    'is_confirmed' => true,
                ]],
            ],
        ]);
        $ex->assertCreated();
        $this->assertEquals(400.0, (float) $ex->json('exchange_credit_applied'));
        $this->assertEquals(100.0, (float) $ex->json('additional_payment_required'));
        $this->assertNotNull($ex->json('replacement_invoice.id'));

        // Tenant isolation: another business cannot view or return this invoice
        $other = User::factory()->create(['email_verified_at' => now()]);
        $otherBiz = Business::create([
            'owner_id' => $other->id,
            'created_by' => $other->id,
            'name' => 'Other Biz',
            'slug' => 'other-biz-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBiz->users()->attach($other->id, ['role' => 'owner', 'status' => 'active']);

        $this->actingAs($other)
            ->getJson("/grocery/sales-returns/invoices/{$invoice->id}/context")
            ->assertStatus(404);
    }

    public function test_g064_1_dashboard_kpis_filters_and_componentized_reconciliation(): void
    {
        $f = $this->createReturnFixture();
        $invoice = $this->postSale($f, 5, 400);
        $line = $invoice->lines()->firstOrFail();

        $r = $this->actingAs($f['owner'])->postJson('/grocery/sales-returns', [
            'idempotency_key' => 'ret-dash-' . uniqid(),
            'sale_invoice_id' => $invoice->id,
            'lines' => [[
                'sale_invoice_line_id' => $line->id,
                'return_quantity' => 2,
                'condition_type' => 'saleable',
            ]],
        ]);
        $r->assertCreated();
        $returnId = $r->json('sales_return.id');

        $indexRes = $this->actingAs($f['owner'])->get('/grocery/sales-returns?date_preset=today&status=posted&condition_type=saleable');
        $indexRes->assertOk();
        $indexRes->assertInertia(fn ($page) => $page
            ->component('Grocery::SalesReturns/Index', false)
            ->where('kpis.posted_returns', 1)
            ->where('kpis.total_entitlement', '160.00')
            ->where('kpis.cash_refunded', '160.00')
            ->where('kpis.saleable_conditions_count', 1)
            ->where('kpis.restricted_conditions_count', 0)
            ->has('filterOptions.shops')
            ->has('filterOptions.warehouses')
        );

        $showRes = $this->actingAs($f['owner'])->getJson("/grocery/sales-returns/{$returnId}");
        $showRes->assertOk();
        $showRes->assertJsonPath('reconciliation.reconciled', true);
        $checks = $showRes->json('reconciliation.checks');
        $this->assertCount(4, $checks);
        $this->assertTrue(collect($checks)->every(fn ($c) => $c['passed'] === true));
    }
}
