<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InsufficientStockException;
use Modules\Grocery\Exceptions\Inventory\InventoryIdempotencyConflictException;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\VariantUnit;
use Modules\Grocery\Services\InventoryService;
use Modules\Grocery\Services\StockBalanceReconciliationService;
use Tests\TestCase;

class InventoryServiceTest extends TestCase
{
    use RefreshDatabase;

    protected InventoryService $inventory;

    protected StockBalanceReconciliationService $reconcile;

    protected function setUp(): void
    {
        parent::setUp();
        $this->inventory = app(InventoryService::class);
        $this->reconcile = app(StockBalanceReconciliationService::class);
    }

    protected function createInventoryContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Sumit Mart',
            'slug' => 'sumit-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $whA = Warehouse::forceCreate([
            'business_id' => $business->id,
            'name' => 'Central Godown',
            'code' => 'WH-001',
            'type' => WarehouseType::cases()[0]->value,
            'is_sellable' => true,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $whB = Warehouse::forceCreate([
            'business_id' => $business->id,
            'name' => 'Branch Floor',
            'code' => 'WH-002',
            'type' => WarehouseType::cases()[0]->value,
            'is_sellable' => true,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Rice',
            'code' => 'RICE',
            'slug' => 'rice',
            'status' => 'active',
        ]);

        $kg = Unit::create([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'short_name' => 'kg',
            'code' => 'UNIT-001',
            'unit_type' => 'weight',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
        ]);

        $sack = Unit::create([
            'business_id' => $business->id,
            'name' => 'Sack',
            'short_name' => 'sack',
            'code' => 'UNIT-002',
            'unit_type' => 'package',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
        ]);

        $product = Product::create([
            'business_id' => $business->id,
            'category_id' => $category->id,
            'name' => 'Miniket Rice',
            'code' => 'PRD-0001',
            'slug' => 'miniket-rice',
            'product_type' => 'loose',
            'product_structure' => 'simple',
            'base_unit_id' => $kg->id,
            'status' => 'active',
        ]);

        $variant = ProductVariant::create([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'code' => 'VAR-0001',
            'sku' => 'SKU-000001',
            'name' => 'Miniket Rice',
            'combination_key' => 'default',
            'is_default' => true,
            'base_unit_id' => $kg->id,
            'status' => 'active',
        ]);

        VariantUnit::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'unit_id' => $sack->id,
            'numerator' => '50',
            'denominator' => '1',
            'is_purchase_unit' => true,
            'is_sales_unit' => false,
            'status' => 'active',
        ]);

        return [$user, $business, $whA, $whB, $variant, $kg, $sack];
    }

    public function test_incoming_outgoing_idempotency_and_negative_stock_protection(): void
    {
        [$user, $business, $whA, , $variant, $kg, $sack] = $this->createInventoryContext();

        // 2 sacks = 100 kg
        $in = $this->inventory->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $user->id,
            variantId: $variant->id,
            warehouseId: $whA->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: '2',
            unitId: $sack->id,
            sourceType: 'purchase_invoice',
            sourceId: 1,
            idempotencyKey: 'PO-1-L1',
        ));
        $this->assertSame('100', $in['new_balance']);

        // Idempotent replay
        $replay = $this->inventory->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $user->id,
            variantId: $variant->id,
            warehouseId: $whA->id,
            movementType: StockMovementType::PurchaseReceipt,
            quantity: '2',
            unitId: $sack->id,
            sourceType: 'purchase_invoice',
            sourceId: 1,
            idempotencyKey: 'PO-1-L1',
        ));
        $this->assertTrue($replay['idempotent_replay']);
        $this->assertSame('100', $replay['new_balance']);

        // Outgoing 25.5 kg -> 74.5 kg
        $out = $this->inventory->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $user->id,
            variantId: $variant->id,
            warehouseId: $whA->id,
            movementType: StockMovementType::Sale,
            quantity: '25.5',
            unitId: $kg->id,
            sourceType: 'sale',
            sourceId: 1,
            idempotencyKey: 'SALE-1-L1',
        ));
        $this->assertSame('74.5', $out['new_balance']);

        // Reconciliation passes
        $this->assertTrue($this->reconcile->reconcile($business->id)['is_consistent']);

        // Insufficient stock rejected
        $this->expectException(InsufficientStockException::class);
        $this->inventory->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $user->id,
            variantId: $variant->id,
            warehouseId: $whA->id,
            movementType: StockMovementType::Sale,
            quantity: '80',
            unitId: $kg->id,
            sourceType: 'sale',
            sourceId: 2,
            idempotencyKey: 'SALE-2-L1',
        ));
    }

    public function test_altered_idempotency_payload_is_rejected(): void
    {
        [$user, $business, $whA, , $variant, $kg] = $this->createInventoryContext();

        $this->inventory->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $user->id,
            variantId: $variant->id,
            warehouseId: $whA->id,
            movementType: StockMovementType::OpeningStock,
            quantity: '10',
            unitId: $kg->id,
            sourceType: 'opening_stock',
            sourceId: 1,
            idempotencyKey: 'SAME-KEY',
        ));

        $this->expectException(InventoryIdempotencyConflictException::class);
        $this->inventory->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $user->id,
            variantId: $variant->id,
            warehouseId: $whA->id,
            movementType: StockMovementType::OpeningStock,
            quantity: '20',
            unitId: $kg->id,
            sourceType: 'opening_stock',
            sourceId: 1,
            idempotencyKey: 'SAME-KEY',
        ));
    }

    public function test_grouped_transfer_and_reversal(): void
    {
        [$user, $business, $whA, $whB, $variant, $kg] = $this->createInventoryContext();

        $in = $this->inventory->postMovement(new StockMovementCommand(
            businessId: $business->id,
            actorId: $user->id,
            variantId: $variant->id,
            warehouseId: $whA->id,
            movementType: StockMovementType::OpeningStock,
            quantity: '100',
            unitId: $kg->id,
            sourceType: 'opening_stock',
            sourceId: 1,
            idempotencyKey: 'OPEN-1',
        ));

        $group = $this->inventory->postMovementGroup([
            new StockMovementCommand(
                businessId: $business->id,
                actorId: $user->id,
                variantId: $variant->id,
                warehouseId: $whA->id,
                movementType: StockMovementType::TransferOut,
                quantity: '30',
                unitId: $kg->id,
                sourceType: 'transfer',
                sourceId: 1,
                idempotencyKey: 'TRF-1-OUT',
            ),
            new StockMovementCommand(
                businessId: $business->id,
                actorId: $user->id,
                variantId: $variant->id,
                warehouseId: $whB->id,
                movementType: StockMovementType::TransferIn,
                quantity: '30',
                unitId: $kg->id,
                sourceType: 'transfer',
                sourceId: 1,
                idempotencyKey: 'TRF-1-IN',
            ),
        ]);

        $this->assertCount(2, $group['results']);

        // Reverse the initial 100kg? Only 70kg left in whA, so reversing 100kg must fail!
        $this->expectException(InsufficientStockException::class);
        $this->inventory->reverseMovement($business->id, $in['movement']->id, $user->id, 'REV-1', 'Test');
    }
}
