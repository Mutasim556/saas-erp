<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\Barcode;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\CustomerService;
use Tests\TestCase;

class PosWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_pos_workspace_renders_catalog_with_stock_protection_barcodes_and_tenant_isolation(): void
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
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $unit = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Kilogram', 'code' => 'KG', 'short_name' => 'kg']);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Rice',
            'code' => 'R1',
            'slug' => 'rice',
            'icon' => 'Wheat',
            'color' => 'amber',
            'status' => 'active',
        ]);

        // 1. Eligible stocked & priced variant
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'name' => 'Miniket Rice',
            'slug' => 'miniket-rice',
            'code' => 'P1',
            'product_type' => 'loose',
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'code' => 'V1',
            'name' => 'Standard',
            'sku' => 'SKU-POS-1',
            'status' => 'active',
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '75.000000',
            'minimum_quantity' => '1.000000',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $warehouse->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => '25.000000',
        ]);
        $variantUnit = VariantUnit::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'unit_id' => $unit->id,
            'numerator' => '1.000000',
            'denominator' => '1.000000',
            'is_sales_unit' => true,
            'is_default_sales_unit' => true,
            'status' => 'active',
        ]);
        Barcode::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'variant_unit_id' => $variantUnit->id,
            'barcode' => '8901234567890',
            'symbology' => 'ean13',
            'source' => 'manual',
            'is_primary' => true,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        // 2. Blocked/restricted batch variant (G033 protection)
        $blockedVariant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'code' => 'V2',
            'combination_key' => 'blocked-lot',
            'name' => 'Blocked Lot',
            'sku' => 'SKU-POS-BLOCKED',
            'status' => 'active',
        ]);
        VariantPrice::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $blockedVariant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '80.000000',
            'minimum_quantity' => '1.000000',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $blockedVariant->id,
            'warehouse_id' => $warehouse->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => '10.000000',
        ]);
        $blockedBatch = Batch::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $blockedVariant->id,
            'batch_code' => 'BAT-BLK-1',
            'status' => BatchStatus::Blocked->value,
            'created_by' => $user->id,
        ]);
        BatchStockBalance::forceCreate([
            'business_id' => $business->id,
            'batch_id' => $blockedBatch->id,
            'variant_id' => $blockedVariant->id,
            'warehouse_id' => $warehouse->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => '10.000000',
        ]);

        // 3. Tenant-isolated second business product (must never leak)
        $otherUser = User::factory()->create(['email_verified_at' => now()]);
        $otherBusiness = Business::create([
            'owner_id' => $otherUser->id,
            'created_by' => $otherUser->id,
            'name' => 'Foreign Mart',
            'slug' => 'foreign-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherUnit = Unit::forceCreate(['business_id' => $otherBusiness->id, 'name' => 'Piece', 'code' => 'PC', 'short_name' => 'pc']);
        $otherCat = Category::forceCreate(['business_id' => $otherBusiness->id, 'created_by' => $otherUser->id, 'name' => 'Other', 'code' => 'O1', 'slug' => 'other', 'status' => 'active']);
        $otherProd = Product::forceCreate(['business_id' => $otherBusiness->id, 'created_by' => $otherUser->id, 'category_id' => $otherCat->id, 'base_unit_id' => $otherUnit->id, 'name' => 'Secret Foreign Item', 'slug' => 'secret-foreign', 'code' => 'PF1', 'product_type' => 'packaged', 'status' => 'active']);
        ProductVariant::forceCreate(['business_id' => $otherBusiness->id, 'product_id' => $otherProd->id, 'base_unit_id' => $otherUnit->id, 'code' => 'VF1', 'name' => 'Secret', 'sku' => 'SKU-FOREIGN-1', 'status' => 'active']);

        app(CustomerService::class)->ensureWalkInCustomer($business->id, $user->id);

        $this->actingAs($user)
            ->get('/grocery/pos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grocery::Pos/Index', false)
                ->where('business.name', 'POS Mart')
                ->where('warehouse.id', $warehouse->id)
                ->where('categories.0.icon', 'Wheat')
                ->where('categories.0.color', 'amber')
                ->where('catalog.total', 2)
            );

        // Barcode lookup returns SKU-POS-1 with 25.000000 eligible stock
        $this->actingAs($user)
            ->getJson('/grocery/pos/catalog?search=8901234567890')
            ->assertOk()
            ->assertJsonPath('data.0.sku', 'SKU-POS-1')
            ->assertJsonPath('data.0.eligible_quantity', '25.000000')
            ->assertJsonPath('data.0.availability_status', 'available')
            ->assertJsonPath('data.0.can_sell', true);

        // Blocked batch variant is fully restricted and cannot sell
        $this->actingAs($user)
            ->getJson('/grocery/pos/catalog?search=SKU-POS-BLOCKED')
            ->assertOk()
            ->assertJsonPath('data.0.sku', 'SKU-POS-BLOCKED')
            ->assertJsonPath('data.0.eligible_quantity', '0.000000')
            ->assertJsonPath('data.0.availability_status', 'fully_restricted')
            ->assertJsonPath('data.0.can_sell', false);

        // G054: Exact barcode scan with leading-zero preservation
        Barcode::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'variant_unit_id' => $variantUnit->id,
            'barcode' => '00123456',
            'symbology' => 'code128',
            'source' => 'manual',
            'is_primary' => false,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $this->actingAs($user)
            ->getJson('/grocery/pos/scan?barcode=00123456')
            ->assertOk()
            ->assertJsonPath('status', 'resolved')
            ->assertJsonPath('item.sku', 'SKU-POS-1')
            ->assertJsonPath('item.variant_unit_id', $variantUnit->id);

        // G054: Unknown barcode warning
        $this->actingAs($user)
            ->getJson('/grocery/pos/scan?barcode=999999999')
            ->assertOk()
            ->assertJsonPath('status', 'not_found');

        // G054: Quick register customer + BD phone normalization search (01 / 8801 / +8801)
        $createdRes = $this->actingAs($user)
            ->postJson('/grocery/pos/customers', [
                'name' => 'Rahim Store',
                'primary_phone' => '01711223344',
                'pricing_preference' => 'wholesale',
            ])
            ->assertCreated()
            ->assertJsonPath('customer.name', 'Rahim Store');

        $createdCustomerId = $createdRes->json('customer.id');

        $this->actingAs($user)
            ->getJson('/grocery/pos/customers?search='.urlencode('+8801711223344'))
            ->assertOk()
            ->assertJsonPath('customers.0.id', $createdCustomerId);

        $this->actingAs($user)
            ->getJson("/grocery/pos/customers/{$createdCustomerId}/summary")
            ->assertOk()
            ->assertJsonPath('customer_id', $createdCustomerId)
            ->assertJsonPath('pricing_preference', 'wholesale');
    }
}
