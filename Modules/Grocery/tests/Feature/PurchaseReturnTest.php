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
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseReturn;
use Modules\Grocery\Models\PurchaseReturnItem;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\PurchaseItemService;
use Modules\Grocery\Services\PurchasePostingService;
use Modules\Grocery\Services\PurchaseReturnService;
use Modules\Grocery\Services\SupplierPaymentService;
use Tests\TestCase;

class PurchaseReturnTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;
    private Warehouse $warehouse;
    private Supplier $supplier;
    private ProductVariant $variant;
    private Unit $baseUnit;
    private FinancialAccount $cashAccount;

    protected function setUp(): void
    {
        parent::setUp();
        Gate::before(fn () => true);

        $user = User::factory()->create(['email_verified_at' => now()]);
        $this->business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart-g044',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $this->business->users()->attach($user->id, ['role' => 'owner']);
        $this->actingAs($user);
        session(['current_business_id' => $this->business->id]);

        $shop = Shop::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-g044',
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
            'slug' => 'oils-g044',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $product = Product::create([
            'business_id' => $this->business->id,
            'category_id' => $category->id,
            'base_unit_id' => $this->baseUnit->id,
            'name' => 'Soybean Oil',
            'code' => 'PROD-01',
            'slug' => 'soybean-oil-g044',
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
        $this->cashAccount = FinancialAccount::create([
            'business_id' => $this->business->id,
            'account_type' => 'cash',
            'name' => 'Main Cash',
            'opening_balance' => 10000,
            'current_balance' => 10000,
            'is_initialized' => true,
            'status' => 'active',
        ]);
    }

    private function createPostedInvoice(float $qty, float $price): PurchaseInvoice
    {
        $inv = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G044-' . uniqid(),
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);
        app(PurchaseItemService::class)->syncItems($inv, 1, [
            ['variant_id' => $this->variant->id, 'quantity' => $qty, 'unit_purchase_price' => $price],
        ]);
        app(PurchasePostingService::class)->post($inv, 1, ['receipt_confirmed' => true]);

        return $inv->fresh('items');
    }

    public function test_partial_return_dispatch_credit_due_adjustment_and_refund(): void
    {
        $invoice = $this->createPostedInvoice(100, 170); // 17,000 BDT, 100 bottles
        $invItem = $invoice->items->first();
        $returnService = app(PurchaseReturnService::class);

        $return = PurchaseReturn::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'purchase_invoice_id' => $invoice->id,
            'return_warehouse_id' => $this->warehouse->id,
            'return_number' => $returnService->generateReturnNumber($this->business->id),
            'return_date' => now()->toDateString(),
            'return_reason' => 'damaged_during_delivery',
            'created_by' => 1,
        ]);

        PurchaseReturnItem::create([
            'business_id' => $this->business->id,
            'purchase_return_id' => $return->id,
            'purchase_invoice_item_id' => $invItem->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $this->baseUnit->id,
            'quantity' => 10,
            'base_quantity' => 10,
            'unit_credit_rate' => 170,
            'expected_credit_amount' => 1700,
        ]);

        $res = $returnService->dispatch($return, 1, ['idempotency_key' => 'pr-idem-001']);
        $this->assertFalse($res['idempotent_replay']);
        $this->assertEquals(1700.0, (float) $res['expected_credit_amount']);

        $balance = StockBalance::query()
            ->where('business_id', $this->business->id)
            ->where('warehouse_id', $this->warehouse->id)
            ->where('variant_id', $this->variant->id)
            ->first();
        $this->assertEquals(90.0, (float) $balance->quantity_on_hand);

        // Idempotent replay does not deduct again
        $replay = $returnService->dispatch($return->fresh(), 1, ['idempotency_key' => 'pr-idem-001']);
        $this->assertTrue($replay['idempotent_replay']);
        $this->assertEquals(90.0, (float) $balance->fresh()->quantity_on_hand);

        // Record credit note, apply 1000 to invoice, refund 700 to cash
        $returnService->recordCreditNote($return->fresh(), '1700.000000', 'CN-1001', 1);
        $returnService->applyCreditToInvoice($return->fresh(), $invoice->id, '1000.000000', 1);
        $this->assertEquals(16000.0, (float) app(SupplierPaymentService::class)->getInvoiceRemainingDue($invoice));

        $returnService->recordRefund($return->fresh(), $this->cashAccount->id, '700.000000', 1);
        $this->assertEquals(10700.0, (float) $this->cashAccount->fresh()->current_balance);
        $this->assertSame('settled', $return->fresh()->settlement_status);
    }

    public function test_partial_replacement_receipt_and_over_return_rejection(): void
    {
        $invoice = $this->createPostedInvoice(20, 100);
        $invItem = $invoice->items->first();
        $returnService = app(PurchaseReturnService::class);

        $return = PurchaseReturn::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'purchase_invoice_id' => $invoice->id,
            'return_warehouse_id' => $this->warehouse->id,
            'return_number' => $returnService->generateReturnNumber($this->business->id),
            'return_date' => now()->toDateString(),
            'return_reason' => 'manufacturing_defect',
            'replacement_status' => 'awaiting_replacement',
            'created_by' => 1,
        ]);

        $retItem = PurchaseReturnItem::create([
            'business_id' => $this->business->id,
            'purchase_return_id' => $return->id,
            'purchase_invoice_item_id' => $invItem->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $this->baseUnit->id,
            'quantity' => 10,
            'base_quantity' => 10,
            'promised_replacement_qty' => 10,
        ]);

        $returnService->dispatch($return, 1);
        $returnService->receiveReplacement($retItem, '6.000000', 1);

        $this->assertSame('partially_replaced', $return->fresh()->replacement_status);
        $balance = StockBalance::query()
            ->where('business_id', $this->business->id)
            ->where('warehouse_id', $this->warehouse->id)
            ->where('variant_id', $this->variant->id)
            ->first();
        $this->assertEquals(16.0, (float) $balance->quantity_on_hand);

        // Over-return (> remaining 10) must be rejected
        $overReturn = PurchaseReturn::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'purchase_invoice_id' => $invoice->id,
            'return_warehouse_id' => $this->warehouse->id,
            'return_number' => $returnService->generateReturnNumber($this->business->id),
            'return_date' => now()->toDateString(),
            'return_reason' => 'expired_product',
            'created_by' => 1,
        ]);
        PurchaseReturnItem::create([
            'business_id' => $this->business->id,
            'purchase_return_id' => $overReturn->id,
            'purchase_invoice_item_id' => $invItem->id,
            'variant_id' => $this->variant->id,
            'unit_id' => $this->baseUnit->id,
            'quantity' => 15,
            'base_quantity' => 15,
        ]);

        $this->expectException(InvalidInventoryOperationException::class);
        $returnService->dispatch($overReturn, 1);
    }
}
