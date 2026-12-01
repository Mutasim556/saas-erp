<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Enums\ExpiryStatus;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\ExpiryNotification;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\ExpiryTrackingService;
use Tests\TestCase;

class ExpiryTrackingTest extends TestCase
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
            'name' => 'Packet',
            'code' => 'PKT',
            'short_name' => 'pkt',
        ]);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Dairy',
            'code' => 'CAT-01',
            'slug' => 'dairy',
            'status' => 'active',
        ]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'name' => 'Fresh Milk',
            'slug' => 'fresh-milk',
            'code' => 'PRD-001',
            'product_type' => 'packaged',
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'name' => '1L Pack',
            'code' => 'VAR-001',
            'sku' => 'SKU-MILK-1L',
            'track_expiry' => true,
            'status' => 'active',
        ]);

        return compact('user', 'business', 'shop', 'warehouse', 'unit', 'product', 'variant');
    }

    public function test_guests_cannot_access_expiry_pages(): void
    {
        $this->get('/grocery/expiry')->assertRedirect('/login');
        $this->get('/grocery/expiry/settings')->assertRedirect('/login');
    }

    public function test_expiry_classification_boundaries_and_notifications(): void
    {
        $ctx = $this->createBusinessContext();
        $today = CarbonImmutable::parse('2026-12-01', 'Asia/Dhaka')->startOfDay();

        $expiredBatch = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000001',
            'expiry_date' => '2026-11-26',
            'status' => BatchStatus::Active,
            'created_by' => $ctx['user']->id,
        ]);
        $todayBatch = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000002',
            'expiry_date' => '2026-12-01',
            'status' => BatchStatus::Active,
            'created_by' => $ctx['user']->id,
        ]);
        $criticalBatch = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000003',
            'expiry_date' => '2026-12-05',
            'status' => BatchStatus::Active,
            'created_by' => $ctx['user']->id,
        ]);
        $safeBatch = Batch::create([
            'business_id' => $ctx['business']->id,
            'variant_id' => $ctx['variant']->id,
            'batch_code' => 'BAT-000004',
            'expiry_date' => '2027-04-01',
            'status' => BatchStatus::Active,
            'created_by' => $ctx['user']->id,
        ]);

        foreach ([$expiredBatch, $todayBatch, $criticalBatch, $safeBatch] as $b) {
            BatchStockBalance::create([
                'business_id' => $ctx['business']->id,
                'batch_id' => $b->id,
                'variant_id' => $ctx['variant']->id,
                'warehouse_id' => $ctx['warehouse']->id,
                'base_unit_id' => $ctx['unit']->id,
                'quantity_on_hand' => '10.000000',
            ]);
        }

        /** @var ExpiryTrackingService $service */
        $service = app(ExpiryTrackingService::class);

        $this->assertEquals(ExpiryStatus::Expired, $service->evaluateBatch($expiredBatch, $today)['status']);
        $this->assertFalse($service->evaluateBatch($expiredBatch, $today)['is_eligible_for_sale']);

        $this->assertEquals(ExpiryStatus::ExpiresToday, $service->evaluateBatch($todayBatch, $today)['status']);
        $this->assertFalse($service->evaluateBatch($todayBatch, $today)['is_eligible_for_sale']);

        $this->assertEquals(ExpiryStatus::Critical, $service->evaluateBatch($criticalBatch, $today)['status']);
        $this->assertTrue($service->evaluateBatch($criticalBatch, $today)['is_eligible_for_sale']);

        $this->assertEquals(ExpiryStatus::Safe, $service->evaluateBatch($safeBatch, $today)['status']);
        $this->assertTrue($service->evaluateBatch($safeBatch, $today)['is_eligible_for_sale']);

        // Notification generation + deduplication
        $first = $service->generateNotificationsForBusiness($ctx['business'], false, $today);
        $this->assertEquals(3, $first['created']);
        $this->assertEquals(0, $first['skipped']);

        $second = $service->generateNotificationsForBusiness($ctx['business'], false, $today);
        $this->assertEquals(0, $second['created']);
        $this->assertEquals(3, $second['skipped']);
        $this->assertEquals(3, ExpiryNotification::count());

        // Authenticated UI & export
        $this->actingAs($ctx['user'])
            ->withSession([
                'active_business_id' => $ctx['business']->id,
                'current_business_id' => $ctx['business']->id,
            ]);

        $this->get('/grocery/expiry')->assertOk();
        $this->get('/grocery/expiry/settings')->assertOk();
        $this->get('/grocery/expiry/export')->assertOk();
    }
}
