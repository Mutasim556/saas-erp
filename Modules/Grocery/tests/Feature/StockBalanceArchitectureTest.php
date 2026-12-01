<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\StockBalanceQueryService;
use Modules\Grocery\Services\StockBalanceReconciliationService;
use Tests\TestCase;

class StockBalanceArchitectureTest extends TestCase
{
    use RefreshDatabase;

    protected StockBalanceQueryService $queryService;

    protected StockBalanceReconciliationService $reconcileService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->queryService = app(StockBalanceQueryService::class);
        $this->reconcileService = app(StockBalanceReconciliationService::class);
    }

    protected function createBalanceContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Sumit Mart',
            'slug' => 'sumit-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'name' => 'Main Shop',
            'code' => 'SHP-001',
            'slug' => 'main-shop',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $whFloor = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'name' => 'Sales Floor',
            'code' => 'WH-001',
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $whCentral = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => null,
            'name' => 'Central Godown',
            'code' => 'WH-002',
            'type' => WarehouseType::cases()[0]->value,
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

        return [$user, $business, $shop, $whFloor, $whCentral, $variant, $kg];
    }

    public function test_unique_balance_constraint_and_aggregations(): void
    {
        [, $business, $shop, $whFloor, $whCentral, $variant, $kg] = $this->createBalanceContext();

        $this->assertFalse($this->queryService->exists($business->id, $variant->id, $whFloor->id));

        StockBalance::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $whFloor->id,
            'base_unit_id' => $kg->id,
            'quantity_on_hand' => '120.500000',
        ]);

        StockBalance::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $whCentral->id,
            'base_unit_id' => $kg->id,
            'quantity_on_hand' => '500.000000',
        ]);

        $this->assertSame('120.5', $this->queryService->getShopAggregateQuantity($business->id, $shop->id, $variant->id));
        $this->assertSame('620.5', $this->queryService->getBusinessAggregateQuantity($business->id, $variant->id));

        $this->expectException(QueryException::class);
        StockBalance::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $whFloor->id,
            'base_unit_id' => $kg->id,
            'quantity_on_hand' => '10',
        ]);
    }

    public function test_reconciliation_detects_missing_and_mismatched_balances(): void
    {
        [$user, $business, , $whFloor, , $variant, $kg] = $this->createBalanceContext();

        StockMovement::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $whFloor->id,
            'movement_type' => StockMovementType::OpeningStock->value,
            'direction' => 'in',
            'quantity' => '100',
            'unit_id' => $kg->id,
            'conversion_numerator' => '1',
            'conversion_denominator' => '1',
            'base_unit_id' => $kg->id,
            'base_quantity' => '100',
            'source_type' => 'opening_stock',
            'source_id' => 1,
            'idempotency_key' => 'OPEN-1',
            'occurred_at' => now(),
            'posted_at' => now(),
            'created_by' => $user->id,
        ]);

        $missingReport = $this->reconcileService->reconcile($business->id);
        $this->assertFalse($missingReport['is_consistent']);
        $this->assertCount(1, $missingReport['missing_balances']);

        StockBalance::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $whFloor->id,
            'base_unit_id' => $kg->id,
            'quantity_on_hand' => '100',
        ]);

        $cleanReport = $this->reconcileService->reconcile($business->id);
        $this->assertTrue($cleanReport['is_consistent']);
    }

    public function test_cross_business_warehouse_query_is_rejected(): void
    {
        [$user, $business, , , , $variant] = $this->createBalanceContext();

        $otherBusiness = Business::create([
            'name' => 'Other Mart',
            'slug' => 'other-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);
        $otherWh = Warehouse::forceCreate([
            'business_id' => $otherBusiness->id,
            'name' => 'Other WH',
            'code' => 'WH-999',
            'type' => WarehouseType::cases()[0]->value,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $this->expectException(InvalidArgumentException::class);
        $this->queryService->getWarehouseBalance($business->id, $variant->id, $otherWh->id);
    }
}
