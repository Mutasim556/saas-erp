<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierPayment;
use Modules\Grocery\Models\SupplierPaymentTender;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\PurchaseItemService;
use Modules\Grocery\Services\PurchasePostingService;
use Modules\Grocery\Services\SupplierLedgerQueryService;
use Modules\Grocery\Services\SupplierPaymentService;
use Tests\TestCase;

class SupplierLedgerTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;
    private Warehouse $warehouse;
    private Supplier $supplierA;
    private Supplier $supplierB;
    private ProductVariant $variant;
    private PaymentMethod $cashMethod;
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
            'slug' => 'test-grocery-mart-g043',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $this->business->users()->attach($user->id, ['role' => 'owner']);
        $this->actingAs($user);
        session(['current_business_id' => $this->business->id]);

        $shop = Shop::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-g043',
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
        $this->supplierA = Supplier::create([
            'business_id' => $this->business->id,
            'name' => 'Supplier A',
            'supplier_code' => 'SUP-A',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $this->supplierB = Supplier::create([
            'business_id' => $this->business->id,
            'name' => 'Supplier B',
            'supplier_code' => 'SUP-B',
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
            'slug' => 'grains-g043',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $product = Product::create([
            'business_id' => $this->business->id,
            'category_id' => $category->id,
            'base_unit_id' => $baseUnit->id,
            'name' => 'Miniket Rice',
            'code' => 'PROD-01',
            'slug' => 'miniket-rice-g043',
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
            'method_type' => 'cash',
            'status' => 'active',
        ]);
        $this->cashAccount = FinancialAccount::create([
            'business_id' => $this->business->id,
            'account_type' => 'cash',
            'name' => 'Main Cash',
            'opening_balance' => 200000,
            'current_balance' => 200000,
            'is_initialized' => true,
            'status' => 'active',
        ]);
    }

    private function postPurchase(Supplier $supplier, string $number, string $date, float $qty, float $price): PurchaseInvoice
    {
        $inv = PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $supplier->id,
            'invoice_number' => $number,
            'invoice_date' => $date,
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);
        app(PurchaseItemService::class)->syncItems($inv, 1, [
            ['variant_id' => $this->variant->id, 'quantity' => $qty, 'unit_purchase_price' => $price],
        ]);
        app(PurchasePostingService::class)->post($inv, 1, ['receipt_confirmed' => true]);

        return $inv->fresh();
    }

    private function postPayment(Supplier $supplier, string $date, float $amount, string $purpose = 'advance'): SupplierPayment
    {
        $ps = app(SupplierPaymentService::class);
        $pay = SupplierPayment::create([
            'business_id' => $this->business->id,
            'supplier_id' => $supplier->id,
            'payment_number' => $ps->generatePaymentNumber($this->business->id),
            'payment_date' => $date,
            'payment_purpose' => $purpose,
            'total_payment_amount' => $amount,
            'status' => 'draft',
            'created_by' => 1,
        ]);
        SupplierPaymentTender::create([
            'business_id' => $this->business->id,
            'supplier_payment_id' => $pay->id,
            'payment_method_id' => $this->cashMethod->id,
            'financial_account_id' => $this->cashAccount->id,
            'amount' => $amount,
        ]);
        $ps->postPayment($pay, 1);

        return $pay->fresh();
    }

    public function test_date_range_brought_forward_running_balance_and_filter_preservation(): void
    {
        $this->postPurchase($this->supplierA, 'PI-001', '2026-10-15', 250, 100); // +25,000
        $this->postPurchase($this->supplierA, 'PI-002', '2026-11-05', 600, 100); // +60,000
        $this->postPayment($this->supplierA, '2026-11-10', 40000);               // -40,000

        // Drafts must be excluded
        PurchaseInvoice::create([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplierA->id,
            'invoice_number' => 'PI-DRAFT',
            'invoice_date' => '2026-11-12',
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);

        $ledger = app(SupplierLedgerQueryService::class);
        $stmt = $ledger->getStatement($this->business->id, $this->supplierA->id, [
            'from_date' => '2026-11-01',
            'to_date' => '2026-11-30',
        ]);

        $this->assertEquals(25000.0, (float) $stmt['brought_forward_balance']);
        $this->assertEquals(60000.0, (float) $stmt['period_payable_increases']);
        $this->assertEquals(40000.0, (float) $stmt['period_payable_decreases']);
        $this->assertEquals(45000.0, (float) $stmt['closing_balance']);
        $this->assertCount(2, $stmt['transactions']);

        // Filtering to 'purchase' only must preserve closing_balance and true running_balance
        $filtered = $ledger->getStatement($this->business->id, $this->supplierA->id, [
            'from_date' => '2026-11-01',
            'to_date' => '2026-11-30',
            'transaction_type' => 'purchase',
        ]);
        $this->assertEquals(45000.0, (float) $filtered['closing_balance']);
        $this->assertCount(1, $filtered['transactions']);
        $this->assertEquals(85000.0, (float) $filtered['transactions'][0]['running_balance']);
    }

    public function test_business_summary_keeps_payable_and_debit_positions_separate(): void
    {
        $this->postPurchase($this->supplierA, 'PI-A1', '2026-11-01', 500, 100); // +50,000 payable
        $this->postPayment($this->supplierB, '2026-11-02', 20000);               // -20,000 debit

        $summary = app(SupplierLedgerQueryService::class)->getBusinessSummary($this->business->id);

        $this->assertSame(1, $summary['payable_supplier_count']);
        $this->assertSame(1, $summary['debit_supplier_count']);
        $this->assertEquals(50000.0, (float) $summary['total_payable_positions']);
        $this->assertEquals(20000.0, (float) $summary['total_debit_positions']);
    }
}
