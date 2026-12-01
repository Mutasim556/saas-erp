<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockAlert;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockPolicy;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\LowStockMonitoringService;
use Tests\TestCase;

class LowStockTest extends TestCase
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
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => 'Loose',
            'code' => 'VAR-001',
            'sku' => 'SKU-RICE-1',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'unit', 'product', 'variant');
    }

    public function test_guests_cannot_access_low_stock_pages(): void
    {
        $this->get('/grocery/low-stock')->assertRedirect('/login');
    }

    public function test_low_stock_monitoring_creates_deduplicates_acknowledges_and_resolves_alerts(): void
    {
        $ctx = $this->createBusinessContext();

        $balance = StockBalance::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '35.000000',
        ]);

        StockPolicy::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'scope_type' => 'business',
            'safety_stock' => '25.000000',
            'minimum_stock' => '60.000000',
            'reorder_point' => '150.000000',
            'target_stock' => '250.000000',
            'created_by' => $ctx['user']->id,
        ]);

        /** @var LowStockMonitoringService $service */
        $service = app(LowStockMonitoringService::class);
        $res1 = $service->evaluateBusiness($ctx['business']);
        $this->assertEquals(1, $res1['created']);

        $alert = StockAlert::firstOrFail();
        $this->assertEquals('low_stock', $alert->severity);
        $this->assertEquals(0, bccomp($alert->recommended_quantity, '215', 6));

        // Deduplication on repeat evaluation
        $res2 = $service->evaluateBusiness($ctx['business']);
        $this->assertEquals(0, $res2['created']);
        $this->assertEquals(1, $res2['updated']);

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/low-stock')->assertOk();
        $this->post("/grocery/low-stock/alerts/{$alert->id}/acknowledge")->assertRedirect('/grocery/low-stock');
        $this->get('/grocery/low-stock/export')->assertOk();

        // Recovery above reorder point resolves alert
        $balance->update(['quantity_on_hand' => '200.000000']);
        $res3 = $service->evaluateBusiness($ctx['business']);
        $this->assertEquals(1, $res3['resolved']);

        $alert->refresh();
        $this->assertEquals('resolved', $alert->status);
    }
}
