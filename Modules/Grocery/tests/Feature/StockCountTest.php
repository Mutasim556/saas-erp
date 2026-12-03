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
use Modules\Grocery\Models\StockAdjustment;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockCount;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class StockCountTest extends TestCase
{
    use RefreshDatabase;

    private function seedEnvironment(): array
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Dhaka Fresh Mart',
            'slug' => 'dhaka-fresh-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-' . uniqid(),
            'code' => 'MAIN',
            'status' => 'active',
        ]);

        $wh = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'created_by' => $owner->id,
            'name' => 'Central Warehouse',
            'code' => 'WH-01',
            'status' => 'active',
        ]);

        $unit = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Piece',
            'code' => 'PCS',
            'short_name' => 'pcs',
            'allow_decimal' => false,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'name' => 'Grains',
            'code' => 'GRN-' . uniqid(),
            'slug' => 'grains-' . uniqid(),
        ]);

        $product = Product::forceCreate([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'created_by' => $owner->id,
            'name' => 'Miniket Rice 5kg',
            'code' => 'PRD-' . uniqid(),
            'slug' => 'miniket-rice-' . uniqid(),
        ]);

        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'code' => 'VAR-' . uniqid(),
            'sku' => 'RICE-5KG-' . uniqid(),
            'name' => '5kg Bag',
        ]);

        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $wh->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => 100,
        ]);

        return compact('owner', 'business', 'wh', 'variant');
    }

    public function test_stock_count_blind_recount_adjustment_generation_and_pdf(): void
    {
        $env = $this->seedEnvironment();
        $owner = $env['owner'];

        $this->actingAs($owner)->get('/grocery/stock-counts')->assertOk();
        $this->actingAs($owner)->get('/grocery/stock-counts/create')->assertOk();

        // 1. Create blind count
        $this->actingAs($owner)->post('/grocery/stock-counts', [
            'title' => 'Monthly Blind Audit',
            'warehouse_id' => $env['wh']->id,
            'count_method' => 'full_warehouse',
            'movement_policy' => 'movement_aware',
            'is_blind' => true,
            'scheduled_date' => now()->toDateString(),
        ])->assertRedirect();

        $count = StockCount::firstOrFail();
        $this->assertEquals('draft', $count->document_status);

        // 2. Start count -> captures snapshot 100
        $this->actingAs($owner)->postJson("/grocery/stock-counts/{$count->id}/start")->assertOk();
        $item = $count->items()->firstOrFail();
        $this->assertEquals(100, (float) $item->expected_quantity_snapshot);

        // 3. Record count: 95 (-5 discrepancy)
        $this->actingAs($owner)->postJson("/grocery/stock-counts/{$count->id}/record", [
            'items' => [
                ['item_id' => $item->id, 'counted_quantity' => 95],
            ],
        ])->assertOk();

        $this->assertEquals('pending_review', $count->fresh()->document_status);
        $this->assertEquals(-5, (float) $item->fresh()->discrepancy_quantity);

        // 4. Request recount & record 97 (-3 discrepancy)
        $this->actingAs($owner)->postJson("/grocery/stock-counts/{$count->id}/recount", [
            'item_id' => $item->id,
            'reason' => 'Verify 5-bag shortage',
        ])->assertOk();
        $this->assertEquals('recount_required', $count->fresh()->document_status);

        $this->actingAs($owner)->postJson("/grocery/stock-counts/{$count->id}/record", [
            'items' => [
                ['item_id' => $item->id, 'counted_quantity' => 97],
            ],
        ])->assertOk();
        $this->assertEquals(2, $item->attempts()->count());

        // 5. Approve & Generate G069 Adjustment
        $adjRes = $this->actingAs($owner)->postJson("/grocery/stock-counts/{$count->id}/approve-adjustment")->assertOk();
        $adjId = $adjRes->json('adjustment.id');
        $this->assertNotNull($adjId);

        // Stock must NOT be mutated until G069 adjustment is posted
        $this->assertEquals(100, (float) StockBalance::where('warehouse_id', $env['wh']->id)->value('quantity_on_hand'));

        // Post G069 adjustment
        $adj = StockAdjustment::findOrFail($adjId);
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/submit")->assertOk();
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/approve")->assertOk();
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/post")->assertOk();

        $this->assertEquals(97, (float) StockBalance::where('warehouse_id', $env['wh']->id)->value('quantity_on_hand'));

        // 6. Complete count
        $this->actingAs($owner)->postJson("/grocery/stock-counts/{$count->id}/complete")->assertOk();
        $this->assertEquals('completed', $count->fresh()->document_status);

        // 7. PDF generation
        $this->actingAs($owner)->get("/grocery/stock-counts/{$count->id}/pdf")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }
}
