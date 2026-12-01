<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierProduct;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\PurchaseConversionService;
use Modules\Grocery\Services\PurchaseItemService;
use Tests\TestCase;

class PurchaseConversionTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;
    private Shop $shop;
    private Warehouse $warehouse;
    private Supplier $supplier;
    private Unit $baseUnit;
    private Unit $boxUnit;
    private ProductVariant $variant;
    private VariantUnit $variantUnit;

    protected function setUp(): void
    {
        parent::setUp();
        Gate::before(fn () => true);

        $user = User::factory()->create(['email_verified_at' => now()]);
        $this->business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart-g039',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $this->business->users()->attach($user->id, ['role' => 'owner']);
        $this->actingAs($user);
        session(['current_business_id' => $this->business->id]);
        $this->shop = Shop::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop',
            'code' => 'SHOP-01',
            'created_by' => $user->id,
        ]);
        $this->warehouse = Warehouse::forceCreate([
            'business_id' => $this->business->id,
            'shop_id' => $this->shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-01',
            'created_by' => $user->id,
        ]);
        $this->supplier = Supplier::create([
            'business_id' => $this->business->id,
            'name' => 'Dhaka Agro Suppliers',
            'supplier_code' => 'SUP-001',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $this->baseUnit = Unit::create([
            'business_id' => $this->business->id,
            'name' => 'Piece',
            'code' => 'PCS',
            'short_name' => 'pcs',
            'unit_type' => 'count',
            'status' => 'active',
        ]);

        $this->boxUnit = Unit::create([
            'business_id' => $this->business->id,
            'name' => 'Box',
            'code' => 'BOX',
            'short_name' => 'box',
            'unit_type' => 'count',
            'status' => 'active',
        ]);

        $category = Category::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Grains',
            'code' => 'CAT-01',
            'slug' => 'grains',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $product = Product::create([
            'business_id' => $this->business->id,
            'category_id' => $category->id,
            'base_unit_id' => $this->baseUnit->id,
            'name' => 'Miniket Rice',
            'code' => 'PROD-01',
            'slug' => 'miniket-rice',
            'product_type' => 'packaged',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $this->variant = ProductVariant::create([
            'business_id' => $this->business->id,
            'product_id' => $product->id,
            'code' => 'VAR-01',
            'sku' => 'RICE-001',
            'name' => 'Default',
            'base_unit_id' => $this->baseUnit->id,
            'status' => 'active',
        ]);

        $this->variantUnit = VariantUnit::create([
            'business_id' => $this->business->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $this->boxUnit->id,
            'numerator' => 12,
            'denominator' => 1,
            'is_purchase_unit' => true,
            'is_default_purchase_unit' => true,
            'status' => 'active',
        ]);
    }

    public function test_exact_rational_conversion_and_normalized_base_unit_cost(): void
    {
        $invoice = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'shop_id' => $this->shop->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G039-001',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);

        $itemService = app(PurchaseItemService::class);
        $itemService->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'variant_unit_id' => $this->variantUnit->id,
                'quantity' => 2,
                'unit_purchase_price' => 1200,
            ],
        ]);

        $item = $invoice->items()->first();
        $this->assertNotNull($item);
        $this->assertEquals(24.0, (float) $item->base_quantity);
        $this->assertEquals(2400.0, (float) $item->gross_line_amount);
        $this->assertEquals(100.0, (float) $item->normalized_base_unit_cost);
        $this->assertSame('variant_unit', $item->conversion_source);
        $this->assertSame('current', $item->conversion_status);
    }

    public function test_supplier_specific_default_purchase_unit_is_resolved(): void
    {
        $this->variantUnit->update(['is_default_purchase_unit' => false]);

        SupplierProduct::forceCreate([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'variant_id' => $this->variant->id,
            'preferred_purchase_unit_id' => $this->variantUnit->id,
        ]);

        $service = app(PurchaseConversionService::class);
        $result = $service->calculateLineConversion(
            $this->business->id,
            $this->variant,
            ['quantity' => 3, 'unit_purchase_price' => 600],
            $this->supplier->id
        );

        $this->assertSame($this->variantUnit->id, $result['variant_unit_id']);
        $this->assertSame('supplier_product', $result['conversion_source']);
        $this->assertSame('36.000000', $result['base_quantity']);
        $this->assertSame('50.000000', $result['normalized_base_unit_cost']);
    }

    public function test_measured_weight_net_calculation_and_validation(): void
    {
        $service = app(PurchaseConversionService::class);
        $result = $service->calculateLineConversion(
            $this->business->id,
            $this->variant,
            [
                'quantity' => 1,
                'measured_weight_gross' => 52.5,
                'measured_weight_tare' => 2.5,
                'unit_purchase_price' => 100,
            ]
        );

        $this->assertSame('measured_weight', $result['conversion_source']);
        $this->assertSame('50.000000', $result['measured_weight_net']);
        $this->assertSame('50.000000', $result['quantity']);
        $this->assertSame('600.000000', $result['base_quantity']);

        $this->expectException(InvalidInventoryOperationException::class);
        $service->calculateLineConversion(
            $this->business->id,
            $this->variant,
            [
                'quantity' => 1,
                'measured_weight_gross' => 5,
                'measured_weight_tare' => 5,
            ]
        );
    }

    public function test_stale_conversion_detection_and_draft_only_refresh(): void
    {
        $invoice = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'shop_id' => $this->shop->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G039-002',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);

        $itemService = app(PurchaseItemService::class);
        $itemService->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'variant_unit_id' => $this->variantUnit->id,
                'quantity' => 2,
                'unit_purchase_price' => 1200,
            ],
        ]);

        $this->variantUnit->update(['numerator' => 24]);

        $conversionService = app(PurchaseConversionService::class);
        $summary = $conversionService->getFinalizedConversionSummary($invoice);
        $this->assertTrue($summary['has_stale_conversions']);
        $this->assertCount(1, $summary['stale_item_ids']);

        $item = $invoice->items()->first();
        $refreshed = $conversionService->refreshItemConversion($item, 1);
        $this->assertEquals(48.0, (float) $refreshed->base_quantity);
        $this->assertEquals(50.0, (float) $refreshed->normalized_base_unit_cost);

        $summaryAfter = $conversionService->getFinalizedConversionSummary($invoice->fresh());
        $this->assertFalse($summaryAfter['has_stale_conversions']);

        $invoice->update(['document_status' => 'cancelled']);
        $this->expectException(InvalidInventoryOperationException::class);
        $conversionService->refreshItemConversion($refreshed->fresh(), 1);
    }
}
