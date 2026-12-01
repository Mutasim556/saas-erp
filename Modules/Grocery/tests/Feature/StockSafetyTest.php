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
use Modules\Grocery\Models\InventoryRejectionAudit;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\InventorySafetyAuditService;
use Modules\Grocery\Services\InventorySafetyValidator;
use Tests\TestCase;

class StockSafetyTest extends TestCase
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

    public function test_guests_cannot_access_stock_safety_pages(): void
    {
        $this->get('/grocery/stock-safety')->assertRedirect('/login');
    }

    public function test_safety_validator_rejects_insufficient_physical_and_eligible_stock(): void
    {
        $ctx = $this->createBusinessContext();

        StockBalance::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '100.000000',
        ]);

        $blockedBatch = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000001',
            'status' => BatchStatus::Blocked,
            'created_by' => $ctx['user']->id,
        ]);

        BatchStockBalance::create([
            'business_id' => $ctx['business']->id,
            'batch_id' => $blockedBatch->id,
            'variant_id' => $ctx['variant']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'base_unit_id' => $ctx['unit']->id,
            'quantity_on_hand' => '30.000000',
        ]);

        /** @var InventorySafetyValidator $validator */
        $validator = app(InventorySafetyValidator::class);

        // 120 > 100 physical
        $res1 = $validator->validateAdvisory($ctx['business']->id, $ctx['variant']->id, $ctx['warehouse']->id, '120');
        $this->assertFalse($res1['valid']);
        $this->assertEquals('INSUFFICIENT_PHYSICAL_STOCK', $res1['error_code']);

        // 80 > 70 eligible (30 blocked)
        $res2 = $validator->validateAdvisory($ctx['business']->id, $ctx['variant']->id, $ctx['warehouse']->id, '80');
        $this->assertFalse($res2['valid']);
        $this->assertEquals('INSUFFICIENT_ELIGIBLE_STOCK', $res2['error_code']);

        // 70 <= 70 eligible
        $res3 = $validator->validateAdvisory($ctx['business']->id, $ctx['variant']->id, $ctx['warehouse']->id, '70');
        $this->assertTrue($res3['valid']);

        // Record rejection audit
        $validator->recordRejection(
            $ctx['business']->id,
            $ctx['user']->id,
            $ctx['warehouse']->id,
            $ctx['variant']->id,
            'sale',
            '80',
            'INSUFFICIENT_ELIGIBLE_STOCK',
            $res2['message'],
        );
        $this->assertEquals(1, InventoryRejectionAudit::count());

        // Safety audit
        /** @var InventorySafetyAuditService $auditService */
        $auditService = app(InventorySafetyAuditService::class);
        $audit = $auditService->runAudit($ctx['business']->id);
        $this->assertArrayHasKey('is_safe', $audit);

        // UI endpoints
        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/stock-safety')->assertOk();
        $this->post('/grocery/stock-safety/audit')->assertRedirect('/grocery/stock-safety');
        $this->post('/grocery/stock-safety/validate', [
            'variant_id' => $ctx['variant']->id,
            'warehouse_id' => $ctx['warehouse']->id,
            'quantity' => '50',
        ])->assertRedirect('/grocery/stock-safety');
    }
}
