<?php

namespace Modules\Grocery\Enums;

enum BarcodeSymbology: string
{
    case Ean13 = 'ean13';
    case Ean8 = 'ean8';
    case Upca = 'upca';
    case Code128 = 'code128';

    public function label(): string
    {
        return match ($this) {
            self::Ean13 => 'EAN-13',
            self::Ean8 => 'EAN-8',
            self::Upca => 'UPC-A',
            self::Code128 => 'Code 128',
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $s): array => [
                'value' => $s->value,
                'label' => $s->label(),
            ],
            self::cases()
        );
    }
}
