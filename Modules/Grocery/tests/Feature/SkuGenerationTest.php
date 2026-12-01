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
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\SkuGenerationService;
use Tests\TestCase;

class SkuGenerationTest extends TestCase
{
    use RefreshDatabase;

    protected SkuGenerationService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = app(SkuGenerationService::class);
    }

    protected function createVariantContext(): array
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
            'name' => 'Rice and Grains',
            'code' => 'RICE',
            'slug' => 'rice-and-grains',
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
            'name' => 'Miniket Rice',
            'combination_key' => 'default',
            'is_default' => true,
            'base_unit_id' => $kg->id,
            'status' => 'active',
        ]);

        return [$user, $business, $variant];
    }

    public function test_automatic_sku_generation_and_preview_does_not_consume_sequence(): void
    {
        [$user, $business, $variant] = $this->createVariantContext();

        $preview = $this->service->preview($business->id, $variant);
        $this->assertSame('SKU-000001', $preview);

        $assigned = $this->service->assignAutomaticSku($variant, $user->id);
        $this->assertSame('SKU-000001', $assigned->sku);
    }

    public function test_manual_sku_correction_reserves_historical_sku(): void
    {
        [$user, $business, $variant] = $this->createVariantContext();

        $this->service->assignManualSku($variant, 'RICE-001', $user->id, 'Initial');
        $this->service->assignManualSku($variant->fresh(), 'RICE-002', $user->id, 'Correction');

        $this->assertSame('RICE-002', $variant->fresh()->sku);
        $this->assertFalse($this->service->isSkuAvailable($business->id, 'RICE-001'));
    }

    public function test_unsupported_template_token_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->service->validateTemplate('SKU-{UNKNOWN_TOKEN}');
    }
}
