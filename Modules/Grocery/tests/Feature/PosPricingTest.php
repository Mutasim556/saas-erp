<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Contracts\PricingCostProvider;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\PriceChangeRequest;
use Modules\Grocery\Models\PricingPolicy;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\CustomerGroupPricingService;
use Modules\Grocery\Services\PricingService;
use Tests\TestCase;

class PosPricingTest extends TestCase
{
    use RefreshDatabase;

    private function createPricingFixture(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $cashier = User::factory()->create(['email_verified_at' => now()]);

        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Pricing Test Mart',
            'slug' => 'pricing-test-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);
        $business->users()->attach($cashier->id, ['role' => 'member', 'status' => 'active']);

        $shopA = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Shop A',
            'code' => 'SHP-A',
            'slug' => 'shop-a',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $shopB = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Shop B',
            'code' => 'SHP-B',
            'slug' => 'shop-b',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $warehouseA = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shopA->id,
            'name' => 'Floor A',
            'code' => 'WH-A',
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
            'name' => 'Staples',
            'code' => 'CAT-01',
            'slug' => 'staples',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $product = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'name' => 'Chicken Eggs',
            'code' => 'PRD-EGG',
            'slug' => 'chicken-eggs',
            'product_type' => 'packaged',
            'base_unit_id' => $pcs->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'name' => 'Chicken Eggs',
            'sku' => 'SKU-EGG',
            'code' => 'VAR-EGG',
            'base_unit_id' => $pcs->id,
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $warehouseA->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $pcs->id,
            'quantity_on_hand' => '500.000000',
        ]);

        $walkIn = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-WALKIN',
            'customer_type' => 'retail',
            'name' => 'Walk-in Customer',
            'is_walk_in' => true,
            'pricing_preference' => 'retail',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $wsGroup = CustomerGroup::create([
            'business_id' => $business->id,
            'group_code' => 'GRP-WS',
            'name' => 'Wholesale Group',
            'slug' => 'wholesale-group',
            'pricing_preference' => 'wholesale',
            'credit_preference' => 'none',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $wsCustomer = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-WS',
            'customer_type' => 'wholesale',
            'customer_group_id' => $wsGroup->id,
            'name' => 'Rahim Wholesale',
            'primary_phone' => '+8801711000099',
            'is_walk_in' => false,
            'pricing_preference' => 'wholesale',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $wsCustomer->load('customerGroup');

        return compact('owner', 'cashier', 'business', 'shopA', 'shopB', 'warehouseA', 'pcs', 'category', 'product', 'variant', 'walkIn', 'wsGroup', 'wsCustomer');
    }

    public function test_retail_wholesale_shop_override_inheritance_and_unit_pricing(): void
    {
        $f = $this->createPricingFixture();
        $pricing = app(CustomerGroupPricingService::class);

        // Retail: 80, Wholesale: 75 (min 12)
        VariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '80.0000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);
        VariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'pricing_channel' => 'wholesale',
            'approved_selling_price' => '75.0000',
            'minimum_quantity' => '12.000000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);

        // Scenario A: Retail vs Wholesale
        $resRetail = $pricing->resolvePrice($f['business']->id, $f['variant']->id, $f['walkIn'], null, $f['shopA']->id, null, '1');
        $this->assertSame('resolved', $resRetail['status']);
        $this->assertSame('80', $resRetail['resolved_price']);

        // Scenario H: Quantity 11 -> below wholesale minimum; Quantity 12 -> resolved 75
        $res11 = $pricing->resolvePrice($f['business']->id, $f['variant']->id, $f['wsCustomer'], null, $f['shopA']->id, null, '11');
        $this->assertSame('below_wholesale_minimum', $res11['status']);
        $this->assertNull($res11['resolved_price']);

        $res12 = $pricing->resolvePrice($f['business']->id, $f['variant']->id, $f['wsCustomer'], null, $f['shopA']->id, null, '12');
        $this->assertSame('resolved', $res12['status']);
        $this->assertSame('75', $res12['resolved_price']);

        // Scenario B & C: Shop A override 82, Shop B inherits 80
        ShopVariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'shop_id' => $f['shopA']->id,
            'variant_id' => $f['variant']->id,
            'pricing_channel' => 'retail',
            'pricing_mode' => 'manual_override',
            'manual_price' => '82.0000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);
        $shopARes = $pricing->resolvePrice($f['business']->id, $f['variant']->id, $f['walkIn'], null, $f['shopA']->id, null, '1');
        $shopBRes = $pricing->resolvePrice($f['business']->id, $f['variant']->id, $f['walkIn'], null, $f['shopB']->id, null, '1');
        $this->assertSame('82', $shopARes['resolved_price']);
        $this->assertSame('80', $shopBRes['resolved_price']);

        // Scenario J: Unit-specific pricing (Packet=20, Box of 12=228, not 240)
        $boxUnit = Unit::forceCreate([
            'business_id' => $f['business']->id,
            'name' => 'Box',
            'code' => 'UNIT-BOX',
            'short_name' => 'box',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);
        $vuBox = VariantUnit::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'unit_id' => $boxUnit->id,
            'numerator' => '12.000000',
            'denominator' => '1.000000',
            'is_sales_unit' => true,
            'status' => 'active',
        ]);
        VariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'variant_unit_id' => $vuBox->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '228.0000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);
        $boxRes = $pricing->resolvePrice($f['business']->id, $f['variant']->id, $f['walkIn'], null, $f['shopB']->id, $vuBox->id, '1');
        $this->assertSame('228', $boxRes['resolved_price']);
        $this->assertSame('business_unit_price', $boxRes['price_source']);
    }

    public function test_markup_margin_and_actual_purchase_cost_history(): void
    {
        $f = $this->createPricingFixture();
        $corePricing = app(PricingService::class);
        $costProvider = app(PricingCostProvider::class);

        // Scenarios D, E, F
        $fixed = $corePricing->calculateSuggestedPrice('70', 'fixed_profit', '10', 'none');
        $this->assertSame('80', $fixed['rounded_price']);

        $markup = $corePricing->calculateSuggestedPrice('70', 'markup_percentage', '20', 'none');
        $this->assertSame('84', $markup['rounded_price']);

        $margin = $corePricing->calculateSuggestedPrice('70', 'target_margin', '20', 'nearest_paisa');
        $this->assertSame(0, bccomp($margin['rounded_price'], '87.50', 2));

        // Scenario M: Unknown cost basis never returns 0
        $unknownCost = $costProvider->getCostPerBaseUnit($f['business']->id, $f['variant']->id, 'weighted_average');
        $this->assertFalse($unknownCost['available']);
        $this->assertNull($unknownCost['cost_per_base_unit']);

        // Scenario G: 100@60 + 150@65 + 250@70 + 200@75 = 700 kg, value 48250, avg ~68.928571, latest 75
        InventoryValuationBalance::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'warehouse_id' => $f['warehouseA']->id,
            'costing_method' => 'weighted_average',
            'valued_quantity' => '700.000000',
            'known_inventory_value' => '48250.000000',
            'unresolved_cost_quantity' => '0.000000',
            'cost_completeness_status' => 'fully_valued',
            'version' => 1,
        ]);

        $movement = StockMovement::forceCreate([
            'business_id' => $f['business']->id,
            'warehouse_id' => $f['warehouseA']->id,
            'variant_id' => $f['variant']->id,
            'unit_id' => $f['pcs']->id,
            'base_unit_id' => $f['pcs']->id,
            'movement_type' => 'purchase_receipt',
            'direction' => 'in',
            'source_type' => 'purchase_invoice',
            'source_id' => 99,
            'quantity' => '200.000000',
            'conversion_numerator' => '1.000000',
            'conversion_denominator' => '1.000000',
            'base_quantity' => '200.000000',
            'occurred_at' => now(),
            'idempotency_key' => 'test-pi-99',
            'created_by' => $f['owner']->id,
        ]);
        InventoryCostLayer::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'warehouse_id' => $f['warehouseA']->id,
            'stock_movement_id' => $movement->id,
            'source_type' => 'purchase_invoice',
            'source_id' => 99,
            'original_quantity' => '200.000000',
            'remaining_quantity' => '200.000000',
            'unit_cost' => '75.000000',
            'original_value' => '15000.000000',
            'remaining_value' => '15000.000000',
            'is_cost_known' => true,
            'acquired_at' => now(),
        ]);

        $avg = $costProvider->getCostPerBaseUnit($f['business']->id, $f['variant']->id, 'weighted_average');
        $latest = $costProvider->getCostPerBaseUnit($f['business']->id, $f['variant']->id, 'latest_purchase');

        $this->assertTrue($avg['available']);
        $this->assertSame('68.928571', $avg['cost_per_base_unit']);
        $this->assertTrue($latest['available']);
        $this->assertSame(0, bccomp((string) $latest['cost_per_base_unit'], '75', 6));
    }

    public function test_pos_repricing_quantity_drop_missing_wholesale_pending_approval_and_override_auth(): void
    {
        $f = $this->createPricingFixture();

        VariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '13.0000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);
        VariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'pricing_channel' => 'wholesale',
            'approved_selling_price' => '12.0000',
            'minimum_quantity' => '12.000000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);

        // Scenario N: Pending approval keeps active price 13
        PriceChangeRequest::forceCreate([
            'business_id' => $f['business']->id,
            'variant_id' => $f['variant']->id,
            'pricing_channel' => 'retail',
            'current_selling_price' => '13.0000',
            'proposed_selling_price' => '15.0000',
            'trigger_source' => 'purchase_cost_change',
            'status' => 'pending',
            'requested_by' => $f['owner']->id,
        ]);

        // Scenario Q: Unauthorized cashier cannot view confidential cost/margin
        $this->actingAs($f['cashier'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shopA']->id])
            ->getJson("/grocery/pos/pricing/details?variant_id={$f['variant']->id}")
            ->assertOk()
            ->assertJsonPath('can_view_confidential', false)
            ->assertJsonPath('applied.resolved_price', '13')
            ->assertJsonPath('applied.has_pending_approval', true)
            ->assertJsonMissingPath('applied.confidential');

        // Scenario O: Unauthorized cashier rejected from manual price override (403)
        $this->actingAs($f['cashier'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shopA']->id])
            ->postJson('/grocery/pos/pricing/override', [
                'variant_id' => $f['variant']->id,
                'quantity' => 1,
                'proposed_price' => 11,
                'reason' => 'Discount attempt',
            ])
            ->assertForbidden();

        // Owner override succeeds and respects minimum selling price
        ShopVariantPrice::forceCreate([
            'business_id' => $f['business']->id,
            'shop_id' => $f['shopA']->id,
            'variant_id' => $f['variant']->id,
            'pricing_channel' => 'retail',
            'pricing_mode' => 'inherit',
            'minimum_selling_price' => '10.0000',
            'status' => 'active',
            'created_by' => $f['owner']->id,
        ]);

        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shopA']->id])
            ->postJson('/grocery/pos/pricing/override', [
                'variant_id' => $f['variant']->id,
                'quantity' => 1,
                'proposed_price' => 9,
                'reason' => 'Below min test',
            ])
            ->assertStatus(422);

        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shopA']->id])
            ->postJson('/grocery/pos/pricing/override', [
                'variant_id' => $f['variant']->id,
                'quantity' => 1,
                'proposed_price' => 11.5,
                'reason' => 'Damaged carton discount',
            ])
            ->assertOk()
            ->assertJsonPath('approved', true)
            ->assertJsonPath('overridden_unit_price', '11.5');

        // Scenario K: Customer switch preview reprice (Walk-in 12@13=156 -> Wholesale 12@12=144)
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shopA']->id])
            ->postJson('/grocery/pos/pricing/preview-reprice', [
                'customer_id' => $f['wsCustomer']->id,
                'pricing_mode' => 'automatic',
                'items' => [[
                    'draft_line_id' => 'line-1',
                    'variant_id' => $f['variant']->id,
                    'quantity' => 12,
                    'unit_price' => '13',
                    'pricing_tier' => 'retail',
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_changes', true)
            ->assertJsonPath('previous_subtotal', '156.00')
            ->assertJsonPath('proposed_subtotal', '144.00')
            ->assertJsonPath('subtotal_difference', '-12.00');

        // Scenario I: Quantity reduction 12 -> 11 flags price_changed back to Retail 13
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shopA']->id])
            ->postJson('/grocery/pos/draft/revalidate', [
                'customer_id' => $f['wsCustomer']->id,
                'pricing_mode' => 'automatic',
                'items' => [[
                    'draft_line_id' => 'line-1',
                    'variant_id' => $f['variant']->id,
                    'quantity' => 11,
                    'unit_price' => '12',
                    'pricing_tier' => 'wholesale',
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'price_changed')
            ->assertJsonPath('items.0.resolved_price', '13');

        // Scenario L: Missing wholesale price
        VariantPrice::query()->where('pricing_channel', 'wholesale')->delete();
        $this->actingAs($f['owner'])
            ->withSession(['active_business_id' => $f['business']->id, 'active_shop_id' => $f['shopA']->id])
            ->postJson('/grocery/pos/draft/revalidate', [
                'customer_id' => $f['wsCustomer']->id,
                'pricing_mode' => 'wholesale',
                'items' => [[
                    'draft_line_id' => 'line-1',
                    'variant_id' => $f['variant']->id,
                    'quantity' => 12,
                    'unit_price' => '12',
                ]],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'missing_price');

        // Scenario S: Zero stock deduction or ledger entries
        $this->assertSame(0, bccomp((string) StockBalance::where('variant_id', $f['variant']->id)->value('quantity_on_hand'), '500', 6));
    }

    public function test_cross_business_pricing_isolation_is_enforced(): void
    {
        $f = $this->createPricingFixture();
        $otherOwner = User::factory()->create();
        $otherBusiness = Business::create([
            'owner_id' => $otherOwner->id,
            'created_by' => $otherOwner->id,
            'name' => 'Other Mart',
            'slug' => 'other-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);

        $this->expectException(InvalidArgumentException::class);
        app(CustomerGroupPricingService::class)->resolvePrice(
            $otherBusiness->id,
            $f['variant']->id,
        );
    }
}
