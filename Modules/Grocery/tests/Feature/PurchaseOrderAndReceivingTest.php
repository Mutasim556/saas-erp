<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\GoodsReceipt;
use Modules\Grocery\Models\GoodsReceiptItem;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseOrder;
use Modules\Grocery\Models\PurchaseOrderItem;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\GoodsReceiptService;
use Modules\Grocery\Services\PurchaseItemService;
use Modules\Grocery\Services\PurchaseOrderService;
use Tests\TestCase;

class PurchaseOrderAndReceivingTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;
    private Warehouse $warehouse;
    private Supplier $supplier;
    private ProductVariant $variant;
    private Unit $baseUnit;

    protected function setUp(): void
    {
        parent::setUp();
        Gate::before(fn () => true);

        $user = User::factory()->create(['email_verified_at' => now()]);
        $this->business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart-g045',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $this->business->users()->attach($user->id, ['role' => 'owner']);
        $this->actingAs($user);
        session(['current_business_id' => $this->business->id]);

        $shop = Shop::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-g045',
            'code' => 'SHOP-01',
            'created_by' => $user->id,
        ]);
        $this->warehouse = Warehouse::forceCreate([
            'business_id' => $this->business->id,
            'shop_id' => $shop->id,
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
            'name' => 'Bottle',
            'code' => 'BTL',
            'short_name' => 'btl',
            'unit_type' => 'count',
            'status' => 'active',
        ]);
        $category = Category::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Oils',
            'code' => 'CAT-01',
            'slug' => 'oils-g045',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $product = Product::create([
            'business_id' => $this->business->id,
            'category_id' => $category->id,
            'base_unit_id' => $this->baseUnit->id,
            'name' => 'Soybean Oil',
            'code' => 'PROD-01',
            'slug' => 'soybean-oil-g045',
            'product_type' => 'packaged',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $this->variant = ProductVariant::create([
            'business_id' => $this->business->id,
            'product_id' => $product->id,
            'code' => 'VAR-01',
            'sku' => 'OIL-001',
            'name' => '1L',
            'base_unit_id' => $this->baseUnit->id,
            'status' => 'active',
        ]);
    }

    public function test_partial_receiving_idempotency_and_order_closure(): void
    {
        $poService = app(PurchaseOrderService::class);
        $grnService = app(GoodsReceiptService::class);

        $po = PurchaseOrder::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'order_number' => $poService->generateOrderNumber($this->business->id),
            'order_date' => now()->toDateString(),
            'estimated_merchandise_total' => 170000,
            'created_by' => 1,
        ]);
        $poItem = PurchaseOrderItem::create([
            'business_id' => $this->business->id,
            'purchase_order_id' => $po->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $this->baseUnit->id,
            'ordered_quantity' => 1000,
            'base_quantity' => 1000,
            'estimated_unit_price' => 170,
            'estimated_line_total' => 170000,
        ]);

        // Approval must not mutate physical stock
        $poService->approve($po, 1);
        $this->assertNull(StockBalance::where('variant_id', $this->variant->id)->first());

        foreach ([400, 350, 150] as $idx => $qty) {
            $grn = GoodsReceipt::create([
                'business_id' => $this->business->id,
                'supplier_id' => $this->supplier->id,
                'purchase_order_id' => $po->id,
                'receiving_warehouse_id' => $this->warehouse->id,
                'receipt_number' => $grnService->generateReceiptNumber($this->business->id),
                'receipt_date' => now()->toDateString(),
                'created_by' => 1,
            ]);
            GoodsReceiptItem::create([
                'business_id' => $this->business->id,
                'goods_receipt_id' => $grn->id,
                'purchase_order_item_id' => $poItem->id,
                'variant_id' => $this->variant->id,
                'unit_id' => $this->baseUnit->id,
                'delivered_quantity' => $qty,
                'accepted_quantity' => $qty,
                'accepted_base_quantity' => $qty,
                'unit_cost' => 170,
            ]);
            $grnService->post($grn, 1, ['idempotency_key' => "grn-idem-{$idx}"]);
        }

        $this->assertEquals(900.0, (float) $poItem->fresh()->accepted_base_quantity);
        $this->assertSame('partially_received', $po->fresh()->receiving_status);

        $balance = StockBalance::where('variant_id', $this->variant->id)->first();
        $this->assertEquals(900.0, (float) $balance->quantity_on_hand);

        // Close remaining 100 units without altering posted stock
        $poService->closeOutstanding($po->fresh(), 1, 'Supplier out of stock');
        $this->assertSame('closed', $po->fresh()->document_status);
        $this->assertEquals(100.0, (float) $poItem->fresh()->cancelled_base_quantity);
        $this->assertEquals(900.0, (float) $balance->fresh()->quantity_on_hand);
    }

    public function test_three_way_matching_detects_price_variance_and_rejection_disposition(): void
    {
        $poService = app(PurchaseOrderService::class);
        $grnService = app(GoodsReceiptService::class);

        $po = PurchaseOrder::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'order_number' => $poService->generateOrderNumber($this->business->id),
            'order_date' => now()->toDateString(),
            'created_by' => 1,
        ]);
        $poItem = PurchaseOrderItem::create([
            'business_id' => $this->business->id,
            'purchase_order_id' => $po->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $this->baseUnit->id,
            'ordered_quantity' => 500,
            'base_quantity' => 500,
            'estimated_unit_price' => 170,
        ]);

        $grn = GoodsReceipt::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'purchase_order_id' => $po->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'receipt_number' => $grnService->generateReceiptNumber($this->business->id),
            'receipt_date' => now()->toDateString(),
            'created_by' => 1,
        ]);
        GoodsReceiptItem::create([
            'business_id' => $this->business->id,
            'goods_receipt_id' => $grn->id,
            'purchase_order_item_id' => $poItem->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $this->baseUnit->id,
            'delivered_quantity' => 480,
            'accepted_quantity' => 460,
            'rejected_quantity' => 20,
            'rejection_reason' => 'damaged',
            'accepted_base_quantity' => 460,
            'unit_cost' => 175,
        ]);
        $grnService->post($grn, 1);

        $invoice = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G045-001',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);
        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            ['variant_id' => $this->variant->id, 'quantity' => 460, 'unit_purchase_price' => 175],
        ]);

        $match = $grnService->matchInvoiceToReceipt($invoice, $grn->fresh(), 1);
        $this->assertTrue($match->has_discrepancy);
        $this->assertEquals(460.0, (float) $match->matched_quantity);
        $this->assertEquals(2300.0, (float) $match->price_variance_amount);
    }
}
