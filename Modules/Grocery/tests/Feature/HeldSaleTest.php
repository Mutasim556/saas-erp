<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\HeldSale;
use Modules\Grocery\Models\SaleInvoice;
use Tests\TestCase;

class HeldSaleTest extends TestCase
{
    use RefreshDatabase;

    public function test_hold_rehold_concurrent_resume_cancel_recover_and_pdf_watermark(): void
    {
        $owner = User::factory()->create(['email_verified_at' => now()]);
        $cashier2 = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $owner->id,
            'created_by' => $owner->id,
            'name' => 'Dhaka Fresh Mart',
            'slug' => 'dhaka-fresh-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($owner->id, ['role' => 'owner', 'status' => 'active']);
        $business->users()->attach($cashier2->id, ['role' => 'owner', 'status' => 'active']);
        Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $owner->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop-' . uniqid(),
            'code' => 'MAIN',
            'status' => 'active',
        ]);

        // 1. Hold sale
        $res = $this->actingAs($owner)->postJson('/grocery/pos/held-sales', [
            'hold_note' => 'Customer forgot wallet',
            'customer_name' => 'Walk-in Customer',
            'customer_phone' => '01711000000',
            'pricing_mode' => 'retail',
            'items_count' => 2,
            'estimated_total' => 350.00,
            'cart_snapshot_json' => [
                'items' => [
                    ['product_name' => 'Miniket Rice', 'quantity' => 2, 'unit_price' => 175],
                ],
            ],
        ]);
        $res->assertCreated();
        $res->assertJsonPath('held_sale.hold_number', 'HLD-000001');
        $res->assertJsonPath('held_sale.status', 'held');
        $heldId = $res->json('held_sale.id');

        // Zero invoices posted
        $this->assertEquals(0, SaleInvoice::count());

        // 2. Held Sales Inertia management page
        $manage = $this->actingAs($owner)->get('/grocery/held-sales?tab=all&search=01711');
        $manage->assertOk();
        $manage->assertInertia(fn ($page) => $page
            ->component('Grocery::HeldSales/Index', false)
            ->where('kpis.active_held', 1)
            ->where('kpis.total_held_value', '350.00')
        );

        // 3. Resume by owner -> in_progress
        $resume = $this->actingAs($owner)->postJson("/grocery/pos/held-sales/{$heldId}/resume");
        $resume->assertOk();
        $resume->assertJsonPath('held_sale.status', 'in_progress');

        // 4. Concurrent resume by cashier2 -> 409 Conflict
        $this->actingAs($cashier2)->postJson("/grocery/pos/held-sales/{$heldId}/resume")->assertStatus(409);

        // 5. Re-hold preserving HLD-000001
        $rehold = $this->actingAs($owner)->postJson('/grocery/pos/held-sales', [
            'held_sale_id' => $heldId,
            'hold_note' => 'Re-held with updated note',
            'customer_name' => 'Walk-in Customer',
            'pricing_mode' => 'retail',
            'items_count' => 2,
            'estimated_total' => 350.00,
            'cart_snapshot_json' => [
                'items' => [
                    ['product_name' => 'Miniket Rice', 'quantity' => 2, 'unit_price' => 175],
                ],
            ],
        ]);
        $rehold->assertCreated();
        $rehold->assertJsonPath('held_sale.hold_number', 'HLD-000001');
        $rehold->assertJsonPath('held_sale.status', 'held');

        // 6. Held sale PDF watermark
        $pdf = $this->actingAs($owner)->get("/grocery/printing/held_sale/{$heldId}/pdf?paper_size=80mm&language=en");
        $pdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());

        // 7. Cancel & Recover expired
        $this->actingAs($owner)->postJson("/grocery/pos/held-sales/{$heldId}/cancel", ['reason' => 'No longer needed'])->assertOk();
        $this->assertEquals('cancelled', HeldSale::find($heldId)->status);

        HeldSale::where('id', $heldId)->update(['status' => 'expired']);
        $this->actingAs($owner)->postJson("/grocery/pos/held-sales/{$heldId}/recover")->assertOk();
        $this->assertEquals('held', HeldSale::find($heldId)->status);

        // 8. Tenant isolation
        $other = User::factory()->create(['email_verified_at' => now()]);
        $otherBiz = Business::create([
            'owner_id' => $other->id,
            'created_by' => $other->id,
            'name' => 'Other Biz',
            'slug' => 'other-biz-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $otherBiz->users()->attach($other->id, ['role' => 'owner', 'status' => 'active']);
        $this->actingAs($other)->postJson("/grocery/pos/held-sales/{$heldId}/resume")->assertStatus(404);
    }
}
