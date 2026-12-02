<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockTransfer;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class StockTransferTest extends TestCase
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

        $category = \Modules\Grocery\Models\Category::forceCreate([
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
            'sku' => 'RICE-5KG-V1-' . uniqid(),
            'name' => '5kg Bag',
        ]);

        StockBalance::forceCreate([
            'business_id' => $business->id,
            'warehouse_id' => $wh1->id,
            'variant_id' => $variant->id,
            'base_unit_id' => $unit->id,
            'quantity_on_hand' => 25,
        ]);

        return compact('owner', 'business', 'shop1', 'shop2', 'wh1', 'wh2', 'unit', 'product', 'variant');
    }

    public function test_stock_transfer_lifecycle_validation_pdf_and_tenant_isolation(): void
    {
        $env = $this->seedEnvironment();
        $owner = $env['owner'];

        // 1. Index & Create pages load
        $this->actingAs($owner)->get('/grocery/stock-transfers')->assertOk();
        $this->actingAs($owner)->get('/grocery/stock-transfers/create')->assertOk();

        // 2. Reject same-location transfer
        $this->actingAs($owner)
            ->post('/grocery/stock-transfers', [
                'source_warehouse_id' => $env['wh1']->id,
                'destination_warehouse_id' => $env['wh1']->id,
                'requested_date' => now()->toDateString(),
                'items' => [
                    ['variant_id' => $env['variant']->id, 'requested_quantity' => 5],
                ],
            ])
            ->assertSessionHasErrors('destination_warehouse_id');

        // 3. Reject cumulative demand exceeding source stock (15 + 15 = 30 > 25)
        $this->actingAs($owner)
            ->post('/grocery/stock-transfers', [
                'source_warehouse_id' => $env['wh1']->id,
                'destination_warehouse_id' => $env['wh2']->id,
                'requested_date' => now()->toDateString(),
                'items' => [
                    ['variant_id' => $env['variant']->id, 'requested_quantity' => 15],
                    ['variant_id' => $env['variant']->id, 'requested_quantity' => 15],
                ],
            ])
            ->assertSessionHasErrors('items');

        // 4. Create valid draft transfer
        $this->actingAs($owner)
            ->post('/grocery/stock-transfers', [
                'source_warehouse_id' => $env['wh1']->id,
                'destination_warehouse_id' => $env['wh2']->id,
                'requested_date' => now()->toDateString(),
                'transfer_reason' => 'Branch replenishment',
                'items' => [
                    ['variant_id' => $env['variant']->id, 'requested_quantity' => 10],
                ],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $transfer = StockTransfer::firstOrFail();
        $this->assertEquals('draft', $transfer->document_status);
        $this->assertEquals(10, (float) $transfer->items()->sum('requested_quantity'));

        // Stock must NOT be mutated by draft/submit/approve
        $this->assertEquals(25, (float) StockBalance::where('warehouse_id', $env['wh1']->id)->value('quantity_on_hand'));

        // 5. Edit & Update draft
        $this->actingAs($owner)->get("/grocery/stock-transfers/{$transfer->id}/edit")->assertOk();
        $this->actingAs($owner)
            ->put("/grocery/stock-transfers/{$transfer->id}", [
                'source_warehouse_id' => $env['wh1']->id,
                'destination_warehouse_id' => $env['wh2']->id,
                'requested_date' => now()->toDateString(),
                'transfer_reason' => 'Updated replenishment',
                'items' => [
                    ['variant_id' => $env['variant']->id, 'requested_quantity' => 8],
                ],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $transfer->refresh();
        $this->assertEquals(8, (float) $transfer->items()->sum('requested_quantity'));

        // 6. Submit & Approve
        $this->actingAs($owner)->post("/grocery/stock-transfers/{$transfer->id}/submit")->assertOk();
        $this->assertEquals('submitted', $transfer->fresh()->document_status);

        $this->actingAs($owner)->post("/grocery/stock-transfers/{$transfer->id}/approve")->assertOk();
        $this->assertEquals('approved', $transfer->fresh()->document_status);

        // Stock still not mutated (G068 handles dispatch)
        $this->assertEquals(25, (float) StockBalance::where('warehouse_id', $env['wh1']->id)->value('quantity_on_hand'));

        // 7. A4 mPDF export
        $pdfRes = $this->actingAs($owner)->get("/grocery/stock-transfers/{$transfer->id}/pdf");
        $pdfRes->assertOk();
        $pdfRes->assertHeader('Content-Type', 'application/pdf');

        // 8. Tenant isolation: another business user cannot access
        $otherUser = User::factory()->create(['email_verified_at' => now()]);
        $otherBiz = Business::create([
            'owner_id' => $otherUser->id,
            'created_by' => $otherUser->id,
            'name' => 'Other Mart',
            'slug' => 'other-mart-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBiz->users()->attach($otherUser->id, ['role' => 'owner', 'status' => 'active']);

        $this->actingAs($otherUser)->get("/grocery/stock-transfers/{$transfer->id}/pdf")->assertNotFound();
        $this->actingAs($otherUser)->post("/grocery/stock-transfers/{$transfer->id}/cancel")->assertNotFound();
    }
}
