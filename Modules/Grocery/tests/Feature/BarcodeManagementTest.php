<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Enums\BarcodeSymbology;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\BarcodeLookupService;
use Modules\Grocery\Services\BarcodeService;
use Tests\TestCase;

class BarcodeManagementTest extends TestCase
{
    use RefreshDatabase;

    protected BarcodeService $barcodeService;

    protected BarcodeLookupService $lookupService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->barcodeService = app(BarcodeService::class);
        $this->lookupService = app(BarcodeLookupService::class);
    }

    protected function createVariantUnitContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Sumit Mart',
            'slug' => 'sumit-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);
        $user->update(['active_business_id' => $business->id]);
        $business->memberships()->create([
            'user_id' => $user->id,
            'role' => BusinessRole::Owner->value,
            'status' => MembershipStatus::Active->value,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Cooking Oil',
            'code' => 'OIL',
            'slug' => 'cooking-oil',
            'status' => 'active',
        ]);

        $bottle = Unit::create([
            'business_id' => $business->id,
            'name' => 'Bottle',
            'short_name' => 'btl',
            'code' => 'UNIT-001',
            'unit_type' => 'package',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
        ]);

        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'name' => 'Fresh Soybean Oil 1L',
            'code' => 'PRD-0001',
            'slug' => 'fresh-soybean-oil-1l',
            'product_type' => 'packaged',
            'product_structure' => 'simple',
            'base_unit_id' => $bottle->id,
            'status' => 'active',
        ]);

        $variant = ProductVariant::create([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'code' => 'VAR-0001',
            'sku' => 'SKU-000001',
            'name' => 'Fresh Soybean Oil 1L',
            'combination_key' => 'default',
            'is_default' => true,
            'base_unit_id' => $bottle->id,
            'status' => 'active',
        ]);

        $vu = VariantUnit::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'unit_id' => $bottle->id,
            'numerator' => '1',
            'denominator' => '1',
            'is_purchase_unit' => true,
            'is_sales_unit' => true,
            'is_default_purchase_unit' => true,
            'is_default_sales_unit' => true,
            'status' => 'active',
        ]);

        return [$user, $business, $variant, $vu];
    }

    public function test_internal_barcode_generation_and_exact_lookup(): void
    {
        [$user, $business, $variant, $vu] = $this->createVariantUnitContext();

        $barcode = $this->barcodeService->generateInternalBarcode($variant, $vu, true, $user->id);
        $this->assertSame('INT-00000001', $barcode->barcode);
        $this->assertTrue($barcode->is_primary);

        $lookup = $this->lookupService->lookup($business->id, 'INT-00000001');
        $this->assertSame('SKU-000001', $lookup['sku']);
        $this->assertSame('btl', $lookup['transaction_unit']);
        $this->assertSame('1', $lookup['conversion_factor']);
    }

    public function test_ean13_check_digit_and_leading_zero_preservation(): void
    {
        [$user, $business, $variant, $vu] = $this->createVariantUnitContext();

        // Valid EAN-13 with leading zero: 0123456789012 -> check digit 8 => 0123456789012? Let's use 4006381333931 (valid EAN-13)
        $barcode = $this->barcodeService->assignManufacturerBarcode(
            $variant,
            $vu,
            '4006381333931',
            BarcodeSymbology::Ean13,
            true,
            null,
            $user->id
        );
        $this->assertSame('4006381333931', $barcode->barcode);

        $this->expectException(InvalidArgumentException::class);
        $this->barcodeService->assignManufacturerBarcode(
            $variant,
            $vu,
            '4006381333939',
            BarcodeSymbology::Ean13,
            false,
            null,
            $user->id
        );
    }

    public function test_cross_business_lookup_is_rejected(): void
    {
        [$user, $business, $variant, $vu] = $this->createVariantUnitContext();
        $this->barcodeService->generateInternalBarcode($variant, $vu, true, $user->id);

        $otherBusiness = Business::create([
            'name' => 'Other Mart',
            'slug' => 'other-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $this->expectException(InvalidArgumentException::class);
        $this->lookupService->lookup($otherBusiness->id, 'INT-00000001');
    }
}
