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
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockInTransitCustody;
use Modules\Grocery\Models\StockTransfer;
use Modules\Grocery\Models\StockTransferDiscrepancy;
use Modules\Grocery\Models\StockTransferDispatch;
use Modules\Grocery\Models\StockTransferReceipt;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class StockTransferDispatchReceivingTest extends TestCase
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

        $shop1 = Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-' . uniqid(),
            'code' => 'MAIN',
            'status' => 'active',
        ]);
        $shop2 = Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'name' => 'Banani Branch',
            'slug' => 'banani-shop-' . uniqid(),
            'code' => 'BAN',
            'status' => 'active',
        ]);

        $wh1 = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop1->id,
            'created_by' => $owner->id,
            'name' => 'Central Warehouse',
            'code' => 'WH-01',
            'status' => 'active',
        ]);
        $wh2 = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop2->id,
            'created_by' => $owner->id,
            'name' => 'Banani Warehouse',
            'code' => 'WH-02',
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
            'warehouse_id' => $wh1->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => 100,
        ]);

        // Create & approve transfer for 60 units
        $this->actingAs($owner)->post('/grocery/stock-transfers', [
            'source_warehouse_id' => $wh1->id,
            'destination_warehouse_id' => $wh2->id,
            'requested_date' => now()->toDateString(),
            'items' => [
                ['variant_id' => $variant->id, 'requested_quantity' => 60],
            ],
        ])->assertRedirect();

        $transfer = StockTransfer::firstOrFail();
        $this->actingAs($owner)->post("/grocery/stock-transfers/{$transfer->id}/submit")->assertOk();
        $this->actingAs($owner)->post("/grocery/stock-transfers/{$transfer->id}/approve")->assertOk();

        return compact('owner', 'business', 'wh1', 'wh2', 'variant', 'transfer');
    }

    public function test_partial_dispatch_in_transit_partial_receiving_discrepancy_and_pdfs(): void
    {
        $env = $this->seedEnvironment();
        $owner = $env['owner'];
        $transfer = $env['transfer'];
        $transferItem = $transfer->items()->firstOrFail();

        // 1. In-Transit page loads
        $this->actingAs($owner)->get('/grocery/in-transit-stock')->assertOk();

        // 2. Partial Dispatch: 40 of 60
        $dispRes = $this->actingAs($owner)->postJson("/grocery/stock-transfers/{$transfer->id}/dispatch", [
            'idempotency_key' => 'disp-1',
            'transport_method' => 'Covered Van',
            'vehicle_reference' => 'DHAKA-METRO-1122',
            'items' => [
                ['stock_transfer_item_id' => $transferItem->id, 'dispatched_quantity' => 40],
            ],
        ])->assertOk();

        $dispatchId = $dispRes->json('dispatch.id');
        $this->assertEquals(60, (float) StockBalance::where('warehouse_id', $env['wh1']->id)->value('quantity_on_hand'));
        $this->assertEquals('partially_dispatched', $transfer->fresh()->physical_status);

        // Idempotent retry returns same dispatch without double-deducting
        $this->actingAs($owner)->postJson("/grocery/stock-transfers/{$transfer->id}/dispatch", [
            'idempotency_key' => 'disp-1',
            'items' => [
                ['stock_transfer_item_id' => $transferItem->id, 'dispatched_quantity' => 40],
            ],
        ])->assertOk();
        $this->assertEquals(60, (float) StockBalance::where('warehouse_id', $env['wh1']->id)->value('quantity_on_hand'));

        // 3. Partial Receiving with saleable (30), damaged (5), missing (5)
        $custody = StockInTransitCustody::where('dispatch_id', $dispatchId)->firstOrFail();
        $recRes = $this->actingAs($owner)->postJson("/grocery/stock-transfer-dispatches/{$dispatchId}/receive", [
            'idempotency_key' => 'rec-1',
            'items' => [
                [
                    'custody_id' => $custody->id,
                    'saleable_quantity' => 30,
                    'damaged_quantity' => 5,
                    'missing_quantity' => 5,
                    'notes' => '5 bags torn, 5 missing',
                ],
            ],
        ])->assertOk();

        $receiptId = $recRes->json('receipt.id');

        // Destination warehouse has ONLY 30 saleable
        $this->assertEquals(30, (float) StockBalance::where('warehouse_id', $env['wh2']->id)->value('quantity_on_hand'));
        // Restricted stock has 5 damaged
        $this->assertEquals(5, (float) RestrictedStockBalance::where('warehouse_id', $env['wh2']->id)->where('condition_type', 'damaged')->value('quantity'));
        // Missing discrepancy created
        $missingDisc = StockTransferDiscrepancy::where('discrepancy_type', 'missing')->firstOrFail();
        $this->assertEquals('awaiting_investigation', $missingDisc->investigation_status);

        // 4. Resolve missing discrepancy as recovered_at_destination
        $this->actingAs($owner)->postJson("/grocery/stock-transfer-discrepancies/{$missingDisc->id}/resolve", [
            'investigation_status' => 'recovered_at_destination',
            'resolution_notes' => 'Found in secondary bay',
        ])->assertOk();

        $this->assertEquals(35, (float) StockBalance::where('warehouse_id', $env['wh2']->id)->value('quantity_on_hand'));

        // 5. PDFs generate cleanly
        $this->actingAs($owner)->get("/grocery/stock-transfer-dispatches/{$dispatchId}/pdf")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->actingAs($owner)->get("/grocery/stock-transfer-receipts/{$receiptId}/pdf")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }
}
