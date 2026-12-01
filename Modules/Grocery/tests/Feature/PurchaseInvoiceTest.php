<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;
use Tests\TestCase;

class PurchaseInvoiceTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => 'test-grocery-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner']);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Main Shop',
            'slug' => 'main-shop',
            'code' => 'SHP-01',
        ]);
        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'created_by' => $user->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-01',
        ]);
        $supplier = Supplier::create([
            'business_id' => $business->id,
            'supplier_code' => 'SUP-000001',
            'name' => 'Bengal Rice Traders',
            'payment_terms_type' => 'credit',
            'credit_period_days' => 15,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'supplier');
    }

    public function test_guests_cannot_access_purchase_pages(): void
    {
        $this->get('/grocery/purchases')->assertRedirect('/login');
        $this->get('/grocery/purchases/create')->assertRedirect('/login');
    }

    public function test_authorized_user_can_create_edit_cancel_and_export_purchase_drafts(): void
    {
        $ctx = $this->createBusinessContext();

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/purchases')->assertOk();
        $this->get('/grocery/purchases/create')->assertOk();

        $this->post('/grocery/purchases', [
            'supplier_id' => $ctx['supplier']->id,
            'supplier_invoice_number' => '001234',
            'receiving_warehouse_id' => $ctx['warehouse']->id,
            'invoice_date' => '2026-12-01',
            'payment_arrangement' => 'credit',
            'notes' => 'First draft',
        ])->assertRedirect();

        $invoice = PurchaseInvoice::firstOrFail();
        $this->assertEquals('PUR-000001', $invoice->invoice_number);
        $this->assertEquals('001234', $invoice->supplier_invoice_number);
        $this->assertEquals('2026-12-16', $invoice->due_date->toDateString());
        $this->assertEquals('draft', $invoice->document_status);

        $this->get("/grocery/purchases/{$invoice->id}")->assertOk();
        $this->get("/grocery/purchases/{$invoice->id}/edit")->assertOk();

        $this->put("/grocery/purchases/{$invoice->id}", [
            'supplier_id' => $ctx['supplier']->id,
            'receiving_warehouse_id' => $ctx['warehouse']->id,
            'invoice_date' => '2026-12-01',
            'payment_arrangement' => 'cash',
        ])->assertRedirect("/grocery/purchases/{$invoice->id}");

        $this->get('/grocery/purchases/export')->assertOk();

        $this->post("/grocery/purchases/{$invoice->id}/cancel", [
            'reason' => 'Duplicate entry',
        ])->assertRedirect("/grocery/purchases/{$invoice->id}");

        $invoice->refresh();
        $this->assertEquals('cancelled', $invoice->document_status);
    }
}
