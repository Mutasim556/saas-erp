<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\CurrentStockQueryService;
use Tests\TestCase;

class CurrentStockTest extends TestCase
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

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop',
            'code' => 'SHP-01',
        ]);
        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'created_by' => $user->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-01',
        ]);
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
        $variant1 = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => 'Loose',
            'code' => 'VAR-001',
            'sku' => 'SKU-RICE-1',
            'status' => 'active',
        ]);
        $variant2 = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => '5kg Bag',
            'code' => 'VAR-002',
            'sku' => 'SKU-RICE-5',
            'combination_key' => '5kg',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'unit', 'product', 'variant1', 'variant2');
    }

    public function test_guests_cannot_access_current_stock_pages(): void
    {
        $this->get('/grocery/current-stock')->assertRedirect('/login');
    }

    public function test_current_stock_query_distinguishes_initialized_restricted_and_uninitialized_stock(): void
    {
        $ctx = $this->createBusinessContext();

        StockBalance::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant1']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '100.000000',
        ]);

        // Blocked AND expired batch: must not be deducted twice
        $blockedExpiredBatch = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant1']->id,
            'batch_code' => 'BAT-000001',
            'expiry_date' => now()->subDays(5)->toDateString(),
            'status' => BatchStatus::Blocked,
            'created_by' => $ctx['user']->id,
        ]);

        BatchStockBalance::create([
            'business_id' => $ctx['business']->id,
            'batch_id' => $blockedExpiredBatch->id,
            'variant_id' => $ctx['variant1']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '30.000000',
        ]);

        /** @var CurrentStockQueryService $service */
        $service = app(CurrentStockQueryService::class);
        $result = $service->query($ctx['business']->id);

        $this->assertEquals(2, $result['stats']['total_variants']);
        $this->assertEquals(1, $result['stats']['restricted']);
        $this->assertEquals(1, $result['stats']['not_initialized']);

        $v1Row = $result['items']->firstWhere('variant_id', $ctx['variant1']->id);
        $this->assertEquals(0, bccomp($v1Row['physical_quantity'], '100', 6));
        $this->assertEquals(0, bccomp($v1Row['restricted_quantity'], '30', 6));
        $this->assertEquals(0, bccomp($v1Row['eligible_quantity'], '70', 6));

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/current-stock')->assertOk();
        $this->get("/grocery/current-stock/{$ctx['variant1']->id}")->assertOk();
        $this->get('/grocery/current-stock/export')->assertOk();
    }
}
