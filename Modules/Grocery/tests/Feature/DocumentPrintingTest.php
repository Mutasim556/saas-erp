<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class DocumentPrintingTest extends TestCase
{
    use RefreshDatabase;

    protected function createFixture(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Dhaka Fresh Mart',
            'slug' => 'dhaka-fresh-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);
        $shop = Shop::forceCreate(['business_id' => $business->id, 'created_by' => $owner->id, 'name' => 'Main Shop', 'slug' => 'main-shop-' . uniqid(), 'code' => 'MAIN', 'status' => 'active']);
        $unit = Unit::create(['business_id' => $business->id, 'name' => 'Kilogram', 'name_bn' => 'কেজি', 'short_name' => 'kg', 'code' => 'KG', 'symbol' => 'kg', 'is_base_unit' => true]);
        $cat = Category::forceCreate(['business_id' => $business->id, 'created_by' => $owner->id, 'name' => 'Rice', 'code' => 'CAT-' . uniqid(), 'slug' => 'rice-' . uniqid()]);
        $brand = Brand::forceCreate(['business_id' => $business->id, 'created_by' => $owner->id, 'name' => 'Pran', 'code' => 'BRD-' . uniqid(), 'slug' => 'pran-' . uniqid()]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'category_id' => $cat->id,
            'brand_id' => $brand->id,
            'base_unit_id' => $unit->id,
            'name' => 'Miniket Rice',
            'name_bn' => 'মিনিকেট চাল',
            'code' => 'PRD-' . uniqid(),
            'slug' => 'miniket-rice-' . uniqid(),
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => 'Default',
            'code' => 'VAR-' . uniqid(),
            'sku' => 'RICE-001',
            'is_default' => true,
        ]);
        $customer = Customer::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'customer_code' => 'CUS-000001',
            'name' => 'Walk-in Customer',
            'is_walk_in' => true,
            'status' => 'active',
        ]);

        return compact('owner', 'business', 'shop', 'unit', 'product', 'variant', 'customer');
    }

    public function test_a4_80mm_58mm_pdf_generation_with_bangla_and_draft_watermark(): void
    {
        $f = $this->createFixture();

        $invoice = SaleInvoice::create([
            'business_id' => $f['business']->id,
            'shop_id' => $f['shop']->id,
            'customer_id' => $f['customer']->id,
            'cashier_id' => $f['owner']->id,
            'draft_reference' => 'DRF-000001',
            'invoice_number' => 'INV-000001',
            'invoice_date' => now('Asia/Dhaka'),
            'document_status' => 'posted',
            'payment_status' => 'paid',
            'return_status' => 'none',
            'gross_subtotal' => '142.5000',
            'final_total' => '142.5000',
            'paid_amount' => '142.50',
            'due_amount' => '0.00',
            'posted_at' => now(),
        ]);

        SaleInvoiceLine::create([
            'business_id' => $f['business']->id,
            'sale_invoice_id' => $invoice->id,
            'draft_line_id' => 'l1',
            'product_id' => $f['product']->id,
            'variant_id' => $f['variant']->id,
            'product_name_snapshot' => 'Miniket Rice',
            'unit_name_snapshot' => 'kg',
            'quantity' => '1.500000',
            'base_quantity' => '1.500000',
            'unit_price' => '95.0000',
            'final_payable_amount' => '142.5000',
        ]);

        foreach (['a4' => 'INV-000001-A4.pdf', '80mm' => 'INV-000001-80mm.pdf', '58mm' => 'INV-000001-58mm.pdf'] as $size => $expectedFile) {
            $res = $this->actingAs($f['owner'])->get("/grocery/printing/sales_invoice/{$invoice->id}/pdf?paper_size={$size}&language=bilingual");
            $res->assertOk();
            $res->assertHeader('Content-Type', 'application/pdf');
            $this->assertStringContainsString($expectedFile, (string) $res->headers->get('Content-Disposition'));
            $this->assertStringStartsWith('%PDF-', $res->getContent());
        }

        // Draft invoice watermark preview
        $draft = SaleInvoice::create([
            'business_id' => $f['business']->id,
            'shop_id' => $f['shop']->id,
            'customer_id' => $f['customer']->id,
            'cashier_id' => $f['owner']->id,
            'draft_reference' => 'DRF-000002',
            'invoice_date' => now('Asia/Dhaka'),
            'document_status' => 'draft',
            'gross_subtotal' => '95.0000',
            'final_total' => '95.0000',
        ]);
        $draftPreview = $this->actingAs($f['owner'])->getJson("/grocery/printing/sales_invoice/{$draft->id}/preview");
        $draftPreview->assertOk();
        $draftPreview->assertJsonPath('document.is_draft', true);
        $draftPreview->assertJsonPath('document.watermark', 'DRAFT — NOT A VALID SALES INVOICE');
    }

    public function test_100_line_invoice_pdf_and_tenant_isolation(): void
    {
        $f = $this->createFixture();

        $invoice = SaleInvoice::create([
            'business_id' => $f['business']->id,
            'shop_id' => $f['shop']->id,
            'customer_id' => $f['customer']->id,
            'cashier_id' => $f['owner']->id,
            'draft_reference' => 'DRF-100',
            'invoice_number' => 'INV-000100',
            'invoice_date' => now('Asia/Dhaka'),
            'document_status' => 'posted',
            'payment_status' => 'paid',
            'return_status' => 'none',
            'gross_subtotal' => '1000.0000',
            'final_total' => '1000.0000',
            'paid_amount' => '1000.00',
            'due_amount' => '0.00',
            'posted_at' => now(),
        ]);

        for ($i = 1; $i <= 100; $i++) {
            SaleInvoiceLine::create([
                'business_id' => $f['business']->id,
                'sale_invoice_id' => $invoice->id,
                'draft_line_id' => 'l-' . $i,
                'product_id' => $f['product']->id,
                'variant_id' => $f['variant']->id,
                'product_name_snapshot' => "Long Product Name Item #{$i} Premium Quality",
                'unit_name_snapshot' => 'kg',
                'quantity' => '1.000000',
                'base_quantity' => '1.000000',
                'unit_price' => '10.0000',
                'final_payable_amount' => '10.0000',
            ]);
        }

        $a4 = $this->actingAs($f['owner'])->get("/grocery/printing/sales_invoice/{$invoice->id}/pdf?paper_size=a4&language=en");
        $a4->assertOk();
        $this->assertStringStartsWith('%PDF-', $a4->getContent());

        // Tenant isolation
        $other = User::factory()->create(['email_verified_at' => now()]);
        $otherBiz = Business::create([
            'owner_id' => $other->id,
            'created_by' => $other->id,
            'name' => 'Other Biz',
            'slug' => 'other-biz-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBiz->users()->attach($other->id, ['role' => 'owner', 'status' => 'active']);

        $this->actingAs($other)
            ->get("/grocery/printing/sales_invoice/{$invoice->id}/pdf")
            ->assertStatus(404);
    }

    public function test_print_settings_and_test_print(): void
    {
        $f = $this->createFixture();

        $save = $this->actingAs($f['owner'])->postJson('/grocery/settings/printing', [
            'business_name_en' => 'Dhaka Fresh Mart',
            'business_name_bn' => 'ঢাকা ফ্রেশ মার্ট',
            'default_paper_size' => '80mm',
            'default_language' => 'bilingual',
            'numeral_style' => 'en',
            'default_copy_mode' => 'customer',
            'default_copy_count' => 1,
            'show_invoice_barcode' => true,
        ]);
        $save->assertOk();

        $testPdf = $this->actingAs($f['owner'])->get('/grocery/printing/test_print/pdf?paper_size=80mm&language=bilingual');
        $testPdf->assertOk();
        $testPdf->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $testPdf->getContent());
    }
}
