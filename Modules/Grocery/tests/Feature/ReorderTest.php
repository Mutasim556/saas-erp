<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ReorderPolicy;
use Modules\Grocery\Models\ReorderRecommendation;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\ReorderService;
use Tests\TestCase;

class ReorderTest extends TestCase
{
    use RefreshDatabase;

    private function setupReorderContext(): array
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
        $whDest = Warehouse::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Dest Warehouse',
            'code' => 'WH-D-' . uniqid(),
            'status' => 'active',
        ]);
        $whSrc = Warehouse::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Source Warehouse',
            'code' => 'WH-S-' . uniqid(),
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
            'name' => 'Miniket Rice',
            'slug' => 'miniket-rice-' . uniqid(),
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'code' => 'VAR-' . uniqid(),
            'sku' => 'SKU-' . uniqid(),
            'name' => 'Bulk',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'whDest', 'whSrc', 'unit', 'product', 'variant');
    }

    public function test_w1_w2_w6_demand_rop_and_purchase_multiple_calculations(): void
    {
        $service = app(ReorderService::class);

        $daily = $service->calculateNetDailyDemand(330.0, 30.0, 30);
        $this->assertEquals(10.0, $daily);

        $rop = $service->calculateReorderPoint($daily, 4, 20.0);
        $this->assertEquals(60.0, $rop);

        $ordered = $service->roundToPurchaseMultiple(110.0, 25.0, 25.0);
        $this->assertEquals(125.0, $ordered);
    }

    public function test_w5_and_w10_transfer_before_purchase_and_restricted_stock_exclusion(): void
    {
        ['user' => $user, 'business' => $business, 'whDest' => $whDest, 'whSrc' => $whSrc, 'unit' => $unit, 'product' => $product, 'variant' => $variant] = $this->setupReorderContext();

        // Dest: 60 on hand, 20 restricted => 40 eligible
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $whDest->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => 60.0,
        ]);
        RestrictedStockBalance::create([
            'business_id' => $business->id,
            'warehouse_id' => $whDest->id,
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'condition_type' => 'damaged',
            'quantity' => 20.0,
        ]);

        // Source: 160 on hand, protected ROP 100 => 60 transferable surplus
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $whSrc->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => 160.0,
        ]);

        ReorderPolicy::create([
            'business_id' => $business->id,
            'warehouse_id' => $whDest->id,
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'strategy' => 'fixed_threshold',
            'reorder_point' => 60.0,
            'target_stock' => 200.0,
            'min_order_qty' => 1.0,
            'order_multiple' => 1.0,
            'created_by' => $user->id,
        ]);
        ReorderPolicy::create([
            'business_id' => $business->id,
            'warehouse_id' => $whSrc->id,
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'strategy' => 'fixed_threshold',
            'reorder_point' => 100.0,
            'target_stock' => 160.0,
            'created_by' => $user->id,
        ]);

        $service = app(ReorderService::class);
        $service->evaluatePolicies($business->id);

        $rec = ReorderRecommendation::where('warehouse_id', $whDest->id)->where('variant_id', $variant->id)->first();
        $this->assertEquals(40.0, (float) $rec->available_stock);
        $this->assertEquals(60.0, (float) $rec->suggested_transfer_qty);
        $this->assertEquals(100.0, (float) $rec->suggested_purchase_qty);
    }

    public function test_w11_idempotent_document_generation_and_pages_render(): void
    {
        ['user' => $user, 'business' => $business, 'whDest' => $whDest, 'product' => $product, 'variant' => $variant] = $this->setupReorderContext();

        $this->actingAs($user)->get('/grocery/reorder-management')->assertOk();
        $this->actingAs($user)->get('/grocery/reorder-management/create')->assertOk();
        $this->actingAs($user)->get('/grocery/reorder-management/reports')->assertOk();

        $service = app(ReorderService::class);
        $plan = $service->createPlan($business->id, $user->id, [
            'warehouse_id' => $whDest->id,
            'items' => [
                ['product_id' => $product->id, 'variant_id' => $variant->id, 'purchase_qty' => 50.0, 'estimated_unit_cost' => 60.0],
            ],
        ]);
        $approved = $service->approvePlan($plan, $user->id);
        $gen1 = $service->generateDocuments($approved);
        $gen2 = $service->generateDocuments($gen1);

        $this->assertSame('documents_generated', $gen2->status);
    }
}
