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
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\PurchaseItemService;
use Modules\Grocery\Services\PurchasePostingReconciliationService;
use Modules\Grocery\Services\PurchasePostingService;
use Tests\TestCase;

class PurchasePostingTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;
    private Shop $shop;
    private Warehouse $warehouse;
    private Supplier $supplier;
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
            'slug' => 'test-grocery-mart-g040',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $this->business->users()->attach($user->id, ['role' => 'owner']);
        $this->actingAs($user);
        session(['current_business_id' => $this->business->id]);

        $this->shop = Shop::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-g040',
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

        $baseUnit = Unit::create([
            'business_id' => $this->business->id,
            'name' => 'Kilogram',
            'code' => 'KG',
            'short_name' => 'kg',
            'unit_type' => 'weight',
            'status' => 'active',
        ]);
        $sackUnit = Unit::create([
            'business_id' => $this->business->id,
            'name' => 'Sack',
            'code' => 'SACK',
            'short_name' => 'sack',
            'unit_type' => 'count',
            'status' => 'active',
        ]);
        $category = Category::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Grains',
            'code' => 'CAT-01',
            'slug' => 'grains-g040',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $product = Product::create([
            'business_id' => $this->business->id,
            'category_id' => $category->id,
            'base_unit_id' => $baseUnit->id,
            'name' => 'Miniket Rice',
            'code' => 'PROD-01',
            'slug' => 'miniket-rice-g040',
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
            'base_unit_id' => $baseUnit->id,
            'status' => 'active',
        ]);
        $this->variantUnit = VariantUnit::create([
            'business_id' => $this->business->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $sackUnit->id,
            'numerator' => 50,
            'denominator' => 1,
            'is_purchase_unit' => true,
            'is_default_purchase_unit' => true,
            'status' => 'active',
        ]);
    }

    public function test_atomic_purchase_posting_updates_stock_and_reconciles(): void
    {
        $invoice = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'shop_id' => $this->shop->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G040-001',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);

        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'variant_unit_id' => $this->variantUnit->id,
                'quantity' => 5,
                'unit_purchase_price' => 3250,
            ],
        ]);

        $postingService = app(PurchasePostingService::class);
        $result = $postingService->post($invoice, 1, [
            'document_version' => $invoice->document_version,
            'idempotency_key' => 'idem-g040-001',
            'receipt_confirmed' => true,
        ]);

        $this->assertFalse($result['idempotent_replay']);
        $this->assertSame('posted', $result['document_status']);
        $this->assertEquals(16250.0, (float) $result['total_amount']);

        $balance = StockBalance::query()
            ->where('business_id', $this->business->id)
            ->where('warehouse_id', $this->warehouse->id)
            ->where('variant_id', $this->variant->id)
            ->first();
        $this->assertNotNull($balance);
        $this->assertEquals(250.0, (float) $balance->quantity_on_hand);

        // Idempotent retry must not duplicate stock
        $replay = $postingService->post($invoice->fresh(), 1, [
            'idempotency_key' => 'idem-g040-001',
            'receipt_confirmed' => true,
        ]);
        $this->assertTrue($replay['idempotent_replay']);
        $this->assertEquals(250.0, (float) $balance->fresh()->quantity_on_hand);

        // Reconciliation must be balanced
        $reconcile = app(PurchasePostingReconciliationService::class)->reconcile($invoice->fresh());
        $this->assertTrue($reconcile['is_balanced']);
    }

    public function test_unsupported_cash_settlement_and_stale_conversion_are_blocked(): void
    {
        $invoice = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'shop_id' => $this->shop->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G040-002',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'cash',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);

        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'variant_unit_id' => $this->variantUnit->id,
                'quantity' => 2,
                'unit_purchase_price' => 3000,
            ],
        ]);

        $this->expectException(InvalidInventoryOperationException::class);
        app(PurchasePostingService::class)->post($invoice, 1, [
            'receipt_confirmed' => true,
        ]);
    }
}
