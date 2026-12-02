<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\VariantPrice;

class CustomerGroupPricingService
{
    /**
     * Deterministic, read-only pricing resolution for a customer or customer group.
     *
     * @return array{
     *   status: string,
     *   resolved_tier: string,
     *   tier_source: string,
     *   resolved_price: string|null,
     *   price_source: string|null,
     *   business_price: string|null,
     *   shop_override_price: string|null,
     *   eligible: bool,
     *   warnings: array<int, string>,
     *   explanation: string
     * }
     */
    public function resolvePrice(
        int $businessId,
        int $variantId,
        ?Customer $customer = null,
        ?CustomerGroup $group = null,
        ?int $shopId = null,
        ?int $variantUnitId = null,
        string $quantity = '1',
        ?Carbon $asOf = null,
        ?string $explicitTierOverride = null,
    ): array {
        $asOf ??= now();
        $warnings = [];

        [$tier, $tierSource] = $this->resolveTier($customer, $group, $explicitTierOverride);

        $businessPriceRecord = $this->findActiveBusinessPrice($businessId, $variantId, $tier, $variantUnitId, $asOf);
        $shopPriceRecord = $shopId !== null
            ? $this->findActiveShopPrice($businessId, $shopId, $variantId, $tier, $variantUnitId, $asOf)
            : null;

        $businessPrice = $businessPriceRecord?->approved_selling_price;
        $shopOverridePrice = $shopPriceRecord?->manual_price;

        $activeRecord = $shopPriceRecord ?? $businessPriceRecord;
        $resolvedPrice = $shopPriceRecord ? $shopOverridePrice : $businessPrice;
        $priceSource = $shopPriceRecord ? 'shop_override' : ($businessPriceRecord ? 'business_price' : null);

        if ($activeRecord === null || $resolvedPrice === null) {
            return [
                'status' => 'price_not_configured',
                'resolved_tier' => $tier,
                'tier_source' => $tierSource,
                'resolved_price' => null,
                'price_source' => null,
                'business_price' => $businessPrice,
                'shop_override_price' => $shopOverridePrice,
                'eligible' => false,
                'warnings' => ["Price Not Configured for {$tier} tier."],
                'explanation' => "No active {$tier} price configured for this variant.",
            ];
        }

        $minQty = $activeRecord->minimum_quantity ?? '1';
        if (bccomp($quantity, (string) $minQty, 6) < 0) {
            $warnings[] = "Minimum quantity for {$tier} tier is {$minQty} (requested {$quantity}).";

            return [
                'status' => 'eligibility_failed',
                'resolved_tier' => $tier,
                'tier_source' => $tierSource,
                'resolved_price' => null,
                'price_source' => $priceSource,
                'business_price' => $businessPrice,
                'shop_override_price' => $shopOverridePrice,
                'eligible' => false,
                'warnings' => $warnings,
                'explanation' => "Quantity {$quantity} is below the {$tier} minimum of {$minQty}.",
            ];
        }

        return [
            'status' => 'resolved',
            'resolved_tier' => $tier,
            'tier_source' => $tierSource,
            'resolved_price' => $resolvedPrice,
            'price_source' => $priceSource,
            'business_price' => $businessPrice,
            'shop_override_price' => $shopOverridePrice,
            'eligible' => true,
            'warnings' => $warnings,
            'explanation' => "Resolved {$tier} price ({$resolvedPrice} BDT) from {$priceSource} via {$tierSource}.",
        ];
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function resolveTier(?Customer $customer, ?CustomerGroup $group, ?string $explicitTierOverride): array
    {
        if (in_array($explicitTierOverride, ['retail', 'wholesale'], true)) {
            return [$explicitTierOverride, 'explicit_override'];
        }

        if ($customer !== null) {
            if ($customer->is_walk_in) {
                return ['retail', 'walk_in_protection'];
            }

            $activeGroup = $group ?? ($customer->customerGroup && $customer->customerGroup->status === 'active'
                ? $customer->customerGroup
                : null);

            if (in_array($customer->pricing_preference, ['retail', 'wholesale'], true)) {
                if ($activeGroup === null || $customer->pricing_preference !== $activeGroup->pricing_preference) {
                    return [$customer->pricing_preference, 'customer_preference'];
                }
            }

            if ($activeGroup !== null && in_array($activeGroup->pricing_preference, ['retail', 'wholesale'], true)) {
                return [$activeGroup->pricing_preference, 'customer_group'];
            }
        }

        if ($group !== null && $group->status === 'active' && in_array($group->pricing_preference, ['retail', 'wholesale'], true)) {
            return [$group->pricing_preference, 'customer_group'];
        }

        return ['retail', 'business_default'];
    }

    private function findActiveBusinessPrice(
        int $businessId,
        int $variantId,
        string $tier,
        ?int $variantUnitId,
        Carbon $asOf,
    ): ?VariantPrice {
        return VariantPrice::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('pricing_channel', $tier)
            ->where('status', CategoryStatus::Active->value)
            ->when($variantUnitId !== null, fn ($q) => $q->where('variant_unit_id', $variantUnitId))
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $asOf))
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>=', $asOf))
            ->latest('id')
            ->first();
    }

    private function findActiveShopPrice(
        int $businessId,
        int $shopId,
        int $variantId,
        string $tier,
        ?int $variantUnitId,
        Carbon $asOf,
    ): ?ShopVariantPrice {
        return ShopVariantPrice::query()
            ->where('business_id', $businessId)
            ->where('shop_id', $shopId)
            ->where('variant_id', $variantId)
            ->where('pricing_channel', $tier)
            ->where('status', CategoryStatus::Active->value)
            ->when($variantUnitId !== null, fn ($q) => $q->where('variant_unit_id', $variantUnitId))
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $asOf))
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>=', $asOf))
            ->latest('id')
            ->first();
    }
}
