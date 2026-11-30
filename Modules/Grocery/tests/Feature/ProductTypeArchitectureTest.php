<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Modules\Business\Models\Business;
use Modules\Grocery\Enums\ProductType;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\ProductTypeValidationService;
use Tests\TestCase;

class ProductTypeArchitectureTest extends TestCase
{
    use RefreshDatabase;

    protected ProductTypeValidationService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = app(ProductTypeValidationService::class);
    }

    protected function createBusiness(): Business
    {
        $user = User::factory()->create(['email_verified_at' => now()]);

        return Business::create([
            'name' => 'Sumit Mart',
            'slug' => 'sumit-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);
    }

    public function test_loose_weight_and_volume_configurations_allow_fractional_quantities(): void
    {
        $business = $this->createBusiness();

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

        $config = $this->service->validateConfiguration($business->id, [
            'product_type' => ProductType::Loose->value,
            'base_unit_id' => $kg->id,
        ]);

        $this->assertTrue($config['allows_fractional_quantity']);
        $this->assertSame(3, $config['decimal_precision']);
        $this->assertSame('0.25', $this->service->validateQuantity($kg, ProductType::Loose, '0.250'));
    }

    public function test_loose_count_and_packaged_products_reject_fractional_quantities(): void
    {
        $business = $this->createBusiness();

        $pcs = Unit::create([
            'business_id' => $business->id,
            'name' => 'Piece',
            'short_name' => 'pcs',
            'code' => 'UNIT-001',
            'unit_type' => 'count',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
        ]);

        $this->assertSame('12', $this->service->validateQuantity($pcs, ProductType::Loose, '12'));

        $this->expectException(InvalidArgumentException::class);
        $this->service->validateQuantity($pcs, ProductType::Loose, '1.5');
    }

    public function test_packaged_product_with_net_content_validates_independently(): void
    {
        $business = $this->createBusiness();

        $bottle = Unit::create([
            'business_id' => $business->id,
            'name' => 'Bottle',
            'short_name' => 'btl',
            'code' => 'UNIT-001',
            'unit_type' => 'package',
            'allow_decimal' => false,
            'decimal_precision' => 0,
            'status' => 'active',
        ]);

        $liter = Unit::create([
            'business_id' => $business->id,
            'name' => 'Liter',
            'short_name' => 'L',
            'code' => 'UNIT-002',
            'unit_type' => 'volume',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
        ]);

        $config = $this->service->validateConfiguration($business->id, [
            'product_type' => ProductType::Packaged->value,
            'base_unit_id' => $bottle->id,
            'net_content_quantity' => '1',
            'net_content_unit_id' => $liter->id,
        ]);

        $this->assertFalse($config['allows_fractional_quantity']);
        $this->assertSame('1', $config['net_content']['quantity']);
        $this->assertSame($liter->id, $config['net_content']['unit']->id);
    }

    public function test_inactive_or_cross_business_base_unit_is_rejected(): void
    {
        $business = $this->createBusiness();
        $otherBusiness = $this->createBusiness();

        $foreignUnit = Unit::create([
            'business_id' => $otherBusiness->id,
            'name' => 'Kilogram',
            'short_name' => 'kg',
            'code' => 'UNIT-001',
            'unit_type' => 'weight',
            'allow_decimal' => true,
            'decimal_precision' => 3,
            'status' => 'active',
        ]);

        $this->expectException(InvalidArgumentException::class);
        $this->service->validateConfiguration($business->id, [
            'product_type' => ProductType::Loose->value,
            'base_unit_id' => $foreignUnit->id,
        ]);
    }
}
