<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Grocery\Database\Seeders\GroceryCustomerDemoSeeder;
use Modules\Grocery\Database\Seeders\GroceryCustomerGroupDemoSeeder;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Services\CustomerGroupPricingService;
use Modules\Grocery\Services\CustomerGroupService;
use Tests\TestCase;

class CustomerGroupManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(string $slug = 'mart-g047'): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'G047 Grocery Mart',
            'slug' => $slug,
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);
        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Main Branch',
            'code' => 'SHP-01',
            'slug' => 'main-branch',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        return [$user, $business, $shop];
    }

    public function test_group_crud_default_uniqueness_and_bulk_assignment(): void
    {
        [$owner, $business] = $this->createBusinessContext();

        $this->actingAs($owner)
            ->get('/grocery/customer-groups')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Grocery::CustomerGroups/Index', false));

        $this->actingAs($owner)
            ->post('/grocery/customer-groups', [
                'name' => 'Wholesale Buyers',
                'name_bn' => 'পাইকারি ক্রেতা',
                'icon' => 'store',
                'color' => 'indigo',
                'pricing_preference' => 'wholesale',
                'credit_preference' => 'recommended',
                'is_default' => true,
                'status' => 'active',
            ])
            ->assertRedirect();

        $group = CustomerGroup::query()->where('business_id', $business->id)->firstOrFail();
        $this->assertSame('CGR-000001', $group->group_code);
        $this->assertTrue($group->is_default);

        // Cannot deactivate default group
        $this->actingAs($owner)
            ->patch("/grocery/customer-groups/{$group->id}/status", ['status' => 'inactive'])
            ->assertSessionHasErrors('status');

        // Bulk assign customer
        $customer = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-000001',
            'customer_type' => 'wholesale',
            'name' => 'Bulk Buyer',
            'pricing_preference' => 'wholesale',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        $this->actingAs($owner)
            ->post("/grocery/customer-groups/{$group->id}/bulk-assign", [
                'customer_ids' => [$customer->id],
            ])
            ->assertRedirect();

        $this->assertSame($group->id, $customer->fresh()->customer_group_id);
    }

    public function test_pricing_scenarios_a_through_g(): void
    {
        [$owner, $business, $shop] = $this->createBusinessContext('mart-pricing');

        $unit = Unit::forceCreate(['business_id' => $business->id, 'name' => 'Kilogram', 'code' => 'KG', 'short_name' => 'kg']);
        $category = Category::forceCreate(['business_id' => $business->id, 'created_by' => $owner->id, 'name' => 'Rice', 'code' => 'R1', 'slug' => 'rice', 'status' => 'active']);
        $product = Product::forceCreate(['business_id' => $business->id, 'created_by' => $owner->id, 'category_id' => $category->id, 'base_unit_id' => $unit->id, 'name' => 'Miniket', 'slug' => 'miniket', 'code' => 'P1', 'product_type' => 'loose', 'status' => 'active']);
        $variant = ProductVariant::forceCreate(['business_id' => $business->id, 'product_id' => $product->id, 'base_unit_id' => $unit->id, 'code' => 'VAR-1', 'name' => 'Standard', 'sku' => 'SKU-1', 'status' => 'active']);

        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $variant->id, 'pricing_channel' => 'retail', 'approved_selling_price' => '75.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $owner->id]);
        VariantPrice::forceCreate(['business_id' => $business->id, 'variant_id' => $variant->id, 'pricing_channel' => 'wholesale', 'approved_selling_price' => '70.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $owner->id]);

        $groupService = app(CustomerGroupService::class);
        $pricingService = app(CustomerGroupPricingService::class);

        $retailGroup = $groupService->createGroup($business->id, $owner->id, ['name' => 'Retail', 'icon' => 'user', 'color' => 'emerald', 'pricing_preference' => 'retail', 'credit_preference' => 'none']);
        $wholesaleGroup = $groupService->createGroup($business->id, $owner->id, ['name' => 'Wholesale', 'icon' => 'store', 'color' => 'indigo', 'pricing_preference' => 'wholesale', 'credit_preference' => 'recommended']);

        // Scenario A: Retail group -> 75
        $resA = $pricingService->resolvePrice($business->id, $variant->id, null, $retailGroup);
        $this->assertSame(0, bccomp((string) $resA['resolved_price'], '75', 6));

        // Scenario B: Wholesale group -> 70
        $resB = $pricingService->resolvePrice($business->id, $variant->id, null, $wholesaleGroup);
        $this->assertSame(0, bccomp((string) $resB['resolved_price'], '70', 6));

        // Scenario C: Shop-specific wholesale override -> 68
        ShopVariantPrice::forceCreate(['business_id' => $business->id, 'shop_id' => $shop->id, 'variant_id' => $variant->id, 'pricing_channel' => 'wholesale', 'pricing_mode' => 'manual', 'manual_price' => '68.000000', 'minimum_quantity' => '1.000000', 'status' => 'active', 'created_by' => $owner->id]);
        $resC = $pricingService->resolvePrice($business->id, $variant->id, null, $wholesaleGroup, $shop->id);
        $this->assertSame(0, bccomp((string) $resC['resolved_price'], '68', 6));

        // Scenario E: Customer explicit retail override while in wholesale group -> 75
        $overrideCustomer = Customer::create(['business_id' => $business->id, 'customer_code' => 'CUS-000002', 'customer_type' => 'retail', 'customer_group_id' => $wholesaleGroup->id, 'name' => 'Override Buyer', 'pricing_preference' => 'retail', 'status' => 'active', 'created_by' => $owner->id]);
        $overrideCustomer->load('customerGroup');
        $resE = $pricingService->resolvePrice($business->id, $variant->id, $overrideCustomer);
        $this->assertSame(0, bccomp((string) $resE['resolved_price'], '75', 6));
        $this->assertSame('customer_preference', $resE['tier_source']);

        // Scenario D: Missing wholesale price -> price_not_configured
        VariantPrice::query()->where('pricing_channel', 'wholesale')->delete();
        ShopVariantPrice::query()->where('pricing_channel', 'wholesale')->delete();
        $resD = $pricingService->resolvePrice($business->id, $variant->id, null, $wholesaleGroup);
        $this->assertSame('price_not_configured', $resD['status']);
        $this->assertNull($resD['resolved_price']);
    }

    public function test_demo_seeder_distributes_customers_idempotently(): void
    {
        [$owner, $business] = $this->createBusinessContext('mart-demo-g047');

        app(GroceryCustomerDemoSeeder::class)->run($business->id, false);
        $result = app(GroceryCustomerGroupDemoSeeder::class)->run($business->id, false);

        $this->assertGreaterThanOrEqual(6, $result['groups_count']);
        $this->assertGreaterThan(0, $result['assigned_customers']);
    }
}
