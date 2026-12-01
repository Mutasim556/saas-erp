<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class SupplierManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner']);

        $unit = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'code' => 'KG',
            'short_name' => 'kg',
        ]);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Staples',
            'code' => 'CAT-01',
            'slug' => 'staples',
            'status' => 'active',
        ]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'name' => 'Miniket Rice',
            'slug' => 'miniket-rice',
            'code' => 'PRD-001',
            'product_type' => 'loose',
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => 'Loose',
            'code' => 'VAR-001',
            'sku' => 'SKU-RICE-1',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'unit', 'product', 'variant');
    }

    public function test_guests_cannot_access_supplier_pages(): void
    {
        $this->get('/grocery/suppliers')->assertRedirect('/login');
        $this->get('/grocery/suppliers/create')->assertRedirect('/login');
    }

    public function test_authorized_user_can_create_edit_map_products_and_export_suppliers(): void
    {
        $ctx = $this->createBusinessContext();

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/suppliers')->assertOk();
        $this->get('/grocery/suppliers/create')->assertOk();

        $this->post('/grocery/suppliers', [
            'name' => 'Bengal Rice Traders',
            'name_bn' => 'বেঙ্গল রাইস ট্রেডার্স',
            'primary_phone' => '01700000001',
            'payment_terms_type' => 'credit',
            'credit_period_days' => 15,
            'credit_limit' => '100000',
            'default_lead_time_days' => 2,
            'primary_contact_name' => 'Karim Uddin',
            'address_line' => 'Badamtoli, Dhaka',
        ])->assertRedirect();

        $supplier = Supplier::firstOrFail();
        $this->assertEquals('SUP-000001', $supplier->supplier_code);
        $this->assertCount(1, $supplier->contacts);
        $this->assertCount(1, $supplier->addresses);
        $this->assertNotNull($supplier->returnPolicy);

        $this->get("/grocery/suppliers/{$supplier->id}")->assertOk();
        $this->get("/grocery/suppliers/{$supplier->id}/edit")->assertOk();

        $this->put("/grocery/suppliers/{$supplier->id}", [
            'name' => 'Bengal Rice Traders Ltd',
            'payment_terms_type' => 'credit',
            'status' => 'active',
        ])->assertRedirect("/grocery/suppliers/{$supplier->id}");

        $this->post("/grocery/suppliers/{$supplier->id}/products", [
            'variant_id' => $ctx['variant']->id,
            'supplier_product_code' => 'BRT-RICE-1',
            'is_preferred' => true,
        ])->assertRedirect("/grocery/suppliers/{$supplier->id}");

        $this->assertCount(1, $supplier->fresh()->products);

        $this->post("/grocery/suppliers/{$supplier->id}/return-policy", [
            'accepts_damaged' => true,
            'supports_replacement' => true,
        ])->assertRedirect("/grocery/suppliers/{$supplier->id}");

        $this->get('/grocery/suppliers/export')->assertOk();
    }
}
