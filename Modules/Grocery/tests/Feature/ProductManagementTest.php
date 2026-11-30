<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class ProductManagementTest extends TestCase
{
    use RefreshDatabase;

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
        $this->withSession(['active_business_id' => $business->id]);
        $business->memberships()->create([
            'user_id' => $user->id,
            'role' => BusinessRole::Owner->value,
            'status' => MembershipStatus::Active->value,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Rice and Grains',
            'code' => 'CAT-001',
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

        return [$user, $business, $category, $kg, $sack];
    }

    public function test_owner_can_create_loose_product_with_packaging_unit_and_without_pricing(): void
    {
        [$user, $business, $category, $kg, $sack] = $this->createBusinessContext();

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.products.store'), [
                'name' => 'Miniket Rice',
                'name_bn' => 'মিনিকেট চাল',
                'category_id' => $category->id,
                'product_type' => 'loose',
                'base_unit_id' => $kg->id,
                'product_units' => [
                    [
                        'unit_id' => $sack->id,
                        'numerator' => '50',
                        'denominator' => '1',
                        'is_purchase_unit' => true,
                        'is_sales_unit' => false,
                    ],
                ],
            ])
            ->assertRedirect(route('grocery.products.index'));

        $product = Product::where('business_id', $business->id)->where('name', 'Miniket Rice')->first();
        $this->assertNotNull($product);
        $this->assertSame('PRD-0001', $product->code);
        $this->assertSame('loose', $product->product_type->value);
        $this->assertCount(2, $product->productUnits);
    }

    public function test_owner_can_edit_and_toggle_product_status(): void
    {
        [$user, $business, $category, $kg] = $this->createBusinessContext();

        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'name' => 'Atta',
            'code' => 'PRD-0001',
            'slug' => 'atta',
            'product_type' => 'loose',
            'base_unit_id' => $kg->id,
            'status' => 'active',
        ]);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->put(route('grocery.products.update', $product), [
                'name' => 'Fresh Atta',
                'code' => 'PRD-0001',
                'category_id' => $category->id,
                'product_type' => 'loose',
                'base_unit_id' => $kg->id,
            ])
            ->assertRedirect(route('grocery.products.index'));

        $this->assertSame('Fresh Atta', $product->fresh()->name);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->patch(route('grocery.products.status', $product), ['status' => 'inactive'])
            ->assertRedirect();

        $this->assertSame('inactive', $product->fresh()->status->value);
    }

    public function test_cross_business_product_access_is_forbidden(): void
    {
        [$user, $business, $category, $kg] = $this->createBusinessContext();

        $otherBusiness = Business::create([
            'name' => 'Other Mart',
            'slug' => 'other-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $otherProduct = Product::create([
            'business_id' => $otherBusiness->id,
            'category_id' => $category->id,
            'name' => 'Other Rice',
            'code' => 'PRD-0001',
            'slug' => 'other-rice',
            'product_type' => 'loose',
            'base_unit_id' => $kg->id,
            'status' => 'active',
        ]);

        $this->actingAs($user)
            ->withSession(['active_business_id' => $business->id])
            ->get(route('grocery.products.show', $otherProduct))
            ->assertForbidden();
    }
}
