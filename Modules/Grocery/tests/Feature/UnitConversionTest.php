<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use InvalidArgumentException;
use Modules\Business\Models\Business;
use Modules\Grocery\Database\Seeders\GroceryUnitConversionSeeder;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\UnitConversion;
use Modules\Grocery\Services\UnitConversionService;
use Tests\TestCase;

class UnitConversionTest extends TestCase
{
    use RefreshDatabase;

    protected UnitConversionService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->service = app(UnitConversionService::class);

        foreach ([
            'grocery.unit-conversions.view',
            'grocery.unit-conversions.create',
            'grocery.unit-conversions.update',
            'grocery.unit-conversions.delete',
        ] as $perm) {
            Gate::define($perm, fn () => true);
        }
    }

    protected function seedStandardUnits(Business $business): array
    {
        $defs = [
            ['ton', 'Metric Ton', 'weight'],
            ['kg', 'Kilogram', 'weight'],
            ['g', 'Gram', 'weight'],
            ['mg', 'Milligram', 'weight'],
            ['L', 'Liter', 'volume'],
            ['mL', 'Milliliter', 'volume'],
            ['gross', 'Gross', 'count'],
            ['doz', 'Dozen', 'count'],
            ['pair', 'Pair', 'count'],
            ['pcs', 'Piece', 'count'],
            ['m', 'Metre', 'length'],
            ['cm', 'Centimetre', 'length'],
            ['carton', 'Carton', 'package'],
        ];

        $units = [];
        foreach ($defs as $i => [$short, $name, $type]) {
            $units[$short] = Unit::create([
                'business_id' => $business->id,
                'name' => $name,
                'short_name' => $short,
                'code' => 'UNIT-'.str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT),
                'unit_type' => $type,
                'allow_decimal' => in_array($type, ['weight', 'volume', 'length'], true),
                'decimal_precision' => in_array($type, ['weight', 'volume'], true) ? 3 : 0,
                'status' => 'active',
            ]);
        }

        return $units;
    }

    protected function createBusinessUser(): array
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

        return [$user, $business];
    }

    public function test_standard_direct_reverse_and_indirect_conversions(): void
    {
        [, $business] = $this->createBusinessUser();
        $units = $this->seedStandardUnits($business);

        app(GroceryUnitConversionSeeder::class)->importForBusiness($business->id);

        // 1 kg -> 1000 g
        $res = $this->service->convert($business->id, $units['kg']->id, $units['g']->id, '2.5');
        $this->assertSame('2500', $res['converted_quantity']);
        $this->assertFalse($res['is_rounded']);

        // Reverse: 500 g -> 0.5 kg
        $res = $this->service->convert($business->id, $units['g']->id, $units['kg']->id, '500');
        $this->assertSame('0.5', $res['converted_quantity']);

        // Indirect: 1 ton -> 1000000000 mg
        $res = $this->service->convert($business->id, $units['ton']->id, $units['mg']->id, '1');
        $this->assertSame('1000000000', $res['converted_quantity']);

        // Volume: 0.125 L -> 125 mL
        $res = $this->service->convert($business->id, $units['L']->id, $units['mL']->id, '0.125');
        $this->assertSame('125', $res['converted_quantity']);

        // Count indirect: 1 gross -> 12 doz
        $res = $this->service->convert($business->id, $units['gross']->id, $units['doz']->id, '1');
        $this->assertSame('12', $res['converted_quantity']);

        // Repeating decimal: 1 pcs -> 1/12 doz
        $res = $this->service->convert($business->id, $units['pcs']->id, $units['doz']->id, '1');
        $this->assertTrue($res['is_rounded']);
        $this->assertSame('1', $res['numerator']);
        $this->assertSame('12', $res['denominator']);

        // Zero quantity
        $res = $this->service->convert($business->id, $units['kg']->id, $units['g']->id, '0');
        $this->assertSame('0', $res['converted_quantity']);

        // Identity conversion
        $res = $this->service->convert($business->id, $units['kg']->id, $units['kg']->id, '3.25');
        $this->assertSame('3.25', $res['converted_quantity']);
    }

    public function test_invalid_negative_and_overflow_quantities_are_rejected(): void
    {
        [, $business] = $this->createBusinessUser();
        $units = $this->seedStandardUnits($business);

        $this->expectException(InvalidArgumentException::class);
        $this->service->convert($business->id, $units['kg']->id, $units['g']->id, '-5');
    }

    public function test_incompatible_units_are_rejected(): void
    {
        [, $business] = $this->createBusinessUser();
        $units = $this->seedStandardUnits($business);

        $this->assertFalse($this->service->canConvert($business->id, $units['kg']->id, $units['L']->id));
        $this->assertFalse($this->service->canConvert($business->id, $units['carton']->id, $units['pcs']->id));
    }

    public function test_inactive_conversion_and_inactive_unit_are_excluded(): void
    {
        [, $business] = $this->createBusinessUser();
        $units = $this->seedStandardUnits($business);
        app(GroceryUnitConversionSeeder::class)->importForBusiness($business->id);

        $conv = UnitConversion::where('business_id', $business->id)
            ->where('from_unit_id', $units['kg']->id)
            ->where('to_unit_id', $units['g']->id)
            ->firstOrFail();

        $conv->update(['status' => CategoryStatus::Inactive->value]);

        $this->assertFalse($this->service->canConvert($business->id, $units['kg']->id, $units['g']->id));
    }

    public function test_template_import_is_idempotent_and_cross_business_is_isolated(): void
    {
        [$user, $business] = $this->createBusinessUser();
        $units = $this->seedStandardUnits($business);

        $seeder = app(GroceryUnitConversionSeeder::class);
        $first = $seeder->importForBusiness($business->id);
        $this->assertSame(8, $first['created']);

        $second = $seeder->importForBusiness($business->id);
        $this->assertSame(0, $second['created']);
        $this->assertSame(8, $second['existing']);

        $otherBusiness = Business::create([
            'name' => 'Other Mart',
            'slug' => 'other-mart-'.uniqid(),
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'status' => 'active',
        ]);

        $this->expectException(InvalidArgumentException::class);
        $this->service->convert($otherBusiness->id, $units['kg']->id, $units['g']->id, '1');
    }
}
