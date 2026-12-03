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
use Modules\Grocery\Services\ExpiryWriteOffService;
use Tests\TestCase;

class ExpiryWriteOffTest extends TestCase
{
    use RefreshDatabase;

    public function test_expired_stock_restriction_supplier_return_and_partial_full_write_off(): void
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

        // Initial stock: 100 packets @ 20.00 = 2000.00
        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $warehouse->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => '100.000000',
        ]);

        // Step 1: 20 packets expire -> Saleable 80, Restricted 20, Total Physical 100
        app(ExpiryWriteOffService::class)->restrictExpired($business->id, $warehouse->id, $variant->id, 20, 20.00);
        $bal = StockBalance::first();
        $res = RestrictedStockBalance::first();
        $this->assertEquals(80.0, (float) $bal->quantity_on_hand);
        $this->assertEquals(20.0, (float) $res->quantity);

        // Step 2: Create draft write-off request -> no stock change
        $draft = $this->actingAs($owner)->postJson('/grocery/expiry-write-offs', [
            'warehouse_id' => $warehouse->id,
            'lines' => [[
                'variant_id' => $variant->id,
                'entered_quantity' => 20,
                'unit_cost' => 20.00,
            ]],
        ]);
        $draft->assertCreated();
        $ewoId = $draft->json('write_off.id');
        $lineId = $draft->json('write_off.lines.0.id');

        // Approve
        $this->actingAs($owner)->postJson("/grocery/expiry-write-offs/{$ewoId}/approve")->assertOk();

        // Step 3: Return 5 expired packets to supplier -> Saleable 80, Restricted 15, Total Physical 95
        $this->actingAs($owner)->postJson("/grocery/expiry-write-offs/{$ewoId}/return-supplier", ['line_id' => $lineId, 'quantity' => 5])->assertOk();
        $res->refresh();
        $this->assertEquals(15.0, (float) $res->quantity);

        // Step 4: Post write-off of 10 packets -> Restricted 5, Loss 200.00
        $p1 = $this->actingAs($owner)->postJson("/grocery/expiry-write-offs/{$ewoId}/post", ['line_id' => $lineId, 'quantity' => 10]);
        $p1->assertOk();
        $res->refresh();
        $this->assertEquals(5.0, (float) $res->quantity);
        $this->assertEquals(200.0, (float) $p1->json('write_off.total_posted_loss'));

        // Step 5: Post remaining 5 packets -> Restricted 0, Total Loss 300.00, Document Posted
        $p2 = $this->actingAs($owner)->postJson("/grocery/expiry-write-offs/{$ewoId}/post", ['line_id' => $lineId, 'quantity' => 5]);
        $p2->assertOk();
        $res->refresh();
        $this->assertEquals(0.0, (float) $res->quantity);
        $this->assertEquals(300.0, (float) $p2->json('write_off.total_posted_loss'));
        $this->assertEquals('posted', $p2->json('write_off.document_status'));
    }
}
