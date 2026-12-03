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
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\RepackingService;
use Tests\TestCase;

class RepackingTest extends TestCase
{
    use RefreshDatabase;

    private function setupRepackingContext(): array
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

        $makeProduct = function (string $name, float $qty) use ($business, $user, $category, $unit, $warehouse) {
            $p = Product::forceCreate([
                'business_id' => $business->id,
                'created_by' => $user->id,
                'category_id' => $category->id,
                'base_unit_id' => $unit->id,
                'code' => 'PRD-' . uniqid(),
                'name' => $name,
                'slug' => strtolower(str_replace(' ', '-', $name)) . '-' . uniqid(),
                'status' => 'active',
            ]);
            $v = ProductVariant::forceCreate([
                'business_id' => $business->id,
                'product_id' => $p->id,
                'base_unit_id' => $unit->id,
                'code' => 'VAR-' . uniqid(),
                'sku' => 'SKU-' . uniqid(),
                'name' => 'Default',
                'status' => 'active',
            ]);
            StockBalance::forceCreate([
                'business_id' => $business->id,
                'warehouse_id' => $warehouse->id,
                'variant_id' => $v->id,
                'base_unit_id' => $unit->id,
                'quantity_on_hand' => $qty,
            ]);
            return [$p, $v];
        };

        return compact('user', 'business', 'warehouse', 'makeProduct');
    }

    public function test_x1_standard_repacking_conserves_quantity_and_allocates_carrying_value(): void
    {
        ['user' => $user, 'business' => $business, 'warehouse' => $warehouse, 'makeProduct' => $makeProduct] = $this->setupRepackingContext();
        [$bulk, $bulkVar] = $makeProduct('Bulk Rice', 100.0);
        [$bag, $bagVar] = $makeProduct('Packaging Bag', 200.0);
        [$fin, $finVar] = $makeProduct('Rice 1kg Packet', 0.0);

        $service = app(RepackingService::class);
        $order = $service->createOrder($business->id, $user->id, [
            'warehouse_id' => $warehouse->id,
            'repack_date' => '2026-12-03',
            'source_lines' => [
                ['product_id' => $bulk->id, 'variant_id' => $bulkVar->id, 'quantity' => 50.0, 'unit_cost' => 60.0],
            ],
            'output_lines' => [
                ['product_id' => $fin->id, 'variant_id' => $finVar->id, 'package_size' => 1.0, 'actual_packets' => 50.0],
            ],
            'packaging_lines' => [
                ['product_id' => $bag->id, 'variant_id' => $bagVar->id, 'consumed_quantity' => 50.0, 'unit_cost' => 3.0],
            ],
            'cost_lines' => [
                ['category' => 'direct_labor', 'description' => 'Sealing & Labor', 'amount' => 100.0, 'is_capitalized' => true],
            ],
        ]);

        $posted = $service->post($order, $user->id);

        $this->assertSame('posted', $posted->status);
        $this->assertEquals(3250.0, (float) $posted->total_finished_value);
        $this->assertEquals(65.0, (float) $posted->outputLines->first()->unit_cost);

        $this->assertEquals(50.0, (float) StockBalance::where('variant_id', $bulkVar->id)->value('quantity_on_hand'));
        $this->assertEquals(150.0, (float) StockBalance::where('variant_id', $bagVar->id)->value('quantity_on_hand'));
        $this->assertEquals(50.0, (float) StockBalance::where('variant_id', $finVar->id)->value('quantity_on_hand'));
    }

    public function test_x2_multiple_outputs_reconcile_total_content(): void
    {
        ['user' => $user, 'business' => $business, 'warehouse' => $warehouse, 'makeProduct' => $makeProduct] = $this->setupRepackingContext();
        [$bulk, $bulkVar] = $makeProduct('Bulk Rice', 100.0);
        [$p500, $v500] = $makeProduct('Rice 500g', 0.0);
        [$p1k, $v1k] = $makeProduct('Rice 1kg', 0.0);
        [$p5k, $v5k] = $makeProduct('Rice 5kg', 0.0);

        $service = app(RepackingService::class);
        $order = $service->createOrder($business->id, $user->id, [
            'warehouse_id' => $warehouse->id,
            'repack_date' => '2026-12-03',
            'source_lines' => [
                ['product_id' => $bulk->id, 'variant_id' => $bulkVar->id, 'quantity' => 50.0, 'unit_cost' => 60.0],
            ],
            'output_lines' => [
                ['product_id' => $p500->id, 'variant_id' => $v500->id, 'package_size' => 0.5, 'actual_packets' => 40.0],
                ['product_id' => $p1k->id, 'variant_id' => $v1k->id, 'package_size' => 1.0, 'actual_packets' => 20.0],
                ['product_id' => $p5k->id, 'variant_id' => $v5k->id, 'package_size' => 5.0, 'actual_packets' => 2.0],
            ],
        ]);

        $posted = $service->post($order, $user->id);
        $this->assertEquals(50.0, (float) $posted->total_finished_content);
        $this->assertEquals(3000.0, (float) $posted->total_finished_value);
    }

    public function test_x3_and_x4_reusable_remainder_and_abnormal_waste_reconcile(): void
    {
        ['user' => $user, 'business' => $business, 'warehouse' => $warehouse, 'makeProduct' => $makeProduct] = $this->setupRepackingContext();
        [$bulk, $bulkVar] = $makeProduct('Bulk Rice', 50.0);
        [$fin, $finVar] = $makeProduct('Rice 1kg', 0.0);

        $service = app(RepackingService::class);
        $order = $service->createOrder($business->id, $user->id, [
            'warehouse_id' => $warehouse->id,
            'repack_date' => '2026-12-03',
            'source_lines' => [
                ['product_id' => $bulk->id, 'variant_id' => $bulkVar->id, 'quantity' => 50.0, 'reusable_remainder' => 1.0, 'abnormal_waste' => 1.0, 'unit_cost' => 60.0],
            ],
            'output_lines' => [
                ['product_id' => $fin->id, 'variant_id' => $finVar->id, 'package_size' => 1.0, 'actual_packets' => 48.0],
            ],
        ]);

        $posted = $service->post($order, $user->id);
        $this->assertEquals(2880.0, (float) $posted->total_finished_value);
        $this->assertEquals(60.0, (float) $posted->total_waste_loss);
        // 50 - (50 - 1 remainder) = 1 kg remaining in source
        $this->assertEquals(1.0, (float) StockBalance::where('variant_id', $bulkVar->id)->value('quantity_on_hand'));
    }

    public function test_rejects_invalid_material_balance_and_renders_create_page(): void
    {
        ['user' => $user, 'business' => $business, 'warehouse' => $warehouse, 'makeProduct' => $makeProduct] = $this->setupRepackingContext();
        [$bulk, $bulkVar] = $makeProduct('Bulk Rice', 50.0);
        [$fin, $finVar] = $makeProduct('Rice 1kg', 0.0);

        $this->actingAs($user)->get('/grocery/repacking/create')->assertOk();

        $service = app(RepackingService::class);
        $order = $service->createOrder($business->id, $user->id, [
            'warehouse_id' => $warehouse->id,
            'repack_date' => '2026-12-03',
            'source_lines' => [
                ['product_id' => $bulk->id, 'variant_id' => $bulkVar->id, 'quantity' => 50.0, 'unit_cost' => 60.0],
            ],
            'output_lines' => [
                ['product_id' => $fin->id, 'variant_id' => $finVar->id, 'package_size' => 1.0, 'actual_packets' => 40.0],
            ],
        ]);

        $this->expectException(ValidationException::class);
        $service->post($order, $user->id);
    }
}
