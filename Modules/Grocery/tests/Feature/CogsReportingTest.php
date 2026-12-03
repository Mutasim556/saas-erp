<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\CogsReportingService;
use Tests\TestCase;

class CogsReportingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_cogs_routes(): void
    {
        $this->get('/grocery/cogs')->assertRedirect('/login');
        $this->get('/grocery/cogs/ledger')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_cogs_workspace_and_pdf(): void
    {
        $owner = User::factory()->create();
        $business = Business::create([
            'name' => 'Test Mart',
            'slug' => 'test-mart',
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'status' => 'active',
        ]);
        $owner->businesses()->attach($business->id, [
            'role' => 'owner',
            'status' => 'active',
        ]);

        $wh = Warehouse::forceCreate([
            'business_id' => $business->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-01',
            'type' => 'sales_floor',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $unit = Unit::create([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'short_name' => 'kg',
            'code' => 'KG',
            'unit_type' => 'weight',
            'status' => 'active',
        ]);
        $category = \Modules\Grocery\Models\Category::forceCreate([
            'business_id' => $business->id,
            'name' => 'Grains',
            'code' => 'CAT-001',
            'slug' => 'grains',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);
        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'name' => 'Miniket Rice',
            'code' => 'PRD-001',
            'slug' => 'miniket-rice',
            'product_type' => 'packaged',
            'product_structure' => \Modules\Grocery\Enums\ProductStructure::cases()[0]->value,
            'base_unit_id' => $unit->id,
            'status' => 'active',
        ]);
        $variant = ProductVariant::create([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'code' => 'VAR-000001',
            'sku' => 'SKU-000001',
            'name' => 'Miniket Rice',
            'base_unit_id' => $unit->id,
            'status' => 'active',
        ]);

        $movement = \Modules\Grocery\Models\StockMovement::forceCreate([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $wh->id,
            'unit_id' => $unit->id,
            'base_unit_id' => $unit->id,
            'movement_type' => 'opening_stock',
            'direction' => 'in',
            'source_type' => 'opening_stock',
            'source_id' => 1,
            'idempotency_key' => 'test-cogs-opening-1',
            'quantity' => '100.000000',
            'base_quantity' => '100.000000',
            'conversion_numerator' => '1',
            'conversion_denominator' => '1',
            'occurred_at' => now(),
            'created_by' => $owner->id,
        ]);

        InventoryCostLayer::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $wh->id,
            'stock_movement_id' => $movement->id,
            'source_type' => 'opening_stock',
            'source_id' => 1,
            'idempotency_key' => 'test-cogs-opening-1',
            'original_quantity' => '100.000000',
            'remaining_quantity' => '100.000000',
            'unit_cost' => '60.000000',
            'original_value' => '6000.00',
            'remaining_value' => '6000.00',
            'is_cost_known' => true,
            'acquired_at' => now(),
        ]);

        $this->actingAs($owner)->get('/grocery/cogs')->assertOk();
        $this->actingAs($owner)->get('/grocery/cogs/ledger')->assertOk();
        $this->actingAs($owner)->get('/grocery/cogs/product-cost-history')->assertOk();
        $this->actingAs($owner)->get('/grocery/cogs/cost-layers')->assertOk();
        $this->actingAs($owner)->get('/grocery/cogs/returns')->assertOk();
        $this->actingAs($owner)->get('/grocery/cogs/reconciliation')->assertOk();
        $this->actingAs($owner)->get('/grocery/cogs/settings')->assertOk();
        $this->actingAs($owner)->get('/grocery/cogs/pdf')->assertOk();

        $service = app(CogsReportingService::class);
        $dash = $service->dashboard($business->id, []);
        $this->assertEqualsWithDelta(6000.00, (float) $dash['kpis']['inventory_carrying_value'], 0.01);
        $this->assertNull($dash['kpis']['cost_coverage_pct']);
    }
}
