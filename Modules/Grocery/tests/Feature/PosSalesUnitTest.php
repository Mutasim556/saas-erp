<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Barcode;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;
use Tests\TestCase;

class PosSalesUnitTest extends TestCase
{
    use RefreshDatabase;

    private function createUnitFixture(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Unit POS Mart',
            'slug' => 'unit-pos-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Main Shop',
            'code' => 'SHP-01',
            'slug' => 'main-shop',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Sales Floor',
            'code' => 'WH-01',
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $kg = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Kilogram', 'code' => 'KG', 'short_name' => 'kg', 'unit_type' => 'weight', 'allow_decimal' => true, 'decimal_precision' => 3]);
        $gram = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Gram', 'code' => 'G', 'short_name' => 'g', 'unit_type' => 'weight', 'allow_decimal' => false, 'decimal_precision' => 0]);
        $pcs = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Piece', 'code' => 'PC', 'short_name' => 'pc', 'unit_type' => 'count', 'allow_decimal' => false, 'decimal_precision' => 0]);
        $doz = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Dozen', 'code' => 'DOZ', 'short_name' => 'doz', 'unit_type' => 'count', 'allow_decimal' => true, 'decimal_precision' => 2]);
        $tray = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Tray', 'code' => 'TRAY', 'short_name' => 'tray', 'unit_type' => 'package', 'allow_decimal' => false, 'decimal_precision' => 0]);
        $pkt = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Packet', 'code' => 'PKT', 'short_name' => 'pkt', 'unit_type' => 'package', 'allow_decimal' => false, 'decimal_precision' => 0]);
        $box = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Box', 'code' => 'BOX', 'short_name' => 'box', 'unit_type' => 'package', 'allow_decimal' => false, 'decimal_precision' => 0]);
        $ctn = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Carton', 'code' => 'CTN', 'short_name' => 'ctn', 'unit_type' => 'package', 'allow_decimal' => false, 'decimal_precision' => 0]);

        $category = Category::forceCreate(['business_id' => $business->id, 'created_by' => $user->id, 'name' => 'General', 'code' => 'GEN', 'slug' => 'general', 'status' => 'active']);

        // Loose Rice (base kg, 75/kg, also sold in gram)
        $rice = Product::forceCreate(['business_id' => $business->id, 'created_by' => $user->id, 'category_id' => $category->id, 'base_unit_id' => $kg->id, 'name' => 'Miniket Rice', 'slug' => 'miniket-rice', 'code' => 'R1', 'product_type' => 'loose', 'status' => 'active']);
        $riceVar = ProductVariant::forceCreate(['business_id' => $business->id, 'product_id' => $rice->id, 'base_unit_id' => $kg->id, 'code' => 'VR1', 'name' => 'Miniket Rice', 'sku' => 'SKU-RICE', 'status' => 'active']);
        $riceGram = VariantUnit::forceCreate(['business_id' => $business->id, 'variant_id' => $riceVar->id, 'unit_id' => $gram->id, 'numerator' => '1.000000', 'denominator' => '1000.000000', 'is_sales_unit' => true, 'status' => 'active']);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $riceVar->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '75.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $riceVar->id, 'variant_unit_id' => $riceGram->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '0.075000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);
        StockBalance::forceCreate(['business_id' => $business->id, 'variant_id' => $riceVar->id, 'warehouse_id' => $warehouse->id, 'base_unit_id' => $kg->id, 'quantity_on_hand' => '50.000000']);

