<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductAttribute;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\VariantGenerationService;
use Tests\TestCase;

class ProductVariantTest extends TestCase
{
    use RefreshDatabase;

    protected VariantGenerationService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = app(VariantGenerationService::class);
    }

    protected function createBusinessContext(): array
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
            'name' => 'Beverages',
            'code' => 'CAT-001',
            'slug' => 'beverages',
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

        return [$user, $business, $category, $bottle];
    }

    public function test_attribute_order_normalization_prevents_duplicate_combinations(): void
    {
        $keyA = $this->service->normalizeCombinationKey([1 => 10, 2 => 20]);
        $keyB = $this->service->normalizeCombinationKey([2 => 20, 1 => 10]);

        $this->assertSame('1:10|2:20', $keyA);
        $this->assertSame($keyA, $keyB);
    }

    public function test_variant_creation_and_duplicate_combination_rejection(): void
    {
        [$user, $business, $category, $bottle] = $this->createBusinessContext();

        $flavor = ProductAttribute::create([
            'business_id' => $business->id,
            'name' => 'Flavor',
            'code' => 'ATTR-001',
            'slug' => 'flavor',
            'status' => 'active',
        ]);
        $mango = $flavor->values()->create([
            'business_id' => $business->id,
            'value' => 'Mango',
            'normalized_value' => 'mango',
            'status' => 'active',
        ]);

        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'name' => 'Fruit Juice',
            'code' => 'PRD-0001',
            'slug' => 'fruit-juice',
            'product_type' => 'packaged',
            'product_structure' => 'variable',
            'base_unit_id' => $bottle->id,
            'status' => 'active',
        ]);

        $variant = $this->service->createVariant($product, [
            'name' => 'Fruit Juice - Mango',
            'base_unit_id' => $bottle->id,
            'attribute_values' => [$flavor->id => $mango->id],
        ], $user->id);

        $this->assertSame('VAR-0001', $variant->code);
        $this->assertCount(1, $variant->variantUnits);

        $this->expectException(InvalidArgumentException::class);
        $this->service->createVariant($product, [
            'name' => 'Fruit Juice - Mango Duplicate',
            'base_unit_id' => $bottle->id,
            'attribute_values' => [$flavor->id => $mango->id],
        ], $user->id);
    }
}
