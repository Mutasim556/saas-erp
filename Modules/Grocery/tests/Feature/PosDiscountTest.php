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
use Modules\Grocery\Models\SalesDiscountPolicy;
use Modules\Grocery\Models\SalesDiscountRule;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\InvoiceDiscountAllocationService;
use Tests\TestCase;

class PosDiscountTest extends TestCase
{
    use RefreshDatabase;

    private function createDiscountFixture(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $cashier = User::factory()->create(['email_verified_at' => now()]);

        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Discount Test Mart',
            'slug' => 'discount-test-mart',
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
            'name' => 'Groceries',
            'code' => 'CAT-01',
            'slug' => 'groceries',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $makeVariant = function (string $name, string $sku, string $retailPrice, ?string $wholesalePrice = null) use ($business, $category, $kg, $warehouse, $owner) {
            $product = Product::forceCreate([
                'business_id' => $business->id,
                'category_id' => $category->id,
                'name' => $name,
                'code' => 'PRD-' . $sku,
                'slug' => strtolower($sku),
                'product_type' => 'loose',
                'base_unit_id' => $kg->id,
                'status' => 'active',
                'created_by' => $owner->id,
            ]);
            $variant = ProductVariant::forceCreate([
                'business_id' => $business->id,
                'product_id' => $product->id,
                'name' => $name,
                'sku' => $sku,
                'code' => 'VAR-' . $sku,
                'base_unit_id' => $kg->id,
                'status' => 'active',
                'created_by' => $owner->id,
            ]);
            StockBalance::forceCreate([
                'business_id' => $business->id,
                'warehouse_id' => $warehouse->id,
                'variant_id' => $variant->id,
                'base_unit_id' => $kg->id,
                'quantity_on_hand' => '500.000000',
            ]);
            VariantPrice::forceCreate([
                'business_id' => $business->id,
                'variant_id' => $variant->id,
                'pricing_channel' => 'retail',
                'approved_selling_price' => $retailPrice,
                'status' => 'active',
                'created_by' => $owner->id,
            ]);
            if ($wholesalePrice !== null) {
                VariantPrice::forceCreate([
                    'business_id' => $business->id,
                    'variant_id' => $variant->id,
                    'pricing_channel' => 'wholesale',
                    'approved_selling_price' => $wholesalePrice,
                    'status' => 'active',
                    'created_by' => $owner->id,
                ]);
            }

            return $variant;
        };

        $rice = $makeVariant('Miniket Rice', 'RICE-1', '80.0000', '75.0000');
        $oil = $makeVariant('Soybean Oil', 'OIL-1', '185.0000');
        $eggs = $makeVariant('Chicken Eggs', 'EGG-1', '13.0000');

        $customer = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-000010',
            'customer_type' => 'retail',
            'name' => 'Karim Buyer',
            'primary_phone' => '+8801711112233',
            'is_walk_in' => false,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        // Previous due BDT 500 & Advance BDT 200 (Scenarios P & Q)
        CustomerAccountEntry::forceCreate([
            'business_id' => $business->id,
            'customer_id' => $customer->id,
            'entry_type' => 'receivable_opening',
            'reference_type' => 'opening_balance',
            'reference_id' => 1,
            'reference_number' => 'COB-0001',
            'debit_amount' => '500.000000',
            'credit_amount' => '0.000000',
            'signed_delta' => '500.000000',
            'effective_date' => now()->subDay()->toDateString(),
            'actor_id' => $owner->id,
            'idempotency_key' => 'ob-1',
            'created_at' => now()->subDay(),
        ]);
        CustomerAccountEntry::forceCreate([
            'business_id' => $business->id,
            'customer_id' => $customer->id,
            'entry_type' => 'advance_receipt',
            'reference_type' => 'customer_collection',
            'reference_id' => 1,
            'reference_number' => 'CDC-0001',
            'debit_amount' => '0.000000',
            'credit_amount' => '200.000000',
            'signed_delta' => '-200.000000',
            'effective_date' => now()->subDay()->toDateString(),
            'actor_id' => $owner->id,
            'idempotency_key' => 'adv-1',
            'created_at' => now()->subDay(),
        ]);

        return compact('owner', 'cashier', 'business', 'shop', 'warehouse', 'rice', 'oil', 'eggs', 'customer');
    }

