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
use Modules\Grocery\Models\PurchaseExpenseCategory;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseInvoiceExpense;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\PurchaseItemService;
use Modules\Grocery\Services\PurchaseLandedCostService;
use Tests\TestCase;

class PurchaseLandedCostTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;
    private Shop $shop;
    private Warehouse $warehouse;
    private Supplier $supplier;
    private ProductVariant $variant;
    private VariantUnit $variantUnit;
    private PurchaseExpenseCategory $transportCategory;

    protected function setUp(): void
    {
        parent::setUp();
        Gate::before(fn () => true);

        $user = User::factory()->create(['email_verified_at' => now()]);
        $this->business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart-g041',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $this->business->users()->attach($user->id, ['role' => 'owner']);
        $this->actingAs($user);
        session(['current_business_id' => $this->business->id]);

        $this->shop = Shop::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-g041',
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
        $cartonUnit = Unit::create([
            'business_id' => $this->business->id,
            'name' => 'Carton',
            'code' => 'CTN',
            'short_name' => 'ctn',
            'unit_type' => 'count',
            'status' => 'active',
        ]);
        $category = Category::forceCreate([
            'business_id' => $this->business->id,
            'name' => 'Grains',
            'code' => 'CAT-01',
            'slug' => 'grains-g041',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $product = Product::create([
            'business_id' => $this->business->id,
            'category_id' => $category->id,
            'base_unit_id' => $baseUnit->id,
            'name' => 'Miniket Rice',
            'code' => 'PROD-01',
            'slug' => 'miniket-rice-g041',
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
            'unit_id' => $cartonUnit->id,
            'numerator' => 12,
            'denominator' => 1,
            'is_purchase_unit' => true,
            'is_default_purchase_unit' => true,
            'status' => 'active',
        ]);
        $this->transportCategory = PurchaseExpenseCategory::create([
            'business_id' => $this->business->id,
            'code' => 'TRANS',
            'name' => 'Transportation',
            'name_bn' => 'পরিবহন',
            'default_cost_treatment' => 'capitalizable',
            'default_allocation_method' => 'proportional_net_value',
            'status' => 'active',
        ]);
    }

    public function test_scenario_a_basic_landed_cost_with_discount_and_third_party_expense(): void
    {
        $invoice = PurchaseInvoice::forceCreate([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G041-001',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'invoice_discount_type' => 'fixed',
            'invoice_discount_input' => 250,
            'created_by' => 1,
        ]);

        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'quantity' => 250,
                'unit_purchase_price' => 65,
            ],
        ]);

        PurchaseInvoiceExpense::create([
            'business_id' => $this->business->id,
            'purchase_invoice_id' => $invoice->id,
            'expense_category_id' => $this->transportCategory->id,
            'amount' => 750,
            'billing_source_type' => 'third_party',
            'cost_treatment' => 'capitalizable',
            'allocation_method' => 'proportional_net_value',
        ]);

        $summary = app(PurchaseLandedCostService::class)->recalculate($invoice);

        $this->assertEquals(16250.0, (float) $summary['gross_merchandise_total']);
        $this->assertEquals(16000.0, (float) $summary['total_supplier_obligation']);
        $this->assertEquals(750.0, (float) $summary['total_third_party_obligation']);
        $this->assertEquals(16750.0, (float) $summary['total_landed_acquisition_value']);
    }

    public function test_scenario_e_recoverable_tax_excluded_from_landed_value(): void
    {
        $invoice = PurchaseInvoice::forceCreate([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G041-002',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'tax_calculation_mode' => 'exclusive',
            'tax_rate_percent' => 5,
            'tax_recoverability' => 'recoverable',
            'created_by' => 1,
        ]);

        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'quantity' => 100,
                'unit_purchase_price' => 100,
            ],
        ]);

        $summary = app(PurchaseLandedCostService::class)->recalculate($invoice);

        $this->assertEquals(500.0, (float) $summary['total_recoverable_tax']);
        $this->assertEquals(10500.0, (float) $summary['total_supplier_obligation']);
        $this->assertEquals(10000.0, (float) $summary['total_landed_acquisition_value']);
    }

    public function test_scenario_g_largest_remainder_rounding_and_scenario_h_bonus_quantity(): void
    {
        $service = app(PurchaseLandedCostService::class);
        $alloc = $service->allocateByWeights('100.000000', [1 => '1', 2 => '1', 3 => '1']);
        $sum = array_reduce($alloc, fn (string $c, string $v) => bcadd($c, $v, 6), '0.000000');
        $this->assertEquals(100.0, (float) $sum);

        $invoice = PurchaseInvoice::forceCreate([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G041-003',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'created_by' => 1,
        ]);

        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'variant_unit_id' => $this->variantUnit->id,
                'quantity' => 10,
                'unit_purchase_price' => 2040,
            ],
        ]);
        $invoice->items()->first()->forceFill(['bonus_quantity' => 1])->save();

        $service->recalculate($invoice);
        $item = $invoice->items()->first();
        // 20400 / 132 = 154.545454
        $this->assertEquals(20400.0, (float) $item->landed_acquisition_value);
        $this->assertEqualsWithDelta(154.545454, (float) $item->landed_cost_per_base_unit, 0.00001);
    }

    public function test_scenario_j_excessive_discount_is_rejected(): void
    {
        $invoice = PurchaseInvoice::forceCreate([
            'business_id' => $this->business->id,
            'receiving_warehouse_id' => $this->warehouse->id,
            'supplier_id' => $this->supplier->id,
            'invoice_number' => 'PI-G041-004',
            'invoice_date' => now()->toDateString(),
            'payment_arrangement' => 'credit',
            'document_status' => 'draft',
            'invoice_discount_type' => 'fixed',
            'invoice_discount_input' => 1200,
            'created_by' => 1,
        ]);

        app(PurchaseItemService::class)->syncItems($invoice, 1, [
            [
                'variant_id' => $this->variant->id,
                'quantity' => 10,
                'unit_purchase_price' => 100,
            ],
        ]);

        $this->expectException(InvalidInventoryOperationException::class);
        app(PurchaseLandedCostService::class)->recalculate($invoice);
    }
}
