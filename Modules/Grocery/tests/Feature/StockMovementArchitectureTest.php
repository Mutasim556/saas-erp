<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use LogicException;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\Unit;
use Tests\TestCase;

class StockMovementArchitectureTest extends TestCase
{
    use RefreshDatabase;

    protected function createMovementContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Sumit Mart',
            'slug' => 'sumit-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'name' => 'Central Godown',
            'code' => 'WH-001',
            'type' => \Modules\Business\Enums\WarehouseType::cases()[0]->value,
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

        return [$user, $business, $warehouse, $variant, $kg, $sack];
    }

    public function test_stock_movement_preserves_conversion_snapshot_and_is_immutable(): void
    {
        [$user, $business, $warehouse, $variant, $kg, $sack] = $this->createMovementContext();

        $movement = StockMovement::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $warehouse->id,
            'movement_type' => StockMovementType::PurchaseReceipt->value,
            'direction' => 'in',
            'quantity' => '2.000000',
            'unit_id' => $sack->id,
            'conversion_numerator' => '50.00000000',
            'conversion_denominator' => '1.00000000',
            'base_unit_id' => $kg->id,
            'base_quantity' => '100.000000',
            'source_type' => 'purchase_invoice',
            'source_id' => 1,
            'idempotency_key' => 'PO-1-LINE-1',
            'occurred_at' => now(),
            'posted_at' => now(),
            'created_by' => $user->id,
        ]);

        $this->assertSame(0, bccomp('100', $movement->base_quantity, 6));
        $this->assertSame(StockMovementType::PurchaseReceipt, $movement->movement_type);

        $this->expectException(LogicException::class);
        $movement->update(['notes' => 'Tampered']);
    }

    public function test_duplicate_idempotency_key_per_business_is_rejected(): void
    {
        [$user, $business, $warehouse, $variant, $kg] = $this->createMovementContext();

        StockMovement::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $warehouse->id,
            'movement_type' => StockMovementType::OpeningStock->value,
            'direction' => 'in',
            'quantity' => '10',
            'unit_id' => $kg->id,
            'conversion_numerator' => '1',
            'conversion_denominator' => '1',
            'base_unit_id' => $kg->id,
            'base_quantity' => '10',
            'source_type' => 'opening_stock',
            'source_id' => 1,
            'idempotency_key' => 'OPEN-1',
            'occurred_at' => now(),
            'posted_at' => now(),
            'created_by' => $user->id,
        ]);

        $this->expectException(QueryException::class);
        StockMovement::create([
            'business_id' => $business->id,
            'variant_id' => $variant->id,
            'warehouse_id' => $warehouse->id,
            'movement_type' => StockMovementType::OpeningStock->value,
            'direction' => 'in',
            'quantity' => '10',
            'unit_id' => $kg->id,
            'conversion_numerator' => '1',
            'conversion_denominator' => '1',
            'base_unit_id' => $kg->id,
            'base_quantity' => '10',
            'source_type' => 'opening_stock',
            'source_id' => 1,
            'idempotency_key' => 'OPEN-1',
            'occurred_at' => now(),
            'posted_at' => now(),
            'created_by' => $user->id,
        ]);
    }
}
