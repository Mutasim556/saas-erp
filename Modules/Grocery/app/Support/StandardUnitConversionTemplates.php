<?php

namespace Modules\Grocery\Support;

use Modules\Grocery\Enums\UnitType;

class StandardUnitConversionTemplates
{
    public static function all(): array
    {
        return [
            [
                'from_short_name' => 'ton',
                'to_short_name' => 'kg',
                'unit_type' => UnitType::Weight->value,
                'numerator' => '1000',
                'denominator' => '1',
                'description' => '1 Metric Ton = 1,000 Kilograms',
            ],
            [
                'from_short_name' => 'kg',
                'to_short_name' => 'g',
                'unit_type' => UnitType::Weight->value,
                'numerator' => '1000',
                'denominator' => '1',
                'description' => '1 Kilogram = 1,000 Grams',
            ],
            [
                'from_short_name' => 'g',
                'to_short_name' => 'mg',
                'unit_type' => UnitType::Weight->value,
                'numerator' => '1000',
                'denominator' => '1',
                'description' => '1 Gram = 1,000 Milligrams',
            ],
            [
                'from_short_name' => 'L',
                'to_short_name' => 'mL',
                'unit_type' => UnitType::Volume->value,
                'numerator' => '1000',
                'denominator' => '1',
                'description' => '1 Litre = 1,000 Millilitres',
            ],
            [
                'from_short_name' => 'doz',
                'to_short_name' => 'pcs',
                'unit_type' => UnitType::Count->value,
                'numerator' => '12',
                'denominator' => '1',
                'description' => '1 Dozen = 12 Pieces',
            ],
            [
                'from_short_name' => 'pair',
                'to_short_name' => 'pcs',
                'unit_type' => UnitType::Count->value,
                'numerator' => '2',
                'denominator' => '1',
                'description' => '1 Pair = 2 Pieces',
            ],
            [
                'from_short_name' => 'gross',
                'to_short_name' => 'pcs',
                'unit_type' => UnitType::Count->value,
                'numerator' => '144',
                'denominator' => '1',
                'description' => '1 Gross = 144 Pieces',
            ],
            [
                'from_short_name' => 'm',
                'to_short_name' => 'cm',
                'unit_type' => UnitType::Length->value,
                'numerator' => '100',
                'denominator' => '1',
                'description' => '1 Metre = 100 Centimetres',
            ],
        ];
    }
}
