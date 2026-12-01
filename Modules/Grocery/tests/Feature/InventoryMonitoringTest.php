<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\InventoryService;
use Tests\TestCase;

class InventoryMonitoringTest extends TestCase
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
            'name' => 'Piece',
            'code' => 'PC',
            'short_name' => 'pc',
        ]);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Staples',
            'code' => 'CAT-01',
            'slug' => 'staples',
            'status' => 'active',
        ]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'name' => 'Test Rice',
            'slug' => 'test-rice',
            'code' => 'PRD-001',
            'product_type' => 'packaged',
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => '1kg Pack',
            'code' => 'VAR-001',
            'sku' => 'SKU-001',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'unit', 'product', 'variant');
    }

    public function test_guests_cannot_access_inventory_monitoring_pages(): void
    {
        $this->get('/grocery/inventory')->assertRedirect('/login');
        $this->get('/grocery/inventory/movements')->assertRedirect('/login');
        $this->get('/grocery/inventory/balances')->assertRedirect('/login');
        $this->get('/grocery/inventory/reconciliation')->assertRedirect('/login');
    }

    public function test_authorized_user_can_view_inventory_monitoring_pages_and_run_reconciliation(): void
    {
        $ctx = $this->createBusinessContext();

        /** @var InventoryService $inventoryService */
        $inventoryService = app(InventoryService::class);
        $inventoryService->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            warehouseId: $ctx['warehouse']->id,
            variantId: $ctx['variant']->id,
            movementType: StockMovementType::OpeningStock,
            quantity: '15.000',
            unitId: $ctx['unit']->id,
            sourceType: 'opening_stock',
            sourceId: 1,
            idempotencyKey: 'test-opening-1',
        ));

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/inventory')->assertOk();
        $this->get('/grocery/inventory/movements')->assertOk();
        $this->get('/grocery/inventory/balances')->assertOk();
        $this->get('/grocery/inventory/reconciliation')->assertOk();

        $this->post('/grocery/inventory/reconciliation/run')
            ->assertRedirect('/grocery/inventory/reconciliation')
            ->assertSessionHas('reconciliation_report.is_consistent', true);
    }
}
