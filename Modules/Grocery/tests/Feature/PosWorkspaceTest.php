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
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\CustomerService;
use Tests\TestCase;

class PosWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_pos_workspace_renders_catalog_with_shop_warehouse_and_customer_context(): void
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'POS Mart',
            'slug' => 'pos-mart',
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
            'name' => 'Main Store',
            'code' => 'WH-01',
            'type' => \Modules\Business\Enums\WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $unit = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Kilogram', 'code' => 'KG', 'short_name' => 'kg']);
        $category = Category::forceCreate(['business_id' => $business->id, 'created_by' => $user->id, 'name' => 'Rice', 'code' => 'R1', 'slug' => 'rice', 'status' => 'active']);
        $product = Product::forceCreate(['business_id' => $business->id, 'created_by' => $user->id, 'category_id' => $category->id, 'base_unit_id' => $unit->id, 'name' => 'Miniket Rice', 'slug' => 'miniket-rice', 'code' => 'P1', 'product_type' => 'loose', 'status' => 'active']);
        $variant = ProductVariant::forceCreate(['business_id' => $business->id, 'product_id' => $product->id, 'base_unit_id' => $unit->id, 'code' => 'V1', 'name' => 'Standard', 'sku' => 'SKU-POS-1', 'status' => 'active']);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $variant->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '75.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $user->id]);

        app(CustomerService::class)->ensureWalkInCustomer($business->id, $user->id);

        $this->actingAs($user)
            ->get('/grocery/pos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grocery::Pos/Index', false)
                ->where('business.name', 'POS Mart')
                ->where('warehouse.id', $warehouse->id)
                ->where('catalog.data.0.sku', 'SKU-POS-1')
            );

        $this->actingAs($user)
            ->getJson('/grocery/pos/catalog?search=Miniket')
            ->assertOk()
            ->assertJsonPath('data.0.sku', 'SKU-POS-1');
    }
}
