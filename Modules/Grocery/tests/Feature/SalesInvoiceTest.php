<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceAuditLog;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\SalesInvoiceNumberingService;
use Modules\Grocery\Services\TaxProfileService;
use Tests\TestCase;

class SalesInvoiceTest extends TestCase
{
    use RefreshDatabase;

    private function createSalesInvoiceFixture(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $cashier = User::factory()->create(['email_verified_at' => now()]);

        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Dhaka Fresh Mart',
            'slug' => 'dhaka-fresh-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);
        $business->users()->attach($cashier->id, ['role' => 'member', 'status' => 'active']);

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
            'name' => 'Beverages',
            'code' => 'CAT-01',
            'slug' => 'beverages',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $profileSvc = app(TaxProfileService::class);
        $excl5 = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'EXCL-5',
            'name' => 'Exclusive VAT 5%',
            'classification' => 'standard_taxable',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'exclusive',
            'rate' => '5',
        ]);
        $incl5 = $profileSvc->createProfile($business->id, $owner->id, [
            'code' => 'INCL-5',
            'name' => 'Inclusive VAT 5%',
            'classification' => 'standard_taxable',
            'component_name' => 'VAT',
            'calculation_method' => 'percentage',
            'price_inclusion_mode' => 'inclusive',
            'rate' => '5',
        ]);

        $productA = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'name' => 'Premium Oil 1L',
            'name_bn' => 'প্রিমিয়াম তেল ১ লিটার',
            'code' => 'PRD-OIL-1L',
            'slug' => 'premium-oil-1l',
            'product_type' => 'packaged',
            'status' => 'active',
            'tax_profile_id' => $excl5->id,
            'created_by' => $owner->id,
        ]);
        $variantA = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $productA->id,
            'sku' => 'VAR-OIL-1L',
            'code' => 'VAR-OIL-1L',
            'name' => '1L Bottle',
            'base_unit_id' => $pcs->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variantA->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '463.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $warehouse->id,
            'variant_id' => $variantA->id,
            'base_unit_id' => $pcs->id,
            'quantity_on_hand' => '25.000000',
        ]);

        $productB = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'name' => 'Biscuit Pack',
            'code' => 'PRD-BISC',
            'slug' => 'biscuit-pack',
            'product_type' => 'packaged',
            'status' => 'active',
            'tax_profile_id' => $incl5->id,
            'created_by' => $owner->id,
        ]);
        $variantB = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $productB->id,
            'sku' => 'VAR-BISC',
            'code' => 'VAR-BISC',
            'name' => 'Pack',
            'base_unit_id' => $pcs->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variantB->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '105.0000',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $warehouse->id,
            'variant_id' => $variantB->id,
            'base_unit_id' => $pcs->id,
            'quantity_on_hand' => '30.000000',
        ]);

        $customer = Customer::forceCreate([
            'business_id' => $business->id,
            'customer_code' => 'CUST-0001',
            'name' => 'Rahim Traders',
            'primary_phone' => '01711000001',
            'status' => 'active',
            'is_walk_in' => false,
            'credit_limit' => '5000.00',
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
            'owner',
            'cashier',
            'business',
            'shop',
            'warehouse',
            'pcs',
            'productA',
            'variantA',
            'productB',
            'variantB',
            'customer',
            'excl5',
            'incl5',
        );
    }

    public function test_scenario_a_b_d_create_draft_invoice_with_discounts_and_exclusive_tax_without_posting(): void
    {
        $f = $this->createSalesInvoiceFixture();

        // 2 * 463 = 926 gross; line discount = 51 -> 875; invoice discount = 75 -> 800; 5% exclusive VAT = 40 -> 840
        $payload = [
            'idempotency_key' => 'pos-draft-key-001',
            'customer_id' => $f['customer']->id,
            'pricing_mode' => 'automatic',
            'invoice_discount_type' => 'fixed',
            'invoice_discount_input' => 75,
            'invoice_discount_reason' => 'VIP adjustment',
            'notes' => 'Deliver in evening',
            'items' => [
                [
                    'draft_line_id' => 'line-1',
                    'variant_id' => $f['variantA']->id,
                    'quantity' => 2,
                    'line_discount_type' => 'fixed',
                    'line_discount_input' => 51,
                    'line_discount_reason' => 'Promo',
                ],
            ],
        ];

        $res = $this->actingAs($f['owner'])->postJson('/grocery/sales-invoices/from-pos', $payload);
        $res->assertCreated()
            ->assertJsonPath('invoice.draft_reference', 'DFT-000001')
            ->assertJsonPath('invoice.document_status', 'draft')
            ->assertJsonPath('invoice.gross_subtotal', '926.00')
            ->assertJsonPath('invoice.product_discount_total', '51.00')
            ->assertJsonPath('invoice.invoice_discount_amount', '75.00')
            ->assertJsonPath('invoice.net_sales_excluding_tax', '800.00')
            ->assertJsonPath('invoice.additional_tax_total', '40.00')
            ->assertJsonPath('invoice.final_total', '840.00');

        // Idempotency check
        $res2 = $this->actingAs($f['owner'])->postJson('/grocery/sales-invoices/from-pos', $payload);
        $res2->assertCreated()
            ->assertJsonPath('invoice.id', $res->json('invoice.id'))
            ->assertJsonPath('invoice.draft_reference', 'DFT-000001');

        // Non-posting guarantee: StockBalance and CustomerAccountEntry unchanged
        $stock = StockBalance::where('variant_id', $f['variantA']->id)->first();
        $this->assertEquals(25.0, (float) $stock->quantity_on_hand);
        $this->assertSame(2, CustomerAccountEntry::where('customer_id', $f['customer']->id)->count());
    }

    public function test_scenario_c_tax_inclusive_draft_invoice_calculation(): void
    {
        $f = $this->createSalesInvoiceFixture();

        $res = $this->actingAs($f['owner'])->postJson('/grocery/sales-invoices/from-pos', [
            'customer_id' => $f['customer']->id,
            'items' => [
                [
                    'draft_line_id' => 'line-incl',
                    'variant_id' => $f['variantB']->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $res->assertCreated()
            ->assertJsonPath('invoice.gross_subtotal', '105.00')
            ->assertJsonPath('invoice.net_sales_excluding_tax', '100.00')
            ->assertJsonPath('invoice.included_tax_total', '5.00')
            ->assertJsonPath('invoice.additional_tax_total', '0.00')
            ->assertJsonPath('invoice.final_total', '105.00');
    }

    public function test_scenario_e_f_g_draft_update_version_conflict_validate_and_cancel(): void
    {
        $f = $this->createSalesInvoiceFixture();

        $create = $this->actingAs($f['owner'])->postJson('/grocery/sales-invoices/from-pos', [
            'customer_id' => $f['customer']->id,
            'items' => [
                [
                    'draft_line_id' => 'line-1',
                    'variant_id' => $f['variantB']->id,
                    'quantity' => 1,
                ],
            ],
        ]);
        $invoiceId = $create->json('invoice.id');

        // Optimistic lock conflict (stale expected_version = 99)
        $conflict = $this->actingAs($f['owner'])->putJson("/grocery/sales-invoices/{$invoiceId}", [
            'expected_version' => 99,
            'customer_id' => $f['customer']->id,
            'items' => [
                ['draft_line_id' => 'line-1', 'variant_id' => $f['variantB']->id, 'quantity' => 2],
            ],
        ]);
        $conflict->assertStatus(409);

        // Valid update with expected_version = 1
        $updated = $this->actingAs($f['owner'])->putJson("/grocery/sales-invoices/{$invoiceId}", [
            'expected_version' => 1,
            'customer_id' => $f['customer']->id,
            'items' => [
                ['draft_line_id' => 'line-1', 'variant_id' => $f['variantB']->id, 'quantity' => 2],
            ],
        ]);
        $updated->assertOk()
            ->assertJsonPath('invoice.version', 2);
        $this->assertEquals(210.0, (float) $updated->json('invoice.final_total'));

        // Validate draft (advisory)
        $validated = $this->actingAs($f['owner'])->postJson("/grocery/sales-invoices/{$invoiceId}/validate");
        $validated->assertOk()
            ->assertJsonPath('invoice.document_status', 'validated_draft');

        // Cancel draft with audit log
        $cancelled = $this->actingAs($f['owner'])->postJson("/grocery/sales-invoices/{$invoiceId}/cancel", [
            'reason' => 'Customer changed order',
        ]);
        $cancelled->assertOk()
            ->assertJsonPath('invoice.document_status', 'cancelled_draft')
            ->assertJsonPath('invoice.cancellation_reason', 'Customer changed order');

        $this->assertTrue(
            SaleInvoiceAuditLog::where('sale_invoice_id', $invoiceId)
                ->where('event', 'draft_cancelled')
                ->exists()
        );
    }

    public function test_scenario_h_i_j_k_l_m_n_numbering_snapshot_immutability_stock_tenant_and_posting_boundary(): void
    {
        $f = $this->createSalesInvoiceFixture();

        // H: Sequential numbering
        $numSvc = app(SalesInvoiceNumberingService::class);
        $this->assertSame('DFT-000001', $numSvc->nextDraftReference($f['business']->id, $f['shop']));
        $this->assertSame('DFT-000002', $numSvc->nextDraftReference($f['business']->id, $f['shop']));
        $this->assertSame('INV-000001', $numSvc->nextFinalInvoiceNumber($f['business']->id, $f['shop']));

        // Create draft invoice
        $create = $this->actingAs($f['owner'])->postJson('/grocery/sales-invoices/from-pos', [
            'customer_id' => $f['customer']->id,
            'items' => [
                ['draft_line_id' => 'line-1', 'variant_id' => $f['variantA']->id, 'quantity' => 1],
            ],
        ]);
        $create->assertCreated();
        $invoiceId = $create->json('invoice.id');

        // J: Historical snapshot immutability when catalog product name/price changes
        $f['productA']->update(['name' => 'Renamed Oil 1L']);
        VariantPrice::where('variant_id', $f['variantA']->id)->update(['approved_selling_price' => '500.0000']);

        $show = $this->actingAs($f['owner'])->getJson("/grocery/sales-invoices/{$invoiceId}");
        $show->assertOk()
            ->assertJsonPath('invoice.lines.0.product_name_snapshot', 'Premium Oil 1L');
        $this->assertEquals(463.0, (float) $show->json('invoice.lines.0.unit_price'));

        // I: Reloading in POS revalidates with latest price
        $posEdit = $this->actingAs($f['owner'])->get("/grocery/pos?draft_invoice_id={$invoiceId}");
        $posEdit->assertOk();

        // K: Stock restriction (quantity > available 25) rejected on draft validation
        $overStockDraft = $this->actingAs($f['owner'])->postJson('/grocery/sales-invoices/from-pos', [
            'customer_id' => $f['customer']->id,
            'items' => [
                ['draft_line_id' => 'line-over', 'variant_id' => $f['variantA']->id, 'quantity' => 99],
            ],
        ]);
        $overStockDraft->assertCreated();
        $this->actingAs($f['owner'])
            ->postJson('/grocery/sales-invoices/' . $overStockDraft->json('invoice.id') . '/validate')
            ->assertStatus(422);

        // M: Premature final posting boundary (blocked in G060)
        $postAttempt = $this->actingAs($f['owner'])->postJson("/grocery/sales-invoices/{$invoiceId}/post");
        $postAttempt->assertStatus(422);

        // L: Tenant isolation (other business gets 404)
        $otherOwner = User::factory()->create(['email_verified_at' => now()]);
        $otherBusiness = Business::create([
            'owner_id' => $otherOwner->id,
            'created_by' => $otherOwner->id,
            'name' => 'Other Mart',
            'slug' => 'other-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBusiness->users()->attach($otherOwner->id, ['role' => 'owner', 'status' => 'active']);
        $this->actingAs($otherOwner)->getJson("/grocery/sales-invoices/{$invoiceId}")->assertNotFound();
        $this->actingAs($otherOwner)->postJson("/grocery/sales-invoices/{$invoiceId}/validate")->assertNotFound();

        // N: Index, CSV export, numbering settings
        $this->actingAs($f['owner'])->get('/grocery/sales-invoices')->assertOk();
        $this->actingAs($f['owner'])->get('/grocery/sales-invoices/export')->assertOk();
        $this->actingAs($f['owner'])->post('/grocery/sales-invoices/numbering-settings', [
            'draft_prefix' => 'DFT',
            'invoice_prefix' => 'SINV',
            'include_shop_code' => false,
            'include_year' => true,
            'sequence_padding' => 5,
            'scope' => 'business',
            'reset_yearly' => true,
        ])->assertRedirect();
    }
}
