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
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceApplication;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\CustomerCreditPolicy;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceSettlementSnapshot;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\InventoryService;
use Modules\Grocery\Services\InventoryValuationService;
use Tests\TestCase;

class PosCustomerSettlementTest extends TestCase
{
    use RefreshDatabase;

    private function createSettlementFixture(array $creditOverrides = [], bool $initProjection = true): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Sumit Mart Settlement',
            'slug' => 'sumit-mart-settlement-' . uniqid(),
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
            'name' => 'Premium Rice 5kg',
            'code' => 'PRD-RICE-5KG',
            'slug' => 'premium-rice-5kg',
            'product_type' => 'packaged',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'sku' => 'RICE-5KG-BAG',
            'code' => 'RICE-5KG-BAG',
            'name' => '5kg Bag',
            'base_unit_id' => $pcs->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '400.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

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
            idempotencyKey: 'settle-rec-' . uniqid(),
        ))['movement'];
        app(InventoryValuationService::class)->recordIncoming($mov, '30000.000000', $owner->id, null, 'val-settle-' . uniqid());

        $walkIn = Customer::forceCreate([
            'business_id' => $business->id,
            'customer_code' => 'WALK-IN',
            'name' => 'Walk-in Customer',
            'customer_type' => 'walk_in',
            'is_walk_in' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $customer = Customer::forceCreate([
            'business_id' => $business->id,
            'customer_code' => 'CUST-1001',
            'name' => 'Rahim Traders',
            'primary_phone' => '01711000001',
            'customer_type' => 'retail',
            'is_walk_in' => false,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        CustomerCreditPolicy::forceCreate(array_merge([
            'business_id' => $business->id,
            'customer_id' => $customer->id,
            'authorization_status' => 'approved',
            'credit_limit' => '2000.000000',
            'credit_period_days' => 15,
            'warning_threshold_percent' => 80,
            'overdue_policy' => 'block',
            'grace_period_days' => 0,
            'version' => 1,
        ], $creditOverrides));

        if ($initProjection) {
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
        }

        $cashAccount = FinancialAccount::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Main Cash Drawer',
            'account_type' => 'cash',
            'opening_balance' => '1000.000000',
            'current_balance' => '1000.000000',
            'is_initialized' => true,
            'is_default' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $bkashAccount = FinancialAccount::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'bKash Merchant',
            'account_type' => 'mobile_wallet',
            'account_number' => '01700000000',
            'opening_balance' => '0.000000',
            'current_balance' => '0.000000',
            'is_initialized' => true,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $cashMethod = PaymentMethod::forceCreate([
            'business_id' => $business->id,
            'code' => 'CASH',
            'name' => 'Cash',
            'name_bn' => 'নগদ',
            'method_type' => 'cash',
            'default_financial_account_id' => $cashAccount->id,
            'requires_reference' => false,
            'requires_confirmation' => false,
            'requires_clearance' => false,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $bkashMethod = PaymentMethod::forceCreate([
            'business_id' => $business->id,
            'code' => 'BKASH',
            'name' => 'bKash',
            'name_bn' => 'বিকাশ',
            'method_type' => 'mobile_banking',
            'default_financial_account_id' => $bkashAccount->id,
            'requires_reference' => true,
            'requires_confirmation' => true,
            'requires_clearance' => false,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        return compact(
            'owner',
            'business',
            'shop',
            'warehouse',
            'pcs',
            'product',
            'variant',
            'walkIn',
            'customer',
            'cashAccount',
            'bkashAccount',
            'cashMethod',
            'bkashMethod'
        );
    }

    private function addPreviousObligation(array $f, float $amount, string $ref, int $daysAgo = 5, ?string $dueDate = null): CustomerReceivableObligation
    {
        $ob = CustomerReceivableObligation::forceCreate([
            'business_id' => $f['business']->id,
            'customer_id' => $f['customer']->id,
            'source_type' => 'opening_balance',
            'source_id' => 1,
            'reference_number' => $ref,
            'due_date' => $dueDate ?? now()->addDays(10)->toDateString(),
            'original_amount' => number_format($amount, 6, '.', ''),
            'remaining_amount' => number_format($amount, 6, '.', ''),
            'status' => 'open',
            'created_at' => now()->subDays($daysAgo),
            'updated_at' => now()->subDays($daysAgo),
        ]);

        CustomerAccountEntry::forceCreate([
            'business_id' => $f['business']->id,
            'customer_id' => $f['customer']->id,
            'effective_date' => now()->subDays($daysAgo)->toDateString(),
            'entry_type' => 'opening_due',
            'debit_amount' => number_format($amount, 6, '.', ''),
            'credit_amount' => '0.000000',
            'signed_delta' => number_format($amount, 6, '.', ''),
            'reference_type' => 'customer_receivable_obligation',
            'reference_id' => $ob->id,
            'reference_number' => $ref,
            'actor_id' => $f['owner']->id,
            'notes' => 'Previous open due',
            'created_at' => now()->subDays($daysAgo),
        ]);

        $proj = CustomerAccountProjection::where('business_id', $f['business']->id)
            ->where('customer_id', $f['customer']->id)
            ->firstOrFail();

        $newGross = (float) $proj->gross_receivables + $amount;
        $newNet = $newGross - (float) $proj->available_advances;
        $proj->update([
            'gross_receivables' => number_format($newGross, 6, '.', ''),
            'net_position' => number_format($newNet, 6, '.', ''),
        ]);

        return $ob;
    }

    private function addAvailableAdvance(array $f, float $amount, string $ref = 'ADV-OPEN-1'): CustomerAdvanceCredit
    {
        $adv = CustomerAdvanceCredit::forceCreate([
            'business_id' => $f['business']->id,
            'customer_id' => $f['customer']->id,
            'source_type' => 'customer_collection_excess',
            'source_id' => 1,
            'reference_number' => $ref,
            'original_amount' => number_format($amount, 6, '.', ''),
            'remaining_amount' => number_format($amount, 6, '.', ''),
            'status' => 'available',
        ]);

        $proj = CustomerAccountProjection::where('business_id', $f['business']->id)
            ->where('customer_id', $f['customer']->id)
            ->firstOrFail();

        $newAdv = (float) $proj->available_advances + $amount;
        $newNet = (float) $proj->gross_receivables - $newAdv;
        $proj->update([
            'available_advances' => number_format($newAdv, 6, '.', ''),
            'net_position' => number_format($newNet, 6, '.', ''),
        ]);

        return $adv;
    }

    private function checkoutPayload(array $f, int $qty = 2, array $tenders = [], array $settlement = [], ?int $customerId = null, ?string $key = null): array
    {
        return [
            'idempotency_key' => $key ?? 'idem-' . uniqid(),
            'workspace_key' => 'POS-1',
            'customer_id' => $customerId ?? $f['customer']->id,
            'pricing_mode' => 'retail',
            'items' => [
                [
                    'draft_line_id' => 'line-1',
                    'product_id' => $f['product']->id,
                    'variant_id' => $f['variant']->id,
                    'sales_unit_id' => $f['pcs']->id,
                    'quantity' => $qty,
                    'line_discount_type' => 'none',
                    'line_discount_input' => 0,
                ],
            ],
            'tenders' => $tenders,
            'settlement' => $settlement,
        ];
    }

    public function test_fully_paid_sale_with_zero_due_and_zero_advance(): void
    {
        $f = $this->createSettlementFixture();

        $response = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 2, [
            [
                'tender_key' => 't1',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAccount']->id,
                'tendered_amount' => 800,
                'is_confirmed' => true,
            ],
        ]));

        $response->assertCreated()->assertJsonPath('status', 'posted');
        $invoice = SaleInvoice::where('business_id', $f['business']->id)->firstOrFail();

        $this->assertEquals(800.0, (float) $invoice->final_total);
        $this->assertEquals(800.0, (float) $invoice->paid_amount);
        $this->assertEquals(0.0, (float) $invoice->due_amount);
        $this->assertSame('paid', $invoice->payment_status);

        $snapshot = SaleInvoiceSettlementSnapshot::where('sale_invoice_id', $invoice->id)->firstOrFail();
        $this->assertEquals(800.0, (float) $snapshot->invoice_amount);
        $this->assertEquals(800.0, (float) $snapshot->payment_allocated_to_invoice);
        $this->assertEquals(0.0, (float) $snapshot->new_invoice_outstanding);
        $this->assertEquals(0.0, (float) $snapshot->final_gross_outstanding);

        $this->assertEquals(1800.0, (float) $f['cashAccount']->fresh()->current_balance);
        $stock = StockBalance::where('variant_id', $f['variant']->id)->firstOrFail();
        $this->assertEquals(98.0, (float) $stock->quantity_on_hand);
    }

    public function test_authorized_full_credit_sale_with_zero_cash_tender(): void
    {
        $f = $this->createSettlementFixture();

        $response = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 2, [], [
            'credit_term_days' => 15,
        ]));

        $response->assertCreated()->assertJsonPath('status', 'posted');
        $invoice = SaleInvoice::where('business_id', $f['business']->id)->firstOrFail();

        $this->assertEquals(800.0, (float) $invoice->final_total);
        $this->assertEquals(0.0, (float) $invoice->paid_amount);
        $this->assertEquals(800.0, (float) $invoice->due_amount);
        $this->assertSame('unpaid', $invoice->payment_status);
        $this->assertNotNull($invoice->due_date);

        $ob = CustomerReceivableObligation::where('source_type', SaleInvoice::class)
            ->where('source_id', $invoice->id)
            ->firstOrFail();
        $this->assertEquals(800.0, (float) $ob->original_amount);
        $this->assertEquals(800.0, (float) $ob->remaining_amount);
        $this->assertSame('open', $ob->status);

        $proj = CustomerAccountProjection::where('customer_id', $f['customer']->id)->firstOrFail();
        $this->assertEquals(800.0, (float) $proj->gross_receivables);
        $this->assertEquals(800.0, (float) $proj->net_position);

        $this->assertEquals(1000.0, (float) $f['cashAccount']->fresh()->current_balance);
    }

    public function test_authorized_partial_credit_sale(): void
    {
        $f = $this->createSettlementFixture();

        $response = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 2, [
            [
                'tender_key' => 't1',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAccount']->id,
                'tendered_amount' => 300,
                'is_confirmed' => true,
            ],
        ], [
            'credit_term_days' => 7,
        ]));

        $response->assertCreated();
        $invoice = SaleInvoice::where('business_id', $f['business']->id)->firstOrFail();
        $this->assertEquals(300.0, (float) $invoice->paid_amount);
        $this->assertEquals(500.0, (float) $invoice->due_amount);
        $this->assertSame('partially_paid', $invoice->payment_status);

        $ob = CustomerReceivableObligation::where('source_type', SaleInvoice::class)
            ->where('source_id', $invoice->id)
            ->firstOrFail();
        $this->assertEquals(800.0, (float) $ob->original_amount);
        $this->assertEquals(500.0, (float) $ob->remaining_amount);
        $this->assertSame('partially_settled', $ob->status);

        $proj = CustomerAccountProjection::where('customer_id', $f['customer']->id)->firstOrFail();
        $this->assertEquals(500.0, (float) $proj->gross_receivables);
        $this->assertEquals(1300.0, (float) $f['cashAccount']->fresh()->current_balance);
    }

    public function test_advance_only_settlement_for_current_invoice_creates_no_cash_receipt(): void
    {
        $f = $this->createSettlementFixture();
        $adv = $this->addAvailableAdvance($f, 500.0);

        $response = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [], [
            'advance_to_invoice' => 400,
        ]));

        $response->assertCreated();
        $invoice = SaleInvoice::where('business_id', $f['business']->id)->firstOrFail();
        $this->assertEquals(400.0, (float) $invoice->paid_amount);
        $this->assertEquals(0.0, (float) $invoice->due_amount);
        $this->assertSame('paid', $invoice->payment_status);

        $this->assertEquals(100.0, (float) $adv->fresh()->remaining_amount);
        $this->assertSame('partially_used', $adv->fresh()->status);

        $app = CustomerAdvanceApplication::where('sale_invoice_id', $invoice->id)->firstOrFail();
        $this->assertEquals(400.0, (float) $app->applied_amount);
        $this->assertSame('current_invoice', $app->application_target);

        $this->assertEquals(0, FinancialAccountTransaction::where('business_id', $f['business']->id)->count());
        $this->assertEquals(1000.0, (float) $f['cashAccount']->fresh()->current_balance);
    }

    public function test_combined_settlement_S800_D500_A200_yields_due_400_and_remaining_advance_0(): void
    {
        $f = $this->createSettlementFixture();
        $ob1 = $this->addPreviousObligation($f, 300.0, 'OB-OLD-1', 10);
        $ob2 = $this->addPreviousObligation($f, 200.0, 'OB-OLD-2', 4);
        $adv = $this->addAvailableAdvance($f, 200.0, 'ADV-PRE-1');

        // S=800, D=500, A=200. U=150, V=50, C=250, Cash=700 => M=450, InvDue=200, PrevDueAfter=200, TotalDueAfter=400, AdvAfter=0
        $response = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 2, [
            [
                'tender_key' => 't-cash',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAccount']->id,
                'tendered_amount' => 500,
                'is_confirmed' => true,
            ],
            [
                'tender_key' => 't-bkash',
                'payment_method_id' => $f['bkashMethod']->id,
                'financial_account_id' => $f['bkashAccount']->id,
                'tendered_amount' => 200,
                'external_reference' => 'TRX-COMBINED-1',
                'is_confirmed' => true,
            ],
        ], [
            'advance_to_invoice' => 150,
            'advance_to_previous' => 50,
            'payment_to_previous' => 250,
            'credit_term_days' => 15,
        ]));

        $response->assertCreated();
        $invoice = SaleInvoice::where('business_id', $f['business']->id)->firstOrFail();

        $this->assertEquals(800.0, (float) $invoice->final_total);
        $this->assertEquals(600.0, (float) $invoice->paid_amount); // M(450) + U(150)
        $this->assertEquals(200.0, (float) $invoice->due_amount);
        $this->assertSame('partially_paid', $invoice->payment_status);

        $snapshot = SaleInvoiceSettlementSnapshot::where('sale_invoice_id', $invoice->id)->firstOrFail();
        $this->assertEquals(800.0, (float) $snapshot->invoice_amount);
        $this->assertEquals(500.0, (float) $snapshot->previous_gross_outstanding);
        $this->assertEquals(200.0, (float) $snapshot->available_advance_before);
        $this->assertEquals(150.0, (float) $snapshot->advance_applied_to_invoice);
        $this->assertEquals(50.0, (float) $snapshot->advance_applied_to_previous);
        $this->assertEquals(250.0, (float) $snapshot->payment_allocated_to_previous);
        $this->assertEquals(450.0, (float) $snapshot->payment_allocated_to_invoice);
        $this->assertEquals(200.0, (float) $snapshot->new_invoice_outstanding);
        $this->assertEquals(400.0, (float) $snapshot->final_gross_outstanding);
        $this->assertEquals(0.0, (float) $snapshot->remaining_advance_after);

        // Oldest-first consumed ob1 (300) completely and ob2 untouched (200)
        $this->assertEquals(0.0, (float) $ob1->fresh()->remaining_amount);
        $this->assertSame('settled', $ob1->fresh()->status);
        $this->assertEquals(200.0, (float) $ob2->fresh()->remaining_amount);
        $this->assertSame('open', $ob2->fresh()->status);

        // Linked CustomerCollection created for C+V=300 without double-crediting financial accounts
        $collection = CustomerCollection::where('linked_sale_invoice_id', $invoice->id)->firstOrFail();
        $this->assertEquals(250.0, (float) $collection->total_tender_amount);
        $this->assertEquals(50.0, (float) $collection->applied_advance_amount);
        $this->assertEquals(300.0, (float) $collection->allocated_due_amount);

        // Financial accounts incremented exactly once for 500 cash and 200 bkash
        $this->assertEquals(1500.0, (float) $f['cashAccount']->fresh()->current_balance);
        $this->assertEquals(200.0, (float) $f['bkashAccount']->fresh()->current_balance);

        // Projection authoritative state
        $proj = CustomerAccountProjection::where('customer_id', $f['customer']->id)->firstOrFail();
        $this->assertEquals(400.0, (float) $proj->gross_receivables);
        $this->assertEquals(0.0, (float) $proj->available_advances);
        $this->assertEquals(400.0, (float) $proj->net_position);

        // Advance fully exhausted
        $this->assertEquals(0.0, (float) $adv->fresh()->remaining_amount);
        $this->assertSame('exhausted', $adv->fresh()->status);
    }

    public function test_manual_previous_due_allocation_targets_selected_obligation(): void
    {
        $f = $this->createSettlementFixture();
        $ob1 = $this->addPreviousObligation($f, 300.0, 'OB-MAN-1', 10);
        $ob2 = $this->addPreviousObligation($f, 200.0, 'OB-MAN-2', 4);

        $response = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [
            [
                'tender_key' => 't1',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAccount']->id,
                'tendered_amount' => 550, // 400 invoice + 150 to ob2
                'is_confirmed' => true,
            ],
        ], [
            'payment_to_previous' => 150,
            'manual_obligations' => [
                ['obligation_id' => $ob2->id, 'allocated_amount' => 150],
            ],
        ]));

        $response->assertCreated();
        $this->assertEquals(300.0, (float) $ob1->fresh()->remaining_amount);
        $this->assertEquals(50.0, (float) $ob2->fresh()->remaining_amount);
        $this->assertSame('partially_settled', $ob2->fresh()->status);
    }

    public function test_excess_payment_creating_new_advance_and_electronic_overpayment_guard(): void
    {
        $f = $this->createSettlementFixture();

        // Registered customer excess -> create_advance
        $response = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 2, [
            [
                'tender_key' => 't1',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAccount']->id,
                'tendered_amount' => 1000,
                'is_confirmed' => true,
            ],
        ], [
            'excess_resolution' => 'create_advance',
        ]));

        $response->assertCreated();
        $invoice = SaleInvoice::where('business_id', $f['business']->id)->firstOrFail();
        $this->assertEquals(800.0, (float) $invoice->paid_amount);
        $this->assertEquals(0.0, (float) $invoice->due_amount);

        $proj = CustomerAccountProjection::where('customer_id', $f['customer']->id)->firstOrFail();
        $this->assertEquals(200.0, (float) $proj->available_advances);
        $this->assertEquals(2000.0, (float) $f['cashAccount']->fresh()->current_balance);

        // Electronic overpayment without create_advance must be rejected
        $bad = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [
            [
                'tender_key' => 't2',
                'payment_method_id' => $f['bkashMethod']->id,
                'financial_account_id' => $f['bkashAccount']->id,
                'tendered_amount' => 500,
                'external_reference' => 'TRX-OVER-1',
                'is_confirmed' => true,
            ],
        ]));
        $bad->assertStatus(422);
    }

    public function test_credit_controls_block_walk_in_uninitialized_suspended_limit_and_overdue(): void
    {
        // 1. Walk-in credit sale blocked
        $f1 = $this->createSettlementFixture();
        $this->actingAs($f1['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f1, 1, [], [], $f1['walkIn']->id))
            ->assertStatus(422);

        // 2. Uninitialized account blocked
        $f2 = $this->createSettlementFixture([], false);
        $this->actingAs($f2['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f2, 1, []))
            ->assertStatus(422);

        // 3. Suspended policy blocked
        $f3 = $this->createSettlementFixture(['authorization_status' => 'suspended']);
        $this->actingAs($f3['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f3, 1, []))
            ->assertStatus(422);

        // 4. Credit limit exceeded blocked (limit 500, sale 800)
        $f4 = $this->createSettlementFixture(['credit_limit' => '500.000000']);
        $this->actingAs($f4['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f4, 2, []))
            ->assertStatus(422);

        // 5. Overdue policy block
        $f5 = $this->createSettlementFixture(['overdue_policy' => 'block', 'grace_period_days' => 0]);
        $this->addPreviousObligation($f5, 100.0, 'OB-OVERDUE', 20, now()->subDays(5)->toDateString());
        $this->actingAs($f5['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f5, 1, []))
            ->assertStatus(422);
    }

    public function test_settlement_preview_does_not_mutate_database(): void
    {
        $f = $this->createSettlementFixture();
        $this->addPreviousObligation($f, 300.0, 'OB-PREV-1');
        $this->addAvailableAdvance($f, 100.0);

        $res = $this->actingAs($f['owner'])->postJson('/grocery/pos/settlement/preview', [
            'customer_id' => $f['customer']->id,
            'invoice_amount' => 800,
            'tenders' => [
                [
                    'tender_key' => 't-prev',
                    'payment_method_id' => $f['cashMethod']->id,
                    'financial_account_id' => $f['cashAccount']->id,
                    'tendered_amount' => 500,
                    'is_confirmed' => true,
                ],
            ],
            'settlement' => [
                'advance_to_invoice' => 50,
                'advance_to_previous' => 50,
                'payment_to_previous' => 150,
                'credit_term_days' => 7,
            ],
        ]);

        $res->assertOk()
            ->assertJsonPath('amounts.new_invoice_outstanding', '400.00')
            ->assertJsonPath('amounts.final_gross_outstanding', '500.00')
            ->assertJsonPath('amounts.remaining_advance_after', '0.00');

        $this->assertEquals(0, SaleInvoice::where('business_id', $f['business']->id)->count());
        $this->assertEquals(0, SaleInvoiceSettlementSnapshot::count());
    }

    public function test_idempotency_and_tenant_isolation(): void
    {
        $f = $this->createSettlementFixture();
        $idem = 'idem-same-' . uniqid();

        $r1 = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [], [], null, $idem));
        $r1->assertCreated();

        $r2 = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [], [], null, $idem));
        $r2->assertSuccessful();

        $this->assertEquals(1, SaleInvoice::where('business_id', $f['business']->id)->count());
        $stock = StockBalance::where('variant_id', $f['variant']->id)->firstOrFail();
        $this->assertEquals(99.0, (float) $stock->quantity_on_hand);

        // Tenant isolation: another user/business cannot read obligations of $f['customer']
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
            ->getJson("/grocery/pos/customers/{$f['customer']->id}/obligations")
            ->assertStatus(404);
    }

    public function test_g063_1_scenarios_a_b_and_f_walk_in_cash_change_insufficient_and_unconfirmed_electronic(): void
    {
        $f = $this->createSettlementFixture();
        VariantPrice::where('variant_id', $f['variant']->id)->update(['approved_selling_price' => '826.5000']);

        // Scenario B: Walk-in 826.50 with Cash 500 -> rejected 422
        $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [
            [
                'tender_key' => 't-short',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAccount']->id,
                'tendered_amount' => 500,
                'is_confirmed' => true,
            ],
        ], [], $f['walkIn']->id))->assertStatus(422);

        // Scenario F: Electronic payment without confirmation -> rejected 422
        $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [
            [
                'tender_key' => 't-unconf',
                'payment_method_id' => $f['bkashMethod']->id,
                'financial_account_id' => $f['bkashAccount']->id,
                'tendered_amount' => 826.50,
                'external_reference' => 'TRX-UNCONF-1',
                'is_confirmed' => false,
            ],
        ], [], $f['walkIn']->id))->assertStatus(422);

        // Scenario A: Walk-in 826.50 with Cash 1000 -> Change 173.50, Retained 826.50
        $resA = $this->actingAs($f['owner'])->postJson('/grocery/pos/checkout', $this->checkoutPayload($f, 1, [
            [
                'tender_key' => 't-ok',
                'payment_method_id' => $f['cashMethod']->id,
                'financial_account_id' => $f['cashAccount']->id,
                'tendered_amount' => 1000,
                'is_confirmed' => true,
            ],
        ], [], $f['walkIn']->id));

        $resA->assertCreated();
        $this->assertEquals(173.50, (float) $resA->json('payment.cash_change_amount'));
        $this->assertEquals(826.50, (float) $resA->json('payment.net_cash_retained'));
        $this->assertEquals(1826.50, (float) $f['cashAccount']->fresh()->current_balance);
    }
}
