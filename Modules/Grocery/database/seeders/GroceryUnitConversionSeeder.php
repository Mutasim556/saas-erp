<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Business\Models\Business;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\UnitConversion;
use Modules\Grocery\Support\StandardUnitConversionTemplates;

class GroceryUnitConversionSeeder extends Seeder
{
    public function importForBusiness(int $businessId, ?int $userId = null): array
    {
        $summary = [
            'created' => 0,
            'existing' => 0,
            'skipped' => 0,
            'conflicting' => 0,
            'missing_units' => [],
        ];

        $units = Unit::query()
            ->forBusiness($businessId)
            ->get()
            ->keyBy(fn (Unit $unit) => strtolower($unit->short_name));

        foreach (StandardUnitConversionTemplates::all() as $template) {
            $fromUnit = $units->get(strtolower($template['from_short_name']));
            $toUnit = $units->get(strtolower($template['to_short_name']));

            if (! $fromUnit || ! $toUnit) {
                $summary['skipped']++;
                $summary['missing_units'][] = "{$template['from_short_name']} -> {$template['to_short_name']}";

                continue;
            }

            $existing = UnitConversion::query()
                ->forBusiness($businessId)
                ->where('from_unit_id', $fromUnit->id)
                ->where('to_unit_id', $toUnit->id)
                ->first();

            if ($existing) {
                $summary['existing']++;

                continue;
            }

            $reverse = UnitConversion::query()
                ->forBusiness($businessId)
                ->where('from_unit_id', $toUnit->id)
                ->where('to_unit_id', $fromUnit->id)
                ->first();

            if ($reverse) {
                $summary['conflicting']++;

                continue;
            }

            UnitConversion::create([
                'business_id' => $businessId,
                'from_unit_id' => $fromUnit->id,
                'to_unit_id' => $toUnit->id,
                'numerator' => $template['numerator'],
                'denominator' => $template['denominator'],
                'conversion_type' => 'standard',
                'is_system_defined' => true,
                'description' => $template['description'],
                'status' => CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            $summary['created']++;
        }

        return $summary;
    }

    public function run(): void
    {
        foreach (Business::query()->get() as $business) {
            $this->importForBusiness($business->id);
        }
    }
}
