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
use Modules\Grocery\Services\StockLedgerQueryService;
use Tests\TestCase;

class StockLedgerTest extends TestCase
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
            'name' => 'Kilogram',
            'code' => 'KG',
            'short_name' => 'kg',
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
            'name' => 'Miniket Rice',
            'slug' => 'miniket-rice',
            'code' => 'PRD-001',
            'product_type' => 'loose',
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => 'Loose',
            'code' => 'VAR-001',
            'sku' => 'SKU-RICE-1',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'unit', 'product', 'variant');
    }

    public function test_guests_cannot_access_stock_ledger_pages(): void
    {
        $this->get('/grocery/stock-ledger')->assertRedirect('/login');
    }

    public function test_stock_ledger_calculates_opening_running_and_closing_balances(): void
    {
        $ctx = $this->createBusinessContext();

        /** @var InventoryService $inventoryService */
        $inventoryService = app(InventoryService::class);
        $inventoryService->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::OpeningStock,
            quantity: '100.000',
            unitId: $ctx['unit']->id,
            sourceType: 'opening_stock',
            sourceId: 1,
            idempotencyKey: 'ledger-test-1',
        ));
        $inventoryService->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::AdjustmentOut,
            quantity: '25.000',
            unitId: $ctx['unit']->id,
            sourceType: 'adjustment',
            sourceId: 2,
            idempotencyKey: 'ledger-test-2',
        ));

        /** @var StockLedgerQueryService $ledgerService */
        $ledgerService = app(StockLedgerQueryService::class);
        $ledger = $ledgerService->query($ctx['business']->id, [
            'variant_id' => $ctx['variant']->id,
        ]);

        $this->assertEquals(0, bccomp($ledger['opening_balance'], '0', 6));
        $this->assertEquals(0, bccomp($ledger['total_in'], '100', 6));
        $this->assertEquals(0, bccomp($ledger['total_out'], '25', 6));
        $this->assertEquals(0, bccomp($ledger['closing_balance'], '75', 6));
        $this->assertCount(2, $ledger['rows']);
        $this->assertEquals(0, bccomp($ledger['rows'][0]['running_balance'], '100', 6));
        $this->assertEquals(0, bccomp($ledger['rows'][1]['running_balance'], '75', 6));

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/stock-ledger')->assertOk();
        $this->get("/grocery/stock-ledger/export?variant_id={$ctx['variant']->id}")->assertOk();
    }
}
