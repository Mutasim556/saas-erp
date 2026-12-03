<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\BarcodeLabelService;
use Tests\TestCase;

class BarcodeLabelTest extends TestCase
{
    use RefreshDatabase;

    private function setupBarcodeContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Dhaka Fresh Mart ' . uniqid(),
            'slug' => 'dhaka-fresh-' . uniqid(),
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);
        $category = Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'code' => 'CAT-' . uniqid(),
            'name' => 'Grains',
            'slug' => 'grains-' . uniqid(),
        ]);
        $unit = Unit::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'code' => 'KG-' . uniqid(),
            'name' => 'Kilogram',
            'short_name' => 'kg',
        ]);
        $product = Product::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'category_id' => $category->id,
            'base_unit_id' => $unit->id,
            'code' => 'PRD-' . uniqid(),
            'name' => 'Miniket Rice 1kg',
            'slug' => 'miniket-rice-' . uniqid(),
            'status' => 'active',
        ]);
        $variant = ProductVariant::forceCreate([
            'business_id' => $business->id,
            'product_id' => $product->id,
            'base_unit_id' => $unit->id,
            'code' => 'VAR-' . uniqid(),
            'sku' => 'SKU-' . uniqid(),
            'name' => '1kg Pack',
            'status' => 'active',
        ]);

        return compact('user', 'business', 'product', 'variant');
    }

    public function test_ab1_generates_internal_barcode_preserving_leading_zeros(): void
    {
        ['business' => $business, 'variant' => $variant] = $this->setupBarcodeContext();
        $service = app(BarcodeLabelService::class);

        $code = $service->generateInternalBarcode($business->id, $variant->id);

        $this->assertIsString($code);
        $this->assertStringStartsWith('0', $code);
        $this->assertSame(10, strlen($code));
    }

    public function test_ab3_and_ab8_creates_print_job_with_immutable_price_snapshot_and_reprint(): void
    {
        ['user' => $user, 'business' => $business, 'product' => $product, 'variant' => $variant] = $this->setupBarcodeContext();
        $service = app(BarcodeLabelService::class);
        $service->seedDefaultTemplates($business->id, $user->id);

        $job = $service->createPrintJob($business->id, $user->id, [
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'barcode' => '0100000001',
                    'label_price' => 80.00,
                    'label_count' => 20,
                ],
            ],
        ]);

        $this->assertSame(20, $job->total_labels);
        $this->assertEquals(80.00, (float) $job->items->first()->label_price);

        $reprinted = $service->reprint($job);
        $this->assertSame(1, $reprinted->reprint_count);
        $this->assertEquals(80.00, (float) $reprinted->items->first()->label_price);
    }

    public function test_ab7_calculates_a4_sheet_count_including_partially_used_sheets(): void
    {
        $service = app(BarcodeLabelService::class);

        $this->assertSame(5, $service->calculateSheetCount(100, 24, 1));
        $this->assertSame(5, $service->calculateSheetCount(100, 24, 6));
    }

    public function test_barcode_pages_render_without_errors(): void
    {
        ['user' => $user] = $this->setupBarcodeContext();

        $this->actingAs($user)->get('/grocery/barcode-labels')->assertOk();
        $this->actingAs($user)->get('/grocery/barcode-labels/create')->assertOk();
        $this->actingAs($user)->get('/grocery/barcode-labels/designer')->assertOk();
        $this->actingAs($user)->get('/grocery/barcode-labels/reports')->assertOk();
    }
}
