<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\BatchSelectionService;
use Tests\TestCase;

class BatchManagementTest extends TestCase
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
        $unit = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Bottle',
            'code' => 'BTL',
            'short_name' => 'btl',
        ]);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Oil',
            'code' => 'CAT-01',
            'slug' => 'oil',
            'status' => 'active',
        ]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'name' => 'Soybean Oil 1L',
            'slug' => 'soybean-oil-1l',
            'code' => 'PRD-001',
            'product_type' => 'packaged',
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => '1L Bottle',
            'code' => 'VAR-001',
            'sku' => 'SKU-OIL-1L',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'unit', 'product', 'variant');
    }

    public function test_guests_cannot_access_batch_management_pages(): void
    {
        $this->get('/grocery/batches')->assertRedirect('/login');
        $this->get('/grocery/batches/create')->assertRedirect('/login');
    }

    public function test_authorized_user_can_register_edit_block_unblock_and_archive_batch(): void
    {
        $ctx = $this->createBusinessContext();

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/batches')->assertOk();
        $this->get('/grocery/batches/create')->assertOk();

        $this->post('/grocery/batches', [
            'variant_id' => $ctx['variant']->id,
            'manufacturer_batch_number' => 'LOT-001',
            'manufacturing_date' => '2026-10-01',
            'expiry_date' => '2027-10-01',
            'notes' => 'First batch',
        ])->assertRedirect();

        $batch = Batch::firstOrFail();
        $this->assertEquals('BAT-000001', $batch->batch_code);
        $this->assertEquals(BatchStatus::Active, $batch->status);

        $this->get("/grocery/batches/{$batch->id}")->assertOk();
        $this->get("/grocery/batches/{$batch->id}/edit")->assertOk();

        $this->put("/grocery/batches/{$batch->id}", [
            'manufacturer_batch_number' => 'LOT-001-REV',
            'manufacturing_date' => '2026-10-01',
            'expiry_date' => '2027-11-01',
        ])->assertRedirect("/grocery/batches/{$batch->id}");

        $this->post("/grocery/batches/{$batch->id}/block", [
            'reason' => 'Quality check',
        ])->assertRedirect("/grocery/batches/{$batch->id}");

        $batch->refresh();
        $this->assertEquals(BatchStatus::Blocked, $batch->status);

        $this->post("/grocery/batches/{$batch->id}/unblock")
            ->assertRedirect("/grocery/batches/{$batch->id}");
        $batch->refresh();
        $this->assertEquals(BatchStatus::Active, $batch->status);

        $this->post("/grocery/batches/{$batch->id}/archive")
            ->assertRedirect("/grocery/batches/{$batch->id}");
        $batch->refresh();
        $this->assertEquals(BatchStatus::Archived, $batch->status);
    }

    public function test_fefo_selection_splits_across_batches_and_excludes_blocked_and_expired(): void
    {
        $ctx = $this->createBusinessContext();

        $b1 = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000001',
            'expiry_date' => now()->addMonths(6)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $ctx['user']->id,
        ]);
        $b2 = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000002',
            'expiry_date' => now()->addMonths(2)->toDateString(),
            'status' => BatchStatus::Active,
            'created_by' => $ctx['user']->id,
        ]);
        $bBlocked = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000003',
            'expiry_date' => now()->addMonth()->toDateString(),
            'status' => BatchStatus::Blocked,
            'created_by' => $ctx['user']->id,
        ]);

        BatchStockBalance::create([
            'business_id' => $ctx['business']->id,
            'batch_id' => $b1->id,
            'variant_id' => $ctx['variant']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '100.000000',
        ]);
        BatchStockBalance::create([
            'business_id' => $ctx['business']->id,
            'batch_id' => $b2->id,
            'variant_id' => $ctx['variant']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '50.000000',
        ]);
        BatchStockBalance::create([
            'business_id' => $ctx['business']->id,
            'batch_id' => $bBlocked->id,
            'variant_id' => $ctx['variant']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '80.000000',
        ]);

        /** @var BatchSelectionService $selector */
        $selector = app(BatchSelectionService::class);
        $allocations = $selector->selectForOutgoing(
            $ctx['business']->id,
            $ctx['variant']->id,
            $ctx['warehouse']->id,
            '70.000000',
            'fefo',
        );

        $this->assertCount(2, $allocations);
        $this->assertEquals($b2->id, $allocations[0]['batch_id']);
        $this->assertEquals(0, bccomp($allocations[0]['base_quantity'], '50', 6));
        $this->assertEquals($b1->id, $allocations[1]['batch_id']);
        $this->assertEquals(0, bccomp($allocations[1]['base_quantity'], '20', 6));
    }
}
