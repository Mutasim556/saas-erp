<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductImportBatch;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\ProductExportService;
use Modules\Grocery\Services\ProductImportService;
use Tests\TestCase;

class ProductImportExportTest extends TestCase
{
    use RefreshDatabase;

    protected ProductImportService $importService;

    protected ProductExportService $exportService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->importService = app(ProductImportService::class);
        $this->exportService = app(ProductExportService::class);
    }

    protected function createBusinessContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'name' => 'Sumit Mart',
            'slug' => 'sumit-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);
        $user->update(['active_business_id' => $business->id]);
        $business->memberships()->create([
            'user_id' => $user->id,
            'role' => BusinessRole::Owner->value,
            'status' => MembershipStatus::Active->value,
        ]);

        Category::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Rice and Grains',
            'code' => 'RICE',
            'slug' => 'rice-and-grains',
            'status' => 'active',
        ]);

        Unit::create([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'short_name' => 'kg',
            'code' => 'UNIT-001',
            'unit_type' => 'weight',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
        ]);

        return [$user, $business];
    }

    public function test_formula_injection_sanitization_and_xlsx_round_trip(): void
    {
        [$user, $business] = $this->createBusinessContext();

        $this->assertSame("'=SUM(A1:A2)", $this->exportService->sanitizeFormula('=SUM(A1:A2)'));

        $batch = ProductImportBatch::create([
            'business_id' => $business->id,
            'uploaded_by' => $user->id,
            'original_filename' => 'test.csv',
            'storage_path' => 'test.csv',
            'checksum' => str_repeat('a', 64),
            'import_mode' => 'create_only',
            'status' => 'uploaded',
        ]);

        $this->importService->executeBatch($batch, [
            [
                '_row' => 2,
                'name' => 'Miniket Rice',
                'name_bn' => 'মিনিকেট চাল',
                'product_type' => 'loose',
                'category_code' => 'RICE',
                'base_unit_code' => 'kg',
            ],
        ], $user->id);

        $this->assertSame(1, $batch->fresh()->created_rows);
        $this->assertSame('মিনিকেট চাল', Product::where('business_id', $business->id)->first()->name_bn);

        $spreadsheet = $this->exportService->buildSpreadsheet($business->id);
        $tmp = $this->exportService->writeToTempFile($spreadsheet, 'xlsx');
        $parsed = $this->importService->parseFile($tmp);
        @unlink($tmp);

        $this->assertCount(1, $parsed['rows']);
        $this->assertSame('Miniket Rice', $parsed['rows'][0]['name']);
    }

    public function test_disallowed_purchase_cost_and_stock_columns_are_rejected(): void
    {
        $tmp = tempnam(sys_get_temp_dir(), 'bad_').'.csv';
        file_put_contents($tmp, "name,category_code,base_unit_code,purchase_price\nRice,RICE,kg,80\n");

        $this->expectException(InvalidArgumentException::class);
        try {
            $this->importService->parseFile($tmp);
        } finally {
            @unlink($tmp);
        }
    }
}
