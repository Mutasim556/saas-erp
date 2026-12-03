<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\WastageService;
use Tests\TestCase;

class WastageTest extends TestCase
{
    use RefreshDatabase;

    private function setupWastageContext(float $qty = 100.0, float $cost = 60.0): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Dhaka Fresh Mart ' . uniqid(),
            'slug' => 'dhaka-fresh-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);
        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-' . uniqid(),
            'status' => 'active',
        ]);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'code' => 'CAT-' . uniqid(),
            'name' => 'Grains',
            'slug' => 'grains-' . uniqid(),
        ]);
        $unit = Unit::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'code' => 'KG-' . uniqid(),
            'name' => 'Kilogram',
            'short_name' => 'kg',
        ]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'code' => 'PRD-' . uniqid(),
            'name' => 'Test Rice',
            'slug' => 'test-rice-' . uniqid(),
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'code' => 'VAR-' . uniqid(),
            'sku' => 'SKU-' . uniqid(),
            'name' => 'Default',
            'status' => 'active',
        ]);
        $balance = StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $warehouse->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => $qty,
        ]);

        return compact('user', 'business', 'warehouse', 'product', 'variant', 'balance');
    }

    public function test_s1_deducts_confirmed_physical_loss_and_calculates_acquisition_cost_loss(): void
    {
        ['user' => $user, 'business' => $business, 'warehouse' => $warehouse, 'product' => $product, 'variant' => $variant] = $this->setupWastageContext(100.0, 60.0);

        $service = app(WastageService::class);
        $report = $service->createReport($business->id, $user->id, [
            'warehouse_id' => $warehouse->id,
            'waste_mode' => 'confirmed_physical_loss',
            'report_date' => '2026-12-03',
            'lines' => [
                ['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 2.5, 'unit_cost' => 60.0],
            ],
        ]);

        $posted = $service->post($report, $user->id);

        $this->assertSame('posted', $posted->status);
        $this->assertEquals(150.0, (float) $posted->total_loss_value);

        $balance = StockBalance::where('warehouse_id', $warehouse->id)->where('variant_id', $variant->id)->first();
        $this->assertEquals(97.5, (float) $balance->quantity_on_hand);
    }

    public function test_s2_restricts_existing_physical_waste_and_supports_partial_recovery_and_disposal(): void
    {
        ['user' => $user, 'business' => $business, 'warehouse' => $warehouse, 'product' => $product, 'variant' => $variant] = $this->setupWastageContext(100.0, 30.0);

        $service = app(WastageService::class);
        $report = $service->createReport($business->id, $user->id, [
            'warehouse_id' => $warehouse->id,
            'waste_mode' => 'existing_physical_waste',
            'report_date' => '2026-12-03',
            'lines' => [
                ['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 15.0, 'unit_cost' => 30.0],
            ],
        ]);

        $posted = $service->post($report, $user->id);
        $lineId = $posted->lines->first()->id;

        $balance = StockBalance::where('warehouse_id', $warehouse->id)->where('variant_id', $variant->id)->first();
        $restricted = RestrictedStockBalance::where('warehouse_id', $warehouse->id)
            ->where('variant_id', $variant->id)
            ->where('condition_type', 'wastage')
            ->first();
        $this->assertEquals(85.0, (float) $balance->quantity_on_hand);
        $this->assertEquals(15.0, (float) $restricted->quantity);

        $service->resolveLine($posted, $lineId, $user->id, 5.0, 5.0);
        $balance->refresh();
        $restricted->refresh();
        $this->assertEquals(90.0, (float) $balance->quantity_on_hand);
        $this->assertEquals(5.0, (float) $restricted->quantity);

        $final = $service->resolveLine($posted, $lineId, $user->id, 0.0, 5.0);
        $restricted->refresh();
        $this->assertEquals(0.0, (float) $restricted->quantity);
        $this->assertEquals(300.0, (float) $final->total_loss_value);
    }

    public function test_s3_prevents_double_deduction_of_already_restricted_stock(): void
    {
        ['user' => $user, 'business' => $business, 'warehouse' => $warehouse, 'product' => $product, 'variant' => $variant] = $this->setupWastageContext(5.0, 50.0);

        RestrictedStockBalance::create([
            'business_id' => $business->id,
            'warehouse_id' => $warehouse->id,
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'condition_type' => 'damaged',
            'quantity' => 10.0,
            'unit_cost' => 50.0,
        ]);

        $service = app(WastageService::class);
        $report = $service->createReport($business->id, $user->id, [
            'warehouse_id' => $warehouse->id,
            'waste_mode' => 'confirmed_physical_loss',
            'report_date' => '2026-12-03',
            'lines' => [
                ['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 8.0],
            ],
        ]);

        $this->expectException(ValidationException::class);
        $service->post($report, $user->id);
    }

    public function test_enforces_tenant_isolation_on_wastage_endpoints(): void
    {
        ['user' => $user1, 'business' => $b1, 'warehouse' => $wh1, 'product' => $p1, 'variant' => $v1] = $this->setupWastageContext(50.0, 20.0);
        ['user' => $user2] = $this->setupWastageContext(50.0, 20.0);

        $service = app(WastageService::class);
        $report = $service->createReport($b1->id, $user1->id, [
            'warehouse_id' => $wh1->id,
            'waste_mode' => 'confirmed_physical_loss',
            'report_date' => '2026-12-03',
            'lines' => [
                ['product_id' => $p1->id, 'variant_id' => $v1->id, 'quantity' => 2.0],
            ],
        ]);

        $this->actingAs($user2)
            ->getJson("/grocery/wastage/{$report->id}")
            ->assertNotFound();
    }

    public function test_create_page_renders_without_sql_errors(): void
    {
        ['user' => $user] = $this->setupWastageContext(50.0, 20.0);

        $this->actingAs($user)
            ->get('/grocery/wastage/create')
            ->assertOk();
    }
}
