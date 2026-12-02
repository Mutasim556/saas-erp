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
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SalePayment;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\InventoryService;
use Modules\Grocery\Services\InventoryValuationService;
use Modules\Grocery\Services\SalesPaymentService;
use Tests\TestCase;

class SalesPaymentTest extends TestCase
{
    use RefreshDatabase;

    private function createPaymentFixture(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Sumit Mart Pay',
            'slug' => 'sumit-mart-pay',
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
            'name' => 'Sales Floor',
            'code' => 'WH-01',
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $pcs = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Piece',
            'code' => 'UNIT-PCS',
            'short_name' => 'pcs',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'name' => 'General',
            'code' => 'CAT-01',
            'slug' => 'general',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $product = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'name' => 'Cooking Oil 5L',
            'code' => 'PRD-OIL',
            'slug' => 'cooking-oil-5l',
            'product_type' => 'packaged',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'sku' => 'VAR-OIL-5L',
            'code' => 'VAR-OIL-5L',
            'name' => '5L Jar',
            'base_unit_id' => $pcs->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '50.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        // Receive 100 units @ BDT 40.00 cost
        $mov = app(InventoryService::class)->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $owner->id,
            variantId: $variant->id,
            warehouseId: $warehouse->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: '100',
            unitId: $pcs->id,
            sourceType: 'purchase_receipt',
            sourceId: 1,
            idempotencyKey: 'pay-rec-1',
        ))['movement'];
        app(InventoryValuationService::class)->recordIncoming($mov, '4000.000000', $owner->id, null, 'val-pay-rec-1');

        $cashAcc = FinancialAccount::create([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'account_type' => 'cash',
            'name' => 'Main Cash Drawer',
            'opening_balance' => '0.000000',
            'current_balance' => '0.000000',
            'is_initialized' => true,
            'is_default' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $bkashAcc = FinancialAccount::create([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'account_type' => 'mobile_wallet',
            'name' => 'bKash Merchant',
            'account_number' => '01700000000',
            'opening_balance' => '0.000000',
            'current_balance' => '0.000000',
            'is_initialized' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $nagadAcc = FinancialAccount::create([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'account_type' => 'mobile_wallet',
            'name' => 'Nagad Merchant',
            'account_number' => '01800000000',
            'opening_balance' => '0.000000',
            'current_balance' => '0.000000',
            'is_initialized' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $cashMethod = PaymentMethod::create([
            'business_id' => $business->id,
            'code' => 'CASH',
            'name' => 'Cash',
            'name_bn' => 'নগদ',
            'method_type' => 'cash',
            'requires_reference' => false,
            'requires_confirmation' => false,
            'default_financial_account_id' => $cashAcc->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $bkashMethod = PaymentMethod::create([
            'business_id' => $business->id,
            'code' => 'BKASH',
            'name' => 'bKash',
            'name_bn' => 'বিকাশ',
            'method_type' => 'mobile_banking',
            'requires_reference' => true,
            'requires_confirmation' => true,
            'default_financial_account_id' => $bkashAcc->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $nagadMethod = PaymentMethod::create([
            'business_id' => $business->id,
            'code' => 'NAGAD',
            'name' => 'Nagad',
            'name_bn' => 'নগদ',
            'method_type' => 'mobile_banking',
            'requires_reference' => true,
            'requires_confirmation' => true,
            'default_financial_account_id' => $nagadAcc->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $customer = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-001',
            'customer_type' => 'retail',
            'name' => 'Karim Store',
            'is_walk_in' => false,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        CustomerAccountEntry::forceCreate([
            'business_id' => $business->id,
            'customer_id' => $customer->id,
            'entry_type' => 'opening_due',
            'reference_type' => 'opening_balance',
            'reference_id' => $customer->id,
            'reference_number' => 'OPB-001',
            'debit_amount' => '500.00',
            'credit_amount' => '0.00',
            'signed_delta' => '500.00',
            'effective_date' => now()->toDateString(),
            'actor_id' => $owner->id,
            'created_at' => now(),
        ]);
        CustomerAccountEntry::forceCreate([
            'business_id' => $business->id,
            'customer_id' => $customer->id,
            'entry_type' => 'advance_receipt',
            'reference_type' => 'customer_collection',
            'reference_id' => 1,
            'reference_number' => 'CDC-000001',
            'debit_amount' => '0.00',
            'credit_amount' => '200.00',
            'signed_delta' => '-200.00',
            'effective_date' => now()->toDateString(),
            'actor_id' => $owner->id,
            'created_at' => now(),
        ]);

        return compact(
            'owner', 'business', 'shop', 'warehouse', 'variant', 'customer',
            'cashAcc', 'bkashAcc', 'nagadAcc', 'cashMethod', 'bkashMethod', 'nagadMethod'
        );
    }

    public function test_scenarios_a_b_i_m_n_exact_cash_change_idempotency_and_due_advance_protection(): void
    {
        $f = $this->createPaymentFixture();

        // Scenario A + M + N: Invoice 850 (17 * 50), Cash 850 -> retained 850, change 0; prev due 500 & advance 200 untouched
        $payloadA = [
            'idempotency_key' => 'chk-a-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 17]],
            'tenders' => [[
                'tender_key' => 't1',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAcc']->id,
                'tendered_amount' => 850,
                'is_confirmed' => true,
            ]],
        ];

        $resA = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $payloadA);
        $resA->assertCreated()
            ->assertJsonPath('invoice.document_status', 'posted')
            ->assertJsonPath('invoice.payment_status', 'paid')
            ->assertJsonPath('invoice.invoice_number', 'INV-000001');
        $this->assertEquals(850.0, (float) $resA->json('payment.net_total_retained'));
        $this->assertEquals(0.0, (float) $resA->json('payment.cash_change_amount'));

        // Scenario I: Repeated checkout submission returns idempotent replay with 1 invoice & 1 stock deduction
        $resReplay = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $payloadA);
        $resReplay->assertOk()->assertJsonPath('idempotent_replay', true);
        $this->assertEquals(83.0, (float) StockBalance::where('variant_id', $f['variant']->id)->first()->quantity_on_hand);
        // G063 adds invoice_sale (+850) + invoice_payment (-850) ledger entries (net delta 0, prev due & advance untouched), and idempotent replay does not duplicate them
        $this->assertSame(4, CustomerAccountEntry::where('customer_id', $f['customer']->id)->count());
        $this->assertEquals(300.0, (float) CustomerAccountEntry::where('customer_id', $f['customer']->id)->sum('signed_delta'));

        // Scenario B: Invoice 850, Cash tendered 1000 -> Change 150, Retained 850
        $resB = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-b-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l2', 'variant_id' => $f['variant']->id, 'quantity' => 17]],
            'tenders' => [[
                'tender_key' => 't1',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAcc']->id,
                'tendered_amount' => 1000,
                'is_confirmed' => true,
            ]],
        ]);
        $resB->assertCreated();
        $this->assertEquals(150.0, (float) $resB->json('payment.cash_change_amount'));
        $this->assertEquals(850.0, (float) $resB->json('payment.net_cash_retained'));
        $this->assertEquals(850.0, (float) $resB->json('payment.net_total_retained'));

        $this->assertEquals(1700.0, (float) $f['cashAcc']->fresh()->current_balance);
    }

    public function test_scenarios_c_d_h_mixed_payments_cash_change_and_duplicate_reference(): void
    {
        $f = $this->createPaymentFixture();

        // Scenario C: Invoice 1500 (30 * 50), Cash 500 + bKash 600 + Nagad 400 = 1500
        $resC = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-c-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 30]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['cashMethod']->id, 'financial_account_id' => $f['cashAcc']->id, 'tendered_amount' => 500, 'is_confirmed' => true],
                ['tender_key' => 't2', 'payment_method_id' => $f['bkashMethod']->id, 'financial_account_id' => $f['bkashAcc']->id, 'tendered_amount' => 600, 'external_reference' => '009911BK', 'is_confirmed' => true],
                ['tender_key' => 't3', 'payment_method_id' => $f['nagadMethod']->id, 'financial_account_id' => $f['nagadAcc']->id, 'tendered_amount' => 400, 'external_reference' => '009911NG', 'is_confirmed' => true],
            ],
        ]);
        $resC->assertCreated();
        $this->assertEquals(500.0, (float) $resC->json('payment.net_cash_retained'));
        $this->assertEquals(1000.0, (float) $resC->json('payment.net_electronic_retained'));
        $this->assertEquals(1500.0, (float) $resC->json('payment.net_total_retained'));

        // Scenario H: Duplicate external reference 009911BK on same bKash method + account rejected
        $resDup = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-h-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 12]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['bkashMethod']->id, 'financial_account_id' => $f['bkashAcc']->id, 'tendered_amount' => 600, 'external_reference' => '009911BK', 'is_confirmed' => true],
            ],
        ]);
        $resDup->assertStatus(422);

        // Scenario D: Invoice 850 (17 * 50), bKash 500 + Cash 500 -> change 150, cash retained 350, total retained 850
        $resD = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-d-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 17]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['bkashMethod']->id, 'financial_account_id' => $f['bkashAcc']->id, 'tendered_amount' => 500, 'external_reference' => 'BK-D-500', 'is_confirmed' => true],
                ['tender_key' => 't2', 'payment_method_id' => $f['cashMethod']->id, 'financial_account_id' => $f['cashAcc']->id, 'tendered_amount' => 500, 'is_confirmed' => true],
            ],
        ]);
        $resD->assertCreated();
        $this->assertEquals(150.0, (float) $resD->json('payment.cash_change_amount'));
        $this->assertEquals(350.0, (float) $resD->json('payment.net_cash_retained'));
        $this->assertEquals(500.0, (float) $resD->json('payment.net_electronic_retained'));
        $this->assertEquals(850.0, (float) $resD->json('payment.net_total_retained'));

        // Payment reconciliation check passes
        $payModel = SalePayment::findOrFail($resD->json('payment.id'));
        $rec = app(SalesPaymentService::class)->reconcileSalesPayment($payModel);
        $this->assertTrue($rec['is_consistent'], implode('; ', $rec['issues']));
    }

    public function test_scenarios_e_f_g_j_k_l_overpayment_incomplete_pending_rollback_recovery_and_unauthorized_account(): void
    {
        $f = $this->createPaymentFixture();

        // Scenario E: Electronic overpayment (Invoice 850, bKash 1000) rejected
        $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-e-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 17]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['bkashMethod']->id, 'financial_account_id' => $f['bkashAcc']->id, 'tendered_amount' => 1000, 'external_reference' => 'BK-OVR-1', 'is_confirmed' => true],
            ],
        ])->assertStatus(422);

        // Scenario F: Incomplete payment (Invoice 1000, Cash 700) rejected
        $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-f-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 20]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['cashMethod']->id, 'financial_account_id' => $f['cashAcc']->id, 'tendered_amount' => 700, 'is_confirmed' => true],
            ],
        ])->assertStatus(422);

        // Scenario G: Pending electronic payment without confirmation rejected
        $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-g-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 20]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['bkashMethod']->id, 'financial_account_id' => $f['bkashAcc']->id, 'tendered_amount' => 1000, 'external_reference' => 'BK-PEND-1', 'is_confirmed' => false],
            ],
        ])->assertStatus(422);

        // Scenario J + K: Stock insufficient (999 > 100) with record_recovery_on_failure=true -> local invoice/stock rolled back, external recovery preserved
        $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-jk-001',
            'customer_id' => $f['customer']->id,
            'record_recovery_on_failure' => true,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 999]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['bkashMethod']->id, 'financial_account_id' => $f['bkashAcc']->id, 'tendered_amount' => 49950, 'external_reference' => 'BK-REC-999', 'is_confirmed' => true],
            ],
        ])->assertStatus(422);
        $this->assertEquals(100.0, (float) StockBalance::where('variant_id', $f['variant']->id)->first()->quantity_on_hand);
        $this->assertSame(0, SaleInvoice::where('document_status', 'posted')->count());
        $this->assertSame(1, SalePayment::where('posting_status', 'recovery_needed')->count());

        // Scenario L: Unauthorized receiving account from another business rejected
        $otherOwner = User::factory()->create(['email_verified_at' => now()]);
        $otherBiz = Business::create([
            'owner_id' => $otherOwner->id,
            'created_by' => $otherOwner->id,
            'name' => 'Other Biz',
            'slug' => 'other-biz',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherAcc = FinancialAccount::create([
            'business_id' => $otherBiz->id,
            'account_type' => 'cash',
            'name' => 'Foreign Cash',
            'opening_balance' => '0.000000',
            'current_balance' => '0.000000',
            'is_initialized' => true,
            'status' => 'active',
            'created_by' => $otherOwner->id,
        ]);

        $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', [
            'idempotency_key' => 'chk-l-001',
            'customer_id' => $f['customer']->id,
            'items' => [['draft_line_id' => 'l1', 'variant_id' => $f['variant']->id, 'quantity' => 2]],
            'tenders' => [
                ['tender_key' => 't1', 'payment_method_id' => $f['cashMethod']->id, 'financial_account_id' => $otherAcc->id, 'tendered_amount' => 100, 'is_confirmed' => true],
            ],
        ])->assertStatus(422);

        // Pages & settings routes respond cleanly
        $this->actingAs($f['owner'])->get('/grocery/sales-payments')->assertOk();
        $this->actingAs($f['owner'])->get('/grocery/sales-payments/export')->assertOk();
        $this->actingAs($f['owner'])->get('/grocery/settings/payments')->assertOk();
    }
}
