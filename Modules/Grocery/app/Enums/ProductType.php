<?php

namespace Modules\Grocery\Enums;

enum ProductType: string
{
    case Loose = 'loose';
    case Packaged = 'packaged';

    public function label(): string
    {
        return match ($this) {
            self::Loose => 'Loose Product',
            self::Packaged => 'Packaged Product',
        };
    }

    public function labelBn(): string
    {
        return match ($this) {
            self::Loose => 'খোলা পণ্য',
            self::Packaged => 'প্যাকেটজাত পণ্য',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::Loose => 'Products sold by measurable quantity or individual count, without requiring a fixed sealed retail package.',
            self::Packaged => 'Products sold as identifiable packages, bottles, boxes or other whole retail units.',
        };
    }

    public function examples(): array
    {
        return match ($this) {
            self::Loose => ['Rice', 'Flour', 'Sugar', 'Lentils', 'Loose spices', 'Vegetables', 'Loose cooking oil', 'Individually sold eggs'],
            self::Packaged => ['Packaged biscuits', 'Bottled cooking oil', 'Packaged spices', 'Noodles', 'Soap', 'Beverages'],
        };
    }

    public function compatibleUnitTypes(): array
    {
        return match ($this) {
            self::Loose => [
                UnitType::Weight->value,
                UnitType::Volume->value,
                UnitType::Count->value,
                UnitType::Length->value,
            ],
            self::Packaged => [
                UnitType::Package->value,
                UnitType::Count->value,
            ],
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
                'label_bn' => $type->labelBn(),
                'description' => $type->description(),
                'examples' => $type->examples(),
                'compatible_unit_types' => $type->compatibleUnitTypes(),
            ],
            self::cases()
        );
    }
}