    public function test_canonical_calculations_exact_allocation_and_rounding_residual(): void
    {
        $f = $this->createDiscountFixture();
        $allocator = app(InvoiceDiscountAllocationService::class);

        // Scenario F: 0.01 rounding residual across 3 equal lines -> exact 0.01 deterministic recipient
        $residual = $allocator->allocate('0.01', [
            'line-c' => '100.00',
            'line-a' => '100.00',
            'line-b' => '100.00',
        ]);
        $this->assertSame('0.01', $residual['total_allocated']);
        $this->assertSame('0.01', $residual['allocations']['line-a']);
        $this->assertSame('0.00', $residual['allocations']['line-b']);
        $this->assertSame('0.00', $residual['allocations']['line-c']);

        // Scenarios A, B, C & E: Mandatory 3-product invoice allocation (400-25=375, 370-20=350, 156-6=150; inv disc 75 -> 32.14, 30.00, 12.86; final 800)
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'customer_id' => $f['customer']->id,
                'invoice_discount_type' => 'fixed',
                'invoice_discount_input' => 75,
                'items' => [
                    [
                        'draft_line_id' => 'rice',
                        'variant_id' => $f['rice']->id,
                        'quantity' => 5, // 5 * 80 = 400
                        'unit_price' => '80',
                        'line_discount_type' => 'fixed',
                        'line_discount_input' => 25,
                    ],
                    [
                        'draft_line_id' => 'oil',
                        'variant_id' => $f['oil']->id,
                        'quantity' => 2, // 2 * 185 = 370
                        'unit_price' => '185',
                        'line_discount_type' => 'fixed',
                        'line_discount_input' => 20,
                    ],
                    [
                        'draft_line_id' => 'eggs',
                        'variant_id' => $f['eggs']->id,
                        'quantity' => 12, // 12 * 13 = 156
                        'unit_price' => '13',
                        'line_discount_type' => 'fixed',
                        'line_discount_input' => 6,
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', false)
            ->assertJsonPath('gross_subtotal', '926.00')
            ->assertJsonPath('total_product_discounts', '51.00')
            ->assertJsonPath('subtotal_after_product_discounts', '875.00')
            ->assertJsonPath('invoice_discount_amount', '75.00')
            ->assertJsonPath('total_discount_savings', '126.00')
            ->assertJsonPath('final_before_tax', '800.00')
            ->assertJsonPath('items.0.net_before_invoice_discount', '375.00')
            ->assertJsonPath('items.0.allocated_invoice_discount', '32.14')
            ->assertJsonPath('items.0.final_line_amount', '342.86')
            ->assertJsonPath('items.1.allocated_invoice_discount', '30.00')
            ->assertJsonPath('items.1.final_line_amount', '320.00')
            ->assertJsonPath('items.2.allocated_invoice_discount', '12.86')
            ->assertJsonPath('items.2.final_line_amount', '137.14');

        // Scenario D: Percentage stacking (1000 - 10% = 900, 5% inv = 45, final = 855)
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'invoice_discount_type' => 'percentage',
                'invoice_discount_input' => 5,
                'items' => [[
                    'draft_line_id' => 'rice-stack',
                    'variant_id' => $f['rice']->id,
                    'quantity' => 12.5, // 12.5 * 80 = 1000
                    'unit_price' => '80',
                    'line_discount_type' => 'percentage',
                    'line_discount_input' => 10,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('gross_subtotal', '1000.00')
            ->assertJsonPath('total_product_discounts', '100.00')
            ->assertJsonPath('subtotal_after_product_discounts', '900.00')
            ->assertJsonPath('invoice_discount_amount', '45.00')
            ->assertJsonPath('final_before_tax', '855.00');
    }

    public function test_invalid_discounts_permissions_approval_invalidation_and_minimum_price(): void
    {
        $f = $this->createDiscountFixture();

        SalesDiscountPolicy::create([
            'business_id' => $f['business']->id,
            'max_cashier_product_pct' => '5.0000',
            'max_cashier_invoice_pct' => '5.0000',
            'max_combined_pct' => '10.0000',
            'minimum_price_enforcement' => 'strict',
            'status' => 'active',
        ]);

        // Scenario G & H: Discount > gross & > 100% rejected
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'l1',
                    'variant_id' => $f['rice']->id,
                    'quantity' => 1, // 80
                    'unit_price' => '80',
                    'line_discount_type' => 'fixed',
                    'line_discount_input' => 120,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'invalid_discount');

        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'l1',
                    'variant_id' => $f['rice']->id,
                    'quantity' => 1,
                    'unit_price' => '80',
                    'line_discount_type' => 'percentage',
                    'line_discount_input' => 105,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'invalid_discount');

        // Scenario K: Cashier exceeds 5% limit -> requires approval, cannot self-approve (403)
        $this->actingAs($f['cashier'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'l1',
                    'variant_id' => $f['rice']->id,
                    'quantity' => 5, // 400
                    'unit_price' => '80',
                    'line_discount_type' => 'percentage',
                    'line_discount_input' => 8,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.line_requires_approval', true);

        $this->actingAs($f['cashier'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/approve', [
                'scope' => 'line',
                'draft_line_id' => 'l1',
                'variant_id' => $f['rice']->id,
                'quantity' => 5,
                'unit_price' => 80,
                'discount_type' => 'percentage',
                'discount_value' => 8,
                'discount_amount' => 32,
                'reason' => 'Self approve attempt',
            ])
            ->assertForbidden();

        // Owner approves -> valid for qty 5, invalidated when qty changes to 6 (Scenario L)
        $approvalRes = $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/approve', [
                'scope' => 'line',
                'draft_line_id' => 'l1',
                'variant_id' => $f['rice']->id,
                'quantity' => 5,
                'unit_price' => 80,
                'discount_type' => 'percentage',
                'discount_value' => 8,
                'discount_amount' => 32,
                'reason' => 'Manager approved 8%',
            ])
            ->assertOk();

        $approvalId = $approvalRes->json('approval_id');

        $this->actingAs($f['cashier'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'l1',
                    'variant_id' => $f['rice']->id,
                    'quantity' => 5,
                    'unit_price' => '80',
                    'line_discount_type' => 'percentage',
                    'line_discount_input' => 8,
                    'discount_approval_id' => $approvalId,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', false);

        $this->actingAs($f['cashier'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'l1',
                    'variant_id' => $f['rice']->id,
                    'quantity' => 6, // Material qty change invalidates approval
                    'unit_price' => '80',
                    'line_discount_type' => 'percentage',
                    'line_discount_input' => 8,
                    'discount_approval_id' => $approvalId,
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.line_requires_approval', true);

        // Scenario J: Minimum selling price protection after discounts
        ShopVariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'shop_id' => $f['shop']->id,
            'variant_id' => $f['rice']->id,
            'pricing_channel' => 'retail',
            'pricing_mode' => 'inherit',
            'minimum_selling_price' => '75.0000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);

        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->postJson('/grocery/pos/discounts/validate', [
                'items' => [[
                    'draft_line_id' => 'l1',
                    'variant_id' => $f['rice']->id,
                    'quantity' => 1,
                    'unit_price' => '80',
                    'line_discount_type' => 'fixed',
                    'line_discount_input' => 10, // Net 70 < min 75
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'invalid_discount');
    }

    public function test_excluded_product_wholesale_discount_draft_recovery_and_no_posting(): void
    {
        $f = $this->createDiscountFixture();

        // Scenario O: Eggs excluded from invoice discount
        SalesDiscountRule::create([
            'business_id' => $f['business']->id,
            'scope_type' => 'variant',
            'scope_id' => $f['eggs']->id,
            'is_excluded_from_invoice_discount' => true,
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);

        // Scenario R: Save draft with wholesale pricing + line & invoice discounts + recover
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->putJson('/grocery/pos/draft', [
                'workspace_key' => 'disc-ws',
                'customer_id' => $f['customer']->id,
                'pricing_mode' => 'wholesale',
                'invoice_discount_type' => 'fixed',
                'invoice_discount_input' => 25,
                'items' => [
                    [
                        'draft_line_id' => 'rice-ws',
                        'variant_id' => $f['rice']->id,
                        'quantity' => 2, // 2 * 75 = 150 wholesale
                        'unit_price' => '75',
                        'line_discount_type' => 'fixed',
                        'line_discount_input' => 10, // Net 140
                    ],
                    [
                        'draft_line_id' => 'eggs-ex',
                        'variant_id' => $f['eggs']->id,
                        'quantity' => 10, // 10 * 13 = 130
                        'unit_price' => '13',
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('items.0.allocated_invoice_discount', '25.00')
            ->assertJsonPath('items.0.final_line_amount', '115.00')
            ->assertJsonPath('items.1.discount_excluded', true)
            ->assertJsonPath('items.1.allocated_invoice_discount', '0.00');

        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shop']->id])
            ->getJson('/grocery/pos/draft?workspace_key=disc-ws')
            ->assertOk()
            ->assertJsonPath('draft.invoice_discount_amount', '25.00')
            ->assertJsonPath('draft.items.0.line_discount_amount', '10.00')
            ->assertJsonPath('draft.items.0.allocated_invoice_discount', '25.00');

        // Scenarios P, Q & T: Previous due (500), advance (200), and stock (500) untouched
        $this->assertSame(2, CustomerAccountEntry::where('customer_id', $f['customer']->id)->count());
        $this->assertSame(0, bccomp((string) StockBalance::where('variant_id', $f['rice']->id)->value('quantity_on_hand'), '500', 6));
    }
}
