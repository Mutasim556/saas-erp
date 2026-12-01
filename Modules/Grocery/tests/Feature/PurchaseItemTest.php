<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;
use Tests\TestCase;

class PurchaseItemTest extends TestCase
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

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop',
            'code' => 'SHP-01',
        ]);
        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'created_by' => $user->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-01',
        ]);
        $supplier = Supplier::create([
            'business_id' => $business->id,
            'supplier_code' => 'SUP-000001',
            'name' => 'Bengal Rice Traders',
            'payment_terms_type' => 'credit',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $kg = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Kilogram', 'code' => 'KG', 'short_name' => 'kg']);
        $sack = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Sack', 'code' => 'SCK', 'short_name' => 'sack']);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Staples',
            'code' => 'CAT-01',
            'slug' => 'staples',
            'status' => 'active',
        ]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $kg->id,
            'name' => 'Miniket Rice',
            'slug' => 'miniket-rice',
            'code' => 'PRD-001',
            'product_type' => 'loose',
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $kg->id,
            'name' => 'Loose',
            'code' => 'VAR-001',
            'sku' => 'SKU-RICE-1',
            'status' => 'active',
        ]);
        $variantUnit = VariantUnit::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'unit_id' => $sack->id,
            'numerator' => '50.000000',
            'denominator' => '1.000000',
            'is_purchase_unit' => true,
            'status' => 'active',
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'supplier', 'kg', 'sack', 'product', 'variant', 'variantUnit');
    }

    public function test_purchase_items_convert_units_calculate_subtotal_and_save_batch_allocations(): void
    {
        $ctx = $this->createBusinessContext();

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        // 5 sacks * 50 kg = 250 kg @ 3250 BDT/sack = 16250 BDT
        $this->post('/grocery/purchases', [
            'supplier_id' => $ctx['supplier']->id,
            'receiving_warehouse_id' => $ctx['warehouse']->id,
            'invoice_date' => '2026-12-01',
            'payment_arrangement' => 'credit',
            'items' => [
                [
                    'variant_id' => $ctx['variant']->id,
                    'variant_unit_id' => $ctx['variantUnit']->id,
                    'quantity' => '5',
                    'unit_purchase_price' => '3250',
                    'batch_allocations' => [
                        [
                            'manufacturer_batch_number' => 'LOT-RICE-01',
                            'allocated_base_quantity' => '250',
                        ],
                    ],
                ],
            ],
        ])->assertRedirect();

        $invoice = PurchaseInvoice::with('items.batchAllocations')->firstOrFail();
        $this->assertCount(1, $invoice->items);
        $this->assertEquals(0, bccomp($invoice->items[0]->base_quantity, '250', 6));
        $this->assertEquals(0, bccomp($invoice->items[0]->gross_line_amount, '16250', 6));
        $this->assertEquals(0, bccomp($invoice->subtotal, '16250', 6));
        $this->assertCount(1, $invoice->items[0]->batchAllocations);

        $this->get("/grocery/purchases/{$invoice->id}")->assertOk();
    }
}
