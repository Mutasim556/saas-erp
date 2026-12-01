<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Contracts\PricingCostProvider;

class UnavailablePricingCostProvider implements PricingCostProvider
{
    public function getCostPerBaseUnit(int $businessId, int $variantId, string $costBasis = 'weighted_average'): array
    {
        return [
            'variant_id' => $variantId,
            'cost_per_base_unit' => null,
            'cost_basis' => $costBasis,
            'available' => false,
            'source_reference' => null,
            'calculated_at' => now()->toIso8601String(),
        ];
    }
}
