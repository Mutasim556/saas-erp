<?php

namespace Modules\Grocery\Enums;

enum ProductStructure: string
{
    case Simple = 'simple';
    case Variable = 'variable';

    public function label(): string
    {
        return match ($this) {
            self::Simple => 'Simple Product',
            self::Variable => 'Variable Product',
        };
    }

    public function labelBn(): string
    {
        return match ($this) {
            self::Simple => 'একক পণ্য',
            self::Variable => 'ভ্যারিয়েন্টযুক্ত পণ্য',
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $s): array => [
                'value' => $s->value,
                'label' => $s->label(),
                'label_bn' => $s->labelBn(),
            ],
            self::cases()
        );
    }
}
