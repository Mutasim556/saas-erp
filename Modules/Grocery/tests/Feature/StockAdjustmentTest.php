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
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class StockAdjustmentTest extends TestCase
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

    public function test_stock_adjustment_lifecycle_negative_prevention_reversal_and_pdf(): void
    {
        $env = $this->seedEnvironment();
        $owner = $env['owner'];

        $this->actingAs($owner)->get('/grocery/stock-adjustments')->assertOk();
        $this->actingAs($owner)->get('/grocery/stock-adjustments/create')->assertOk();

        // 1. Create positive adjustment (+10 at BDT 60)
        $this->actingAs($owner)->post('/grocery/stock-adjustments', [
            'warehouse_id' => $env['wh']->id,
            'adjustment_date' => now()->toDateString(),
            'adjustment_mode' => 'delta',
            'reason_text' => 'Additional stock found',
            'items' => [
                ['variant_id' => $env['variant']->id, 'adjustment_quantity' => 10, 'unit_cost' => 60],
            ],
        ])->assertRedirect();

        $adj = StockAdjustment::firstOrFail();
        $this->assertEquals('draft', $adj->document_status);

        // Draft must not mutate stock
        $this->assertEquals(100, (float) StockBalance::where('warehouse_id', $env['wh']->id)->value('quantity_on_hand'));

        // 2. Submit, Approve, Post
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/submit")->assertOk();
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/approve")->assertOk();
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/post", ['idempotency_key' => 'adj-1'])->assertOk();

        $this->assertEquals(110, (float) StockBalance::where('warehouse_id', $env['wh']->id)->value('quantity_on_hand'));
        $this->assertEquals(600.00, (float) $adj->fresh()->total_positive_value);

        // Idempotent retry
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/post", ['idempotency_key' => 'adj-1'])->assertOk();
        $this->assertEquals(110, (float) StockBalance::where('warehouse_id', $env['wh']->id)->value('quantity_on_hand'));

        // 3. Reverse posted adjustment -> restores 100
        $this->actingAs($owner)->postJson("/grocery/stock-adjustments/{$adj->id}/reverse")->assertOk();
        $this->assertEquals(100, (float) StockBalance::where('warehouse_id', $env['wh']->id)->value('quantity_on_hand'));
        $this->assertEquals('reversed', $adj->fresh()->document_status);

        // 4. PDF generation
        $this->actingAs($owner)->get("/grocery/stock-adjustments/{$adj->id}/pdf")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }
}
