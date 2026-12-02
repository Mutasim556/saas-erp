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
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;
use Tests\TestCase;

class PosCartTest extends TestCase
{
    use RefreshDatabase;

    private function createPosFixture(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Cart Test Mart',
            'slug' => 'cart-test-mart',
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

        $kg = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'code' => 'KG',
            'short_name' => 'kg',
            'unit_type' => 'weight',
            'allow_decimal' => true,
            'decimal_precision' => 3,
        ]);

        $pkt = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Packet',
            'code' => 'PKT',
            'short_name' => 'pkt',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
        ]);

        $box = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Box',
            'code' => 'BOX',
            'short_name' => 'box',
            'unit_type' => 'package',
            'allow_decimal' => false,
            'decimal_precision' => 0,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Staples',
            'code' => 'STP',
            'slug' => 'staples',
            'status' => 'active',
        ]);

        // Loose rice (75/kg, stock 50 kg)
        $riceProd = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $kg->id,
            'name' => 'Miniket Rice',
            'slug' => 'miniket-rice',
            'code' => 'RICE-1',
            'product_type' => 'loose',
            'status' => 'active',
        ]);
        $riceVar = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $riceProd->id,
            'base_unit_id' => $kg->id,
            'code' => 'V-RICE',
            'name' => 'Miniket Rice',
            'sku' => 'SKU-RICE',
            'status' => 'active',
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $riceVar->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '75.000000',
            'minimum_quantity' => '1.000000',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $riceVar->id,
            'pricing_channel' => 'wholesale',
            'approved_selling_price' => '70.000000',
            'minimum_quantity' => '1.000000',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $riceVar->id,
            'warehouse_id' => $warehouse->id,
            'base_unit_id' => $kg->id,
            'quantity_on_hand' => '50.000000',
        ]);

        // Packaged biscuits (120 packets stock; box = 12 packets)
        $biscuitProd = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $pkt->id,
            'name' => 'Milk Biscuit',
            'slug' => 'milk-biscuit',
            'code' => 'BSC-1',
            'product_type' => 'packaged',
            'status' => 'active',
        ]);
        $biscuitVar = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $biscuitProd->id,
            'base_unit_id' => $pkt->id,
            'code' => 'V-BSC',
            'name' => 'Milk Biscuit',
            'sku' => 'SKU-BSC',
            'status' => 'active',
        ]);
        $boxUnit = VariantUnit::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $biscuitVar->id,
            'unit_id' => $box->id,
            'numerator' => '12.000000',
            'denominator' => '1.000000',
            'is_sales_unit' => true,
            'status' => 'active',
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $biscuitVar->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '20.000000',
            'minimum_quantity' => '1.000000',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $biscuitVar->id,
            'variant_unit_id' => $boxUnit->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '230.000000',
            'minimum_quantity' => '1.000000',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $biscuitVar->id,
            'warehouse_id' => $warehouse->id,
            'base_unit_id' => $pkt->id,
            'quantity_on_hand' => '120.000000',
        ]);

        // Unpriced variant (stock exists, no price)
        $noPriceProd = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $pkt->id,
            'name' => 'Unpriced Salt',
            'slug' => 'unpriced-salt',
            'code' => 'SLT-1',
            'product_type' => 'packaged',
            'status' => 'active',
        ]);
        $noPriceVar = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $noPriceProd->id,
            'base_unit_id' => $pkt->id,
            'code' => 'V-SLT',
            'name' => 'Unpriced Salt',
            'sku' => 'SKU-SLT',
            'status' => 'active',
        ]);
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $noPriceVar->id,
            'warehouse_id' => $warehouse->id,
            'base_unit_id' => $pkt->id,
            'quantity_on_hand' => '30.000000',
        ]);

        $wholesaleCustomer = Customer::forceCreate([
            'business_id' => $business->id,
            'customer_code' => 'CUS-000010',
            'name' => 'Wholesale Buyer',
            'pricing_preference' => 'wholesale',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        return [$user, $business, $shop, $warehouse, $riceVar, $biscuitVar, $boxUnit, $noPriceVar, $wholesaleCustomer];
    }

    public function test_loose_decimal_packaged_whole_unit_cumulative_demand_and_missing_price_validation(): void
    {
        [$user, $business, $shop, $warehouse, $riceVar, $biscuitVar, $boxUnit, $noPriceVar] = $this->createPosFixture();

        // Scenario C: Loose 2.5 kg rice @ 75 = 187.50
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'l1', 'variant_id' => $riceVar->id, 'quantity' => 2.5],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', false)
            ->assertJsonPath('gross_subtotal', '187.50')
            ->assertJsonPath('items.0.validation_status', 'valid');

        // Scenario D: Packaged fractional 1.5 packets rejected
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'l2', 'variant_id' => $biscuitVar->id, 'quantity' => 1.5],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'invalid_quantity');

        // Scenario E & F: 5 packets + 2 boxes (24 packets) = 29 cumulative base demand <= 120 (VALID)
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'p1', 'variant_id' => $biscuitVar->id, 'quantity' => 5],
                    ['draft_line_id' => 'b1', 'variant_id' => $biscuitVar->id, 'variant_unit_id' => $boxUnit->id, 'quantity' => 2],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', false)
            ->assertJsonPath('items.0.cumulative_base_demand', '29.000000')
            ->assertJsonPath('gross_subtotal', '560.00');

        // Exceeds cumulative stock when adding 10 boxes (120 + 5 = 125 > 120)
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'p1', 'variant_id' => $biscuitVar->id, 'quantity' => 5],
                    ['draft_line_id' => 'b1', 'variant_id' => $biscuitVar->id, 'variant_unit_id' => $boxUnit->id, 'quantity' => 10],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'insufficient_stock');

        // Scenario G: Missing price rejected
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'items' => [
                    ['draft_line_id' => 'np1', 'variant_id' => $noPriceVar->id, 'quantity' => 1],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('has_errors', true)
            ->assertJsonPath('items.0.validation_status', 'missing_price');
    }

    public function test_draft_persistence_recovery_multi_tab_conflict_customer_price_drift_and_no_posting(): void
    {
        [$user, $business, $shop, $warehouse, $riceVar, $biscuitVar, $boxUnit, $noPriceVar, $wholesaleCustomer] = $this->createPosFixture();

        // Save draft (version 1)
        $this->actingAs($user)
            ->putJson('/grocery/pos/draft', [
                'workspace_key' => 'tab-1',
                'notes' => 'Deliver before 5 PM',
                'items' => [
                    ['draft_line_id' => 'l1', 'variant_id' => $riceVar->id, 'quantity' => 2, 'unit_price' => '75.000000', 'notes' => 'Fine grain'],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('conflict', false)
            ->assertJsonPath('version', 1)
            ->assertJsonPath('gross_subtotal', '150.00');

        // Multi-tab conflict when saving with stale expected_version = 0 or outdated after v2
        $this->actingAs($user)
            ->putJson('/grocery/pos/draft', [
                'workspace_key' => 'tab-1',
                'expected_version' => 1,
                'items' => [
                    ['draft_line_id' => 'l1', 'variant_id' => $riceVar->id, 'quantity' => 3, 'unit_price' => '75.000000', 'notes' => 'Fine grain'],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('version', 2);

        $this->actingAs($user)
            ->putJson('/grocery/pos/draft', [
                'workspace_key' => 'tab-1',
                'expected_version' => 1,
                'items' => [
                    ['draft_line_id' => 'l1', 'variant_id' => $riceVar->id, 'quantity' => 1, 'unit_price' => '75.000000'],
                ],
            ])
            ->assertStatus(409)
            ->assertJsonPath('conflict', true);

        // Recover draft after refresh
        $this->actingAs($user)
            ->getJson('/grocery/pos/draft?workspace_key=tab-1')
            ->assertOk()
            ->assertJsonPath('draft.version', 2)
            ->assertJsonPath('draft.notes', 'Deliver before 5 PM')
            ->assertJsonPath('draft.items.0.notes', 'Fine grain');

        // Scenario H & I: Customer switch detects price change (75 -> 70) without silent overwrite
        $this->actingAs($user)
            ->postJson('/grocery/pos/draft/revalidate', [
                'customer_id' => $wholesaleCustomer->id,
                'items' => [
                    ['draft_line_id' => 'l1', 'variant_id' => $riceVar->id, 'quantity' => 3, 'unit_price' => '75.000000', 'notes' => 'Fine grain'],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('items.0.validation_status', 'price_changed');

        // Scenario N: Cross-business tenant isolation on customerModalData
        $otherUser = User::factory()->create(['email_verified_at' => now()]);
        $otherBiz = Business::create([
            'owner_id' => $otherUser->id,
            'created_by' => $otherUser->id,
            'name' => 'Other Biz',
            'slug' => 'other-biz',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBiz->users()->attach($otherUser->id, ['role' => 'owner', 'status' => 'active']);
        $this->actingAs($otherUser)
            ->withSession(['current_business_id' => $otherBiz->id])
            ->getJson("/grocery/pos/customers/{$wholesaleCustomer->id}/financial-modal-data")
            ->assertNotFound();

        // Scenario L: Clear draft
        $this->actingAs($user)
            ->deleteJson('/grocery/pos/draft?workspace_key=tab-1')
            ->assertOk()
            ->assertJsonPath('cleared', true);

        // Scenario O: Zero stock movements or customer ledger entries created
        $this->assertSame(0, StockMovement::count());
        $this->assertSame(0, CustomerAccountEntry::count());
    }
}