        // Eggs (base pc, loose count, dozen = 12 pcs, tray = 30 pcs)
        $eggs = Product::forceCreate(['business_id' => $business->id, 'created_by' => $user->id, 'category_id' => $category->id, 'base_unit_id' => $pcs->id, 'name' => 'Farm Eggs', 'slug' => 'farm-eggs', 'code' => 'E1', 'product_type' => 'loose', 'status' => 'active']);
        $eggVar = ProductVariant::forceCreate(['business_id' => $business->id, 'product_id' => $eggs->id, 'base_unit_id' => $pcs->id, 'code' => 'VE1', 'name' => 'Farm Eggs', 'sku' => 'SKU-EGG', 'status' => 'active']);
        $eggDoz = VariantUnit::forceCreate(['business_id' => $business->id, 'variant_id' => $eggVar->id, 'unit_id' => $doz->id, 'numerator' => '12.000000', 'denominator' => '1.000000', 'is_sales_unit' => true, 'status' => 'active']);
        $eggTray = VariantUnit::forceCreate(['business_id' => $business->id, 'variant_id' => $eggVar->id, 'unit_id' => $tray->id, 'numerator' => '30.000000', 'denominator' => '1.000000', 'is_sales_unit' => true, 'status' => 'active']);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $eggVar->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '12.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $eggVar->id, 'variant_unit_id' => $eggDoz->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '140.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $eggVar->id, 'variant_unit_id' => $eggTray->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '345.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);
        StockBalance::forceCreate(['business_id' => $business->id, 'variant_id' => $eggVar->id, 'warehouse_id' => $warehouse->id, 'base_unit_id' => $pcs->id, 'quantity_on_hand' => '300.000000']);

