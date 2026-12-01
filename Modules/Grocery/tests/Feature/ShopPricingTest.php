<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\PricingService;
use Tests\TestCase;

class ShopPricingTest extends TestCase
{
    use RefreshDatabase;

    protected PricingService $pricingService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->pricingService = app(PricingService::class);
    }

    protected function createShopContext(): array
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

        $shopA = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Dhanmondi Branch',
            'code' => 'SHP-001',
            'slug' => 'dhanmondi-branch',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $shopB = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Uttara Branch',
            'code' => 'SHP-002',
            'slug' => 'uttara-branch',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Rice',
            'code' => 'RICE',
            'slug' => 'rice',
            'status' => 'active',
        ]);

        $kg = Unit::create([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'short_name' => 'kg',
            'code' => 'UNIT-001',
            'unit_type' => 'weight',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
        ]);

        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'name' => 'Miniket Rice',
            'code' => 'PRD-0001',
            'slug' => 'miniket-rice',
            'product_type' => 'loose',
            'product_structure' => 'simple',
            'base_unit_id' => $kg->id,
            'status' => 'active',
        ]);

        $variant = ProductVariant::create([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'code' => 'VAR-0001',
            'sku' => 'SKU-000001',
            'name' => 'Miniket Rice',
            'combination_key' => 'default',
            'is_default' => true,
            'base_unit_id' => $kg->id,
            'status' => 'active',
        ]);

        VariantPrice::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '80.0000',
            'effective_from' => now()->subMinute(),
            'status' => 'active',
        ]);

        return [$user, $business, $shopA, $shopB, $variant];
    }

    public function test_shop_inheritance_manual_override_and_adjustments(): void
    {
        [, $business, $shopA, $shopB, $variant] = $this->createShopContext();

        // Shop A inherits 80
        $inherited = $this->pricingService->resolveShopSellingPrice($business->id, $shopA->id, $variant->id, 'retail');
        $this->assertSame('80', $inherited['price']);
        $this->assertSame('business_inherited', $inherited['scope']);

        // Shop B has +5 fixed adjustment -> 85
        ShopVariantPrice::create([
            'business_id' => $business->id,
            'shop_id' => $shopB->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'pricing_mode' => 'fixed_adjustment',
            'adjustment_amount' => '5.0000',
            'effective_from' => now()->subMinute(),
            'status' => 'active',
        ]);

        $adjusted = $this->pricingService->resolveShopSellingPrice($business->id, $shopB->id, $variant->id, 'retail');
        $this->assertSame('85', $adjusted['price']);
        $this->assertSame('shop_override', $adjusted['scope']);
    }

    public function test_cross_business_shop_is_rejected(): void
    {
        [$user, $business, , , $variant] = $this->createShopContext();

        $otherBusiness = Business::create([
            'name' => 'Other Mart',
            'slug' => 'other-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);
        $otherShop = Shop::forceCreate([
            'business_id' => $otherBusiness->id,
            'name' => 'Other Shop',
            'code' => 'SHP-999',
            'slug' => 'other-shop',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $this->expectException(InvalidArgumentException::class);
        $this->pricingService->resolveShopSellingPrice($business->id, $otherShop->id, $variant->id, 'retail');
    }
}
