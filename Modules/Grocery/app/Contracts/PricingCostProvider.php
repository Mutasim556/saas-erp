<?php

namespace Modules\Grocery\Contracts;

interface PricingCostProvider
{
    public function getCostPerBaseUnit(int $businessId, int $variantId, string $costBasis = 'weighted_average'): array;
}
