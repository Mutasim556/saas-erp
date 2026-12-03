<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class DamagedStockTest extends TestCase
{
    use RefreshDatabase;

    public function test_end_to_end_quarantine_recovery_supplier_return_and_write_off(): void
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
        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'shop_id' => $shop->id,
            'name' => 'Main Warehouse',
            'code' => 'WH1',
            'status' => 'active',
        ]);
        $unit = Unit::create(['business_id' => $business->id, 'name' => 'Packet', 'short_name' => 'pkt', 'code' => 'PKT', 'symbol' => 'pkt', 'is_base_unit' => true]);
        $cat = Category::forceCreate(['business_id' => $business->id, 'created_by' => $owner->id, 'name' => 'Snacks', 'code' => 'CAT-' . uniqid(), 'slug' => 'snacks-' . uniqid()]);
        $brand = Brand::forceCreate(['business_id' => $business->id, 'created_by' => $owner->id, 'name' => 'Pran', 'code' => 'BRD-' . uniqid(), 'slug' => 'pran-' . uniqid()]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'category_id' => $cat->id,
            'brand_id' => $brand->id,
            'base_unit_id' => $unit->id,
            'name' => 'Biscuit Pack',
            'code' => 'PRD-' . uniqid(),
            'slug' => 'biscuit-' . uniqid(),
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => 'Default',
            'code' => 'VAR-' . uniqid(),
            'sku' => 'BIS-001',
            'is_default' => true,
        ]);

        // Initial stock: 100 packets @ 20.00
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $warehouse->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => '100.000000',
        ]);

        // Step 1: Report 10 damaged packets (draft) -> no stock change
        $draft = $this->actingAs($owner)->postJson('/grocery/damaged-stock', [
            'warehouse_id' => $warehouse->id,
            'lines' => [[
                'variant_id' => $variant->id,
                'entered_quantity' => 10,
                'unit_cost' => 20.00,
                'severity' => 'moderate',
            ]],
        ]);
        $draft->assertCreated();
        $reportId = $draft->json('report.id');
        $lineId = $draft->json('report.lines.0.id');
        $this->assertEquals(100.0, (float) StockBalance::first()->quantity_on_hand);

        // Step 2: Quarantine 10 packets -> Saleable 90, Restricted 10, Total Physical 100
        $this->actingAs($owner)->postJson("/grocery/damaged-stock/{$reportId}/quarantine")->assertOk();
        $bal = StockBalance::first();
        $res = RestrictedStockBalance::first();
        $this->assertEquals(90.0, (float) $bal->quantity_on_hand);
        $this->assertEquals(10.0, (float) $res->quantity);
        $this->assertEquals(100.0, (float) $bal->quantity_on_hand + (float) $res->quantity);

        // Step 3: Recover 4 packets -> Saleable 94, Restricted 6, Total Physical 100
        $this->actingAs($owner)->postJson("/grocery/damaged-stock/{$reportId}/recover", ['line_id' => $lineId, 'quantity' => 4])->assertOk();
        $bal->refresh();
        $res->refresh();
        $this->assertEquals(94.0, (float) $bal->quantity_on_hand);
        $this->assertEquals(6.0, (float) $res->quantity);
        $this->assertEquals(100.0, (float) $bal->quantity_on_hand + (float) $res->quantity);

        // Step 4: Return 3 packets to supplier -> Saleable 94, Restricted 3, Total Physical 97
        $this->actingAs($owner)->postJson("/grocery/damaged-stock/{$reportId}/return-supplier", ['line_id' => $lineId, 'quantity' => 3])->assertOk();
        $bal->refresh();
        $res->refresh();
        $this->assertEquals(94.0, (float) $bal->quantity_on_hand);
        $this->assertEquals(3.0, (float) $res->quantity);
        $this->assertEquals(97.0, (float) $bal->quantity_on_hand + (float) $res->quantity);

        // Step 5: Write off remaining 3 packets -> Saleable 94, Restricted 0, Total Physical 94, Loss = 60.00
        $wo = $this->actingAs($owner)->postJson("/grocery/damaged-stock/{$reportId}/write-off", ['line_id' => $lineId, 'quantity' => 3]);
        $wo->assertOk();
        $bal->refresh();
        $res->refresh();
        $this->assertEquals(94.0, (float) $bal->quantity_on_hand);
        $this->assertEquals(0.0, (float) $res->quantity);
        $this->assertEquals(94.0, (float) $bal->quantity_on_hand + (float) $res->quantity);
        $this->assertEquals(0.0, (float) RestrictedStockBalance::first()->quantity);
        $this->assertEquals(60.0, (float) $wo->json('report.total_written_off_value'));
        $this->assertEquals('closed', $wo->json('report.document_status'));
    }
}