        // Packaged Biscuit (packet 20, box of 12 = 228, purchase-only carton of 120)
        $biscuit = Product::forceCreate(['business_id' => $business->id, 'created_by' => $user->id, 'category_id' => $category->id, 'base_unit_id' => $pkt->id, 'name' => 'Milk Biscuit', 'slug' => 'milk-biscuit', 'code' => 'B1', 'product_type' => 'packaged', 'status' => 'active']);
        $biscuitVar = ProductVariant::forceCreate(['business_id' => $business->id, 'product_id' => $biscuit->id, 'base_unit_id' => $pkt->id, 'code' => 'VB1', 'name' => 'Milk Biscuit', 'sku' => 'SKU-BSC', 'status' => 'active']);
        $biscuitBox = VariantUnit::forceCreate(['business_id' => $business->id, 'variant_id' => $biscuitVar->id, 'unit_id' => $box->id, 'numerator' => '12.000000', 'denominator' => '1.000000', 'is_sales_unit' => true, 'status' => 'active']);
        $purchaseOnlyCtn = VariantUnit::forceCreate(['business_id' => $business->id, 'variant_id' => $biscuitVar->id, 'unit_id' => $ctn->id, 'numerator' => '120.000000', 'denominator' => '1.000000', 'is_purchase_unit' => true, 'is_sales_unit' => false, 'status' => 'active']);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $biscuitVar->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '20.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $biscuitVar->id, 'variant_unit_id' => $biscuitBox->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '228.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);
        StockBalance::forceCreate(['business_id' => $business->id, 'variant_id' => $biscuitVar->id, 'warehouse_id' => $warehouse->id, 'base_unit_id' => $pkt->id, 'quantity_on_hand' => '120.000000']);

        Barcode::forceCreate(['business_id' => $business->id, 'variant_id' => $biscuitVar->id, 'variant_unit_id' => $biscuitBox->id, 'barcode' => '890000000012', 'symbology' => 'ean13', 'source' => 'manual', 'status' => 'active', 'created_by' => $user->id]);
        Barcode::forceCreate(['business_id' => $business->id, 'variant_id' => $biscuitVar->id, 'variant_unit_id' => $purchaseOnlyCtn->id, 'barcode' => '890000000120', 'symbology' => 'ean13', 'source' => 'manual', 'status' => 'active', 'created_by' => $user->id]);

        return [$user, $business, $riceVar, $riceGram, $eggVar, $eggDoz, $eggTray, $biscuitVar, $biscuitBox, $purchaseOnlyCtn];
    }

    public function test_conversions_unit_specific_pricing_barcode_authorization_and_discrete_precision(): void
    {
        [$user, $business, $riceVar, $riceGram, $eggVar, $eggDoz, $eggTray, $biscuitVar, $biscuitBox, $purchaseOnlyCtn] = $this->createUnitFixture();

        // Scenarios A, C, D, H: 500g rice (0.5kg) + 2 doz eggs (24pcs) + 1 tray eggs (30pcs) + 1 box biscuit (228, NOT 240)
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'r1', 'variant_id' => $riceVar->id, 'variant_unit_id' => $riceGram->id, 'quantity' => 500],
                    ['draft_line_id' => 'e1', 'variant_id' => $eggVar->id, 'variant_unit_id' => $eggDoz->id, 'quantity' => 2],
                    ['draft_line_id' => 'e2', 'variant_id' => $eggVar->id, 'variant_unit_id' => $eggTray->id, 'quantity' => 1],
                    ['draft_line_id' => 'b1', 'variant_id' => $biscuitVar->id, 'variant_unit_id' => $biscuitBox->id, 'quantity' => 1],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', false)
            ->assertJsonPath('items.0.base_quantity', '0.500000')
            ->assertJsonPath('items.1.base_quantity', '24.000000')
            ->assertJsonPath('items.2.base_quantity', '30.000000')
            ->assertJsonPath('items.3.line_subtotal', '228.00');

        // Scenario O: 0.125 dozen = 1.5 eggs -> rejected for discrete base inventory!
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'e3', 'variant_id' => $eggVar->id, 'variant_unit_id' => $eggDoz->id, 'quantity' => 0.125],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'invalid_quantity');

        // Scenario I: Box barcode resolves box unit & 228; Purchase-only carton barcode rejected!
        $this->actingAs($user)
            ->getJson('/grocery/pos/scan?barcode=890000000012')
            ->assertOk()
            ->assertJsonPath('status', 'resolved')
            ->assertJsonPath('item.variant_unit_id', $biscuitBox->id);

        $this->actingAs($user)
            ->getJson('/grocery/pos/scan?barcode=890000000120')
            ->assertOk()
            ->assertJsonPath('status', 'invalid_sales_unit');

        // Scenario N: Stale conversion detection when numerator/denominator differs
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'b2', 'variant_id' => $biscuitVar->id, 'variant_unit_id' => $biscuitBox->id, 'quantity' => 1, 'numerator' => '10.000000', 'denominator' => '1.000000'],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'stale_draft');

        // Scenario P: Zero stock movements or customer entries
        $this->assertSame(0, StockMovement::count());
        $this->assertSame(0, CustomerAccountEntry::count());
    }

    public function test_sell_by_amount_downward_rounding_and_unit_change_equivalence(): void
    {
        [$user, $business, $riceVar, $riceGram, $eggVar, $eggDoz, $eggTray, $biscuitVar] = $this->createUnitFixture();

        // Scenario J: BDT 100 rice @ 75/kg -> 1.333 kg = BDT 99.98, rounding diff = 0.02
        $this->actingAs($user)
            ->postJson('/grocery/pos/units/calculate-by-amount', [
                'variant_id' => $riceVar->id,
                'requested_amount' => 100,
            ])
            ->assertOk()
            ->assertJsonPath('allowed', true)
            ->assertJsonPath('rounded_quantity', '1.333')
            ->assertJsonPath('actual_amount', '99.98')
            ->assertJsonPath('rounding_difference', '0.02');

        // Sell-by-amount blocked for packaged product
        $this->actingAs($user)
            ->postJson('/grocery/pos/units/calculate-by-amount', [
                'variant_id' => $biscuitVar->id,
                'requested_amount' => 100,
            ])
            ->assertOk()
            ->assertJsonPath('allowed', false);

        // Scenario K: Change 1 kg -> grams preserves 1000 g and base_quantity 1 kg
        $this->actingAs($user)
            ->postJson('/grocery/pos/units/convert-line', [
                'variant_id' => $riceVar->id,
                'from_variant_unit_id' => null,
                'to_variant_unit_id' => $riceGram->id,
                'quantity' => 1,
            ])
            ->assertOk()
            ->assertJsonPath('representable', true)
            ->assertJsonPath('equivalent_quantity', '1000')
            ->assertJsonPath('base_quantity', '1');
    }
}
