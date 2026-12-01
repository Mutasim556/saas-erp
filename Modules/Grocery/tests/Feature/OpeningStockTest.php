<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\OpeningStockStatus;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\OpeningStock;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class OpeningStockTest extends TestCase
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

    public function test_guests_cannot_access_opening_stock_pages(): void
    {
        $this->get('/grocery/opening-stock')->assertRedirect('/login');
        $this->get('/grocery/opening-stock/create')->assertRedirect('/login');
    }

    public function test_authorized_user_can_create_edit_post_and_reverse_opening_stock(): void
    {
        $ctx = $this->createBusinessContext();

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/opening-stock')->assertOk();
        $this->get('/grocery/opening-stock/create')->assertOk();

        $this->post('/grocery/opening-stock', [
            'warehouse_id' => $ctx['warehouse']->id,
            'opening_date' => '2026-12-01',
            'notes' => 'Initial stock',
            'items' => [
                [
                    'variant_id' => $ctx['variant']->id,
                    'quantity' => '250',
                    'opening_unit_cost' => '64',
                ],
            ],
        ])->assertRedirect();

        $doc = OpeningStock::firstOrFail();
        $this->assertEquals(OpeningStockStatus::Draft, $doc->status);
        $this->assertEquals('OS-000001', $doc->reference_number);

        $this->get("/grocery/opening-stock/{$doc->id}")->assertOk();
        $this->get("/grocery/opening-stock/{$doc->id}/edit")->assertOk();

        $this->post("/grocery/opening-stock/{$doc->id}/post", [
            'idempotency_key' => 'test-post-1',
        ])->assertRedirect("/grocery/opening-stock/{$doc->id}");

        $doc->refresh();
        $this->assertEquals(OpeningStockStatus::Posted, $doc->status);

        $balance = StockBalance::where('business_id', $ctx['business']->id)
            ->where('variant_id', $ctx['variant']->id)
            ->where('warehouse_id', $ctx['warehouse']->id)
            ->firstOrFail();
        $this->assertEquals(0, bccomp((string) $balance->quantity_on_hand, '250', 6));

        // Idempotent retry does not double-post
        $this->post("/grocery/opening-stock/{$doc->id}/post", [
            'idempotency_key' => 'test-post-1',
        ])->assertRedirect("/grocery/opening-stock/{$doc->id}");

        $balance->refresh();
        $this->assertEquals(0, bccomp((string) $balance->quantity_on_hand, '250', 6));

        // Export CSV
        $this->get("/grocery/opening-stock/{$doc->id}/export")->assertOk();

        // Reverse posted document
        $this->post("/grocery/opening-stock/{$doc->id}/reverse", [
            'reason' => 'Wrong warehouse',
        ])->assertRedirect("/grocery/opening-stock/{$doc->id}");

        $doc->refresh();
        $this->assertEquals(OpeningStockStatus::Reversed, $doc->status);

        $balance->refresh();
        $this->assertEquals(0, bccomp((string) $balance->quantity_on_hand, '0', 6));
    }
}
