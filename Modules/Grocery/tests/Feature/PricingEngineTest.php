<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Database\Seeders\GroceryPricingPolicyDemoSeeder;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\PriceChangeRequest;
use Modules\Grocery\Models\PriceHistory;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\PriceApprovalService;
use Modules\Grocery\Services\PricingService;
use Tests\TestCase;

class PricingEngineTest extends TestCase
{
    use RefreshDatabase;

    protected PricingService $pricingService;

    protected PriceApprovalService $approvalService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->pricingService = app(PricingService::class);
        $this->approvalService = app(PriceApprovalService::class);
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

        $sack = Unit::create([
            'business_id' => $business->id,
            'name' => 'Sack',
            'short_name' => 'sack',
            'code' => 'UNIT-002',
            'unit_type' => 'package',
            'allow_decimal' => false,
            'decimal_precision' => 0,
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

        $sackUnit = VariantUnit::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'unit_id' => $sack->id,
            'numerator' => '50',
            'denominator' => '1',
            'is_purchase_unit' => true,
            'is_sales_unit' => true,
            'status' => 'active',
        ]);

        return [$user, $business, $variant, $sackUnit];
    }

    public function test_pricing_formulas_and_margin_guard(): void
    {
        $markup = $this->pricingService->calculateSuggestedPrice('100', 'markup_percentage', '20', 'none');
        $this->assertSame('120', $markup['rounded_price']);

        $fixed = $this->pricingService->calculateSuggestedPrice('100', 'fixed_profit', '15', 'none');
        $this->assertSame('115', $fixed['rounded_price']);

        $margin = $this->pricingService->calculateSuggestedPrice('75', 'target_margin', '25', 'none');
        $this->assertSame('100', $margin['rounded_price']);

        $this->expectException(InvalidArgumentException::class);
        $this->pricingService->calculateSuggestedPrice('100', 'target_margin', '100', 'none');
    }

    public function test_unit_conversion_wholesale_minimum_and_approval_history(): void
    {
        [$user, $business, $variant, $sackUnit] = $this->createVariantContext();

        VariantPrice::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'approved_selling_price' => '80.0000',
            'effective_from' => now()->subMinute(),
            'status' => 'active',
        ]);

        $res = $this->pricingService->resolveSellingPrice($business->id, $variant->id, 'retail', $sackUnit->id);
        $this->assertTrue($res['available']);
        $this->assertSame('4000', $res['price']);

        $req = PriceChangeRequest::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'pricing_channel' => 'retail',
            'current_selling_price' => '80.0000',
            'proposed_selling_price' => '85.0000',
            'status' => 'pending',
            'requested_by' => $user->id,
        ]);

        $approved = $this->approvalService->approve($req, $user->id, 'Market adjustment');
        $this->assertSame(0, bccomp('85.0000', $approved->approved_selling_price, 4));
        $this->assertSame(1, PriceHistory::where('variant_id', $variant->id)->count());
    }

    public function test_demo_policy_seeder_is_idempotent(): void
    {
        [$user, $business] = $this->createVariantContext();

        $seeder = app(GroceryPricingPolicyDemoSeeder::class);
        $first = $seeder->seedForBusiness($business->id, $user->id);
        $this->assertSame(6, $first['created']);

        $second = $seeder->seedForBusiness($business->id, $user->id);
        $this->assertSame(0, $second['created']);
        $this->assertSame(6, $second['existing']);
    }
}
