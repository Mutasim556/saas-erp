<?php

namespace Modules\Grocery\Enums;

enum UnitType: string
{
    case Weight = 'weight';
    case Volume = 'volume';
    case Count = 'count';
    case Length = 'length';
    case Package = 'package';
    case Custom = 'custom';

    public function label(): string
    {
        return match ($this) {
            self::Weight => 'Weight',
            self::Volume => 'Volume',
            self::Count => 'Count',
            self::Length => 'Length',
            self::Package => 'Package',
            self::Custom => 'Custom',
        };
    }

    public function labelBn(): string
    {
        return match ($this) {
            self::Weight => 'ওজন',
            self::Volume => 'আয়তন',
            self::Count => 'সংখ্যা',
            self::Length => 'দৈর্ঘ্য',
            self::Package => 'প্যাকেজ',
            self::Custom => 'কাস্টম',
        };
    }

    public function defaultAllowDecimal(): bool
    {
        return match ($this) {
            self::Weight, self::Volume, self::Length => true,
            self::Count, self::Package, self::Custom => false,
        };
    }

    public function defaultPrecision(): int
    {
        return match ($this) {
            self::Weight, self::Volume => 3,
            self::Length => 2,
            self::Count, self::Package, self::Custom => 0,
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
                'label_bn' => $type->labelBn(),
                'default_allow_decimal' => $type->defaultAllowDecimal(),
                'default_precision' => $type->defaultPrecision(),
            ],
            self::cases()
        );
    }
}
