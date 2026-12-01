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
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierPayment;
use Modules\Grocery\Models\SupplierPaymentAllocation;
use Modules\Grocery\Models\SupplierPaymentTender;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\PurchaseItemService;
use Modules\Grocery\Services\PurchasePostingService;
use Modules\Grocery\Services\SupplierPaymentService;
use Tests\TestCase;

class SupplierPaymentTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;
    private Warehouse $warehouse;
    private Supplier $supplier;
    private ProductVariant $variant;
    private PaymentMethod $cashMethod;
    private PaymentMethod $bankMethod;
    private FinancialAccount $cashAccount;
    private FinancialAccount $bankAccount;

    protected function setUp(): void
    {
        parent::setUp();
        Gate::before(fn () => true);

        $user = User::factory()->create(['email_verified_at' => now()]);
        $this->business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart-g042',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $this->business->users()->attach($user->id, ['role' => 'owner']);
        $this->actingAs($user);
        session(['current_business_id' => $this->business->id]);

        $shop = Shop::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-g042',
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

        $baseUnit = Unit::create([
            'business_id' => $this->business->id,
            'name' => 'Kilogram',
            'code' => 'KG',
            'short_name' => 'kg',
            'unit_type' => 'weight',
            'status' => 'active',
        ]);
        $category = Category::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Grains',
            'code' => 'CAT-01',
            'slug' => 'grains-g042',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $product = Product::create([
            'business_id' => $this->business->id,
            'category_id' => $category->id,
            'base_unit_id' => $baseUnit->id,
            'name' => 'Miniket Rice',
            'code' => 'PROD-01',
            'slug' => 'miniket-rice-g042',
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

        $this->cashMethod = PaymentMethod::create([
            'business_id' => $this->business->id,
            'code' => 'CASH',
            'name' => 'Cash',
            'name_bn' => 'নগদ',
            'method_type' => 'cash',
            'status' => 'active',
        ]);
        $this->bankMethod = PaymentMethod::create([
            'business_id' => $this->business->id,
            'code' => 'BANK',
            'name' => 'Bank Transfer',
            'name_bn' => 'ব্যাংক ট্রান্সফার',
            'method_type' => 'bank',
            'requires_reference' => true,
            'status' => 'active',
        ]);

        $this->cashAccount = FinancialAccount::create([
            'business_id' => $this->business->id,
            'account_type' => 'cash',
            'name' => 'Main Cash Drawer',
            'opening_balance' => 50000,
            'current_balance' => 50000,
            'is_initialized' => true,
            'status' => 'active',
        ]);
        $this->bankAccount = FinancialAccount::create([
            'business_id' => $this->business->id,
            'account_type' => 'bank',
            'name' => 'City Bank Main',
            'opening_balance' => 100000,
            'current_balance' => 100000,
            'is_initialized' => true,
            'status' => 'active',
        ]);
    }

    private function createPostedInvoice(string $number, float $qty, float $price): PurchaseInvoice
    {
        $invoice = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => $number,
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);

        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'quantity' => $qty,
                'unit_purchase_price' => $price,
            ],
        ]);

        app(PurchasePostingService::class)->post($invoice, 1, ['receipt_confirmed' => true]);

        return $invoice->fresh();
    }

    public function test_partial_and_mixed_payment_with_idempotency_and_reversal(): void
    {
        $invoice = $this->createPostedInvoice('PI-G042-001', 500, 100); // 50,000 BDT
        $service = app(SupplierPaymentService::class);

        $payment = SupplierPayment::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'payment_number' => $service->generatePaymentNumber($this->business->id),
            'payment_date' => now()->toDateString(),
            'payment_purpose' => 'invoice_settlement',
            'total_payment_amount' => 35000,
            'status' => 'draft',
            'created_by' => 1,
        ]);

        SupplierPaymentTender::create([
            'business_id' => $this->business->id,
            'supplier_payment_id' => $payment->id,
            'payment_method_id' => $this->cashMethod->id,
            'financial_account_id' => $this->cashAccount->id,
            'amount' => 15000,
        ]);
        SupplierPaymentTender::create([
            'business_id' => $this->business->id,
            'supplier_payment_id' => $payment->id,
            'payment_method_id' => $this->bankMethod->id,
            'financial_account_id' => $this->bankAccount->id,
            'amount' => 20000,
            'external_reference' => 'TXN-009988',
        ]);
        SupplierPaymentAllocation::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'supplier_payment_id' => $payment->id,
            'target_type' => 'purchase_invoice',
            'target_id' => $invoice->id,
            'allocated_amount' => 35000,
            'effective_date' => now()->toDateString(),
            'status' => 'draft',
        ]);

        $res = $service->postPayment($payment, 1, ['idempotency_key' => 'sp-idem-001']);
        $this->assertFalse($res['idempotent_replay']);
        $this->assertEquals(35000.0, (float) $this->cashAccount->fresh()->current_balance);
        $this->assertEquals(80000.0, (float) $this->bankAccount->fresh()->current_balance);
        $this->assertEquals(15000.0, (float) $service->getInvoiceRemainingDue($invoice));

        // Idempotent replay
        $replay = $service->postPayment($payment->fresh(), 1, ['idempotency_key' => 'sp-idem-001']);
        $this->assertTrue($replay['idempotent_replay']);
        $this->assertEquals(35000.0, (float) $this->cashAccount->fresh()->current_balance);

        // Reversal restores balances and invoice due
        $service->reversePayment($payment->fresh(), 1, 'Duplicate entry');
        $this->assertEquals(50000.0, (float) $this->cashAccount->fresh()->current_balance);
        $this->assertEquals(100000.0, (float) $this->bankAccount->fresh()->current_balance);
        $this->assertEquals(50000.0, (float) $service->getInvoiceRemainingDue($invoice));
    }

    public function test_advance_payment_and_application_without_duplicate_cash_disbursement(): void
    {
        $invoice = $this->createPostedInvoice('PI-G042-002', 500, 100); // 50,000 BDT
        $service = app(SupplierPaymentService::class);

        $advance = SupplierPayment::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'payment_number' => $service->generatePaymentNumber($this->business->id),
            'payment_date' => now()->toDateString(),
            'payment_purpose' => 'advance',
            'total_payment_amount' => 30000,
            'status' => 'draft',
            'created_by' => 1,
        ]);
        SupplierPaymentTender::create([
            'business_id' => $this->business->id,
            'supplier_payment_id' => $advance->id,
            'payment_method_id' => $this->cashMethod->id,
            'financial_account_id' => $this->cashAccount->id,
            'amount' => 30000,
        ]);

        $service->postPayment($advance, 1);
        $this->assertEquals(20000.0, (float) $this->cashAccount->fresh()->current_balance);
        $this->assertEquals(30000.0, (float) $service->getAvailableAdvance($this->business->id, $this->supplier->id));

        // Apply advance to invoice — no additional cash disbursement
        $service->applyAdvance($this->business->id, $this->supplier->id, $invoice->id, '30000.000000', 1);
        $this->assertEquals(20000.0, (float) $this->cashAccount->fresh()->current_balance);
        $this->assertEquals(0.0, (float) $service->getAvailableAdvance($this->business->id, $this->supplier->id));
        $this->assertEquals(20000.0, (float) $service->getInvoiceRemainingDue($invoice));
    }

    public function test_insufficient_funds_is_rejected(): void
    {
        $service = app(SupplierPaymentService::class);
        $payment = SupplierPayment::create([
            'business_id' => $this->business->id,
            'supplier_id' => $this->supplier->id,
            'payment_number' => $service->generatePaymentNumber($this->business->id),
            'payment_date' => now()->toDateString(),
            'payment_purpose' => 'advance',
            'total_payment_amount' => 999999,
            'status' => 'draft',
            'created_by' => 1,
        ]);
        SupplierPaymentTender::create([
            'business_id' => $this->business->id,
            'supplier_payment_id' => $payment->id,
            'payment_method_id' => $this->cashMethod->id,
            'financial_account_id' => $this->cashAccount->id,
            'amount' => 999999,
        ]);

        $this->expectException(InvalidInventoryOperationException::class);
        $service->postPayment($payment, 1);
    }
}
