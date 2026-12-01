<?php

namespace Modules\Grocery\Services;

class LandedCostCalculator
{
    public const SCALE = 6;

    /**
     * Calculate landed acquisition value and effective base-unit cost.
     *
     * @return array{landed_value: string, effective_base_unit_cost: string}
     */
    public function calculate(
        string $grossAmount,
        string $discountAmount,
        string $nonrecoverableTax,
        string $allocatedExpenses,
        string $baseQuantity,
    ): array {
        $net = bcsub($grossAmount, $discountAmount, self::SCALE);
        $landed = bcadd(bcadd($net, $nonrecoverableTax, self::SCALE), $allocatedExpenses, self::SCALE);

        $unitCost = bccomp($baseQuantity, '0', self::SCALE) > 0
            ? bcdiv($landed, $baseQuantity, self::SCALE)
            : '0.000000';

        return [
            'landed_value' => $landed,
            'effective_base_unit_cost' => $unitCost,
        ];
    }
}
