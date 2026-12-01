<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\CostingMethod;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\InventoryService;
use Modules\Grocery\Services\InventoryValuationService;
use Modules\Grocery\Services\LandedCostCalculator;
use Tests\TestCase;

class InventoryValuationTest extends TestCase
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

    public function test_guests_cannot_access_valuation_pages(): void
    {
        $this->get('/grocery/valuation')->assertRedirect('/login');
    }

    public function test_moving_weighted_average_and_interleaved_transactions(): void
    {
        $ctx = $this->createBusinessContext();
        /** @var InventoryService $inv */
        $inv = app(InventoryService::class);
        /** @var InventoryValuationService $val */
        $val = app(InventoryValuationService::class);

        // Receive 100 kg @ 60 BDT = 6000 BDT
        $r1 = $inv->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::OpeningStock,
            quantity: '100.000',
            unitId: $ctx['unit']->id,
            sourceType: 'opening_stock',
            sourceId: 1,
            idempotencyKey: 'val-1',
        ));
        $val->recordIncoming($r1['movement'], '6000.000000', $ctx['user']->id);

        // Sell 40 kg -> outgoing cost = 2400 BDT, remaining = 60 kg / 3600 BDT
        $s1 = $inv->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::AdjustmentOut,
            quantity: '40.000',
            unitId: $ctx['unit']->id,
            sourceType: 'sale',
            sourceId: 2,
            idempotencyKey: 'val-2',
        ));
        $outVal = $val->recordOutgoing($s1['movement'], $ctx['user']->id);
        $this->assertEquals(0, bccomp($outVal->value_change, '-2400.000000', 6));

        // Receive 100 kg @ 80 BDT = 8000 BDT -> remaining = 160 kg / 11600 BDT
        $r2 = $inv->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: '100.000',
            unitId: $ctx['unit']->id,
            sourceType: 'purchase',
            sourceId: 3,
            idempotencyKey: 'val-3',
        ));
        $val->recordIncoming($r2['movement'], '8000.000000', $ctx['user']->id);

        $balance = InventoryValuationBalance::firstOrFail();
        $this->assertEquals(0, bccomp($balance->valued_quantity, '160.000000', 6));
        $this->assertEquals(0, bccomp($balance->known_inventory_value, '11600.000000', 6));

        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/valuation')->assertOk();
        $this->get('/grocery/valuation/export')->assertOk();
    }

    public function test_fifo_and_landed_cost_calculator(): void
    {
        $ctx = $this->createBusinessContext();
        InventoryCostingSetting::create([
            'business_id' => $ctx['business']->id,
            'costing_method' => CostingMethod::Fifo,
        ]);

        /** @var LandedCostCalculator $calc */
        $calc = app(LandedCostCalculator::class);
        $landed = $calc->calculate('1000.000000', '50.000000', '20.000000', '30.000000', '10.000000');
        $this->assertEquals(0, bccomp($landed['landed_value'], '1000.000000', 6));
        $this->assertEquals(0, bccomp($landed['effective_base_unit_cost'], '100.000000', 6));

        /** @var InventoryService $inv */
        $inv = app(InventoryService::class);
        /** @var InventoryValuationService $val */
        $val = app(InventoryValuationService::class);

        $r1 = $inv->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::OpeningStock,
            quantity: '100.000',
            unitId: $ctx['unit']->id,
            sourceType: 'opening_stock',
            sourceId: 1,
            idempotencyKey: 'fifo-1',
        ));
        $val->recordIncoming($r1['movement'], '6000.000000', $ctx['user']->id);

        $r2 = $inv->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: '150.000',
            unitId: $ctx['unit']->id,
            sourceType: 'purchase',
            sourceId: 2,
            idempotencyKey: 'fifo-2',
        ));
        $val->recordIncoming($r2['movement'], '9750.000000', $ctx['user']->id);

        // Outgoing 180 kg -> 100*60 + 80*65 = 11200 BDT
        $s1 = $inv->postMovement(new StockMovementCommand(
            businessId: $ctx['business']->id,
            actorId: $ctx['user']->id,
            variantId: $ctx['variant']->id,
            warehouseId: $ctx['warehouse']->id,
            movementType: StockMovementType::AdjustmentOut,
            quantity: '180.000',
            unitId: $ctx['unit']->id,
            sourceType: 'sale',
            sourceId: 3,
            idempotencyKey: 'fifo-3',
        ));
        $outVal = $val->recordOutgoing($s1['movement'], $ctx['user']->id);
        $this->assertEquals(0, bccomp($outVal->value_change, '-11200.000000', 6));
    }
}
