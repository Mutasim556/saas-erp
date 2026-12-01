<?php

namespace Modules\Grocery\Enums;

enum CostingMethod: string
{
    case WeightedAverage = 'weighted_average';
    case Fifo = 'fifo';

    public function label(): string
    {
        return match ($this) {
            self::WeightedAverage => 'Moving Weighted Average',
            self::Fifo => 'FIFO (First In, First Out)',
        };
    }
}
