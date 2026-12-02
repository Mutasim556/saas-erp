<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use InvalidArgumentException;
use Modules\Business\Models\Shop;
use Modules\Grocery\Contracts\PricingCostProvider;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\PriceChangeRequest;
use Modules\Grocery\Models\PricingPolicy;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;

class CustomerGroupPricingService
{
    public const INTERNAL_SCALE = 12;

    public function __construct(
        protected PricingService $corePricingService,
        protected PricingCostProvider $costProvider,
        protected UnitConversionService $conversionService,
    ) {}

    /**
     * Authoritative POS & ERP price resolution for a variant, customer/group, shop, unit, and quantity.
     *
     * @return array<string, mixed>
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
        ?string $combinedBaseQuantity = null,
        ?int $batchId = null,
        bool $includeConfidential = false,
        bool $allowManualTierOverride = true,
    ): array {
        $asOf ??= now();
        $warnings = [];

        $variant = ProductVariant::query()
            ->where('business_id', $businessId)
            ->with(['baseUnit:id,name,short_name', 'variantUnits.unit:id,name,short_name'])
            ->find($variantId);

        if (! $variant) {
            throw new InvalidArgumentException('Variant does not belong to this business.');
        }

        if ($shopId !== null) {
            $shopExists = Shop::query()->where('business_id', $businessId)->where('id', $shopId)->exists();
            if (! $shopExists) {
                throw new InvalidArgumentException('Shop does not belong to this business.');
            }
        }

        if ($customer !== null && (int) $customer->business_id !== $businessId) {
            throw new InvalidArgumentException('Customer does not belong to this business.');
        }

        $variantUnit = $variantUnitId !== null
            ? $variant->variantUnits->firstWhere('id', $variantUnitId)
            : null;

        if ($variantUnitId !== null && ! $variantUnit) {
            throw new InvalidArgumentException('Invalid variant unit for this business/variant.');
        }

        $unitFactor = '1.000000000000';
        if ($variantUnit) {
            $denom = (string) ($variantUnit->denominator ?? '1');
            $unitFactor = bccomp($denom, '0', self::INTERNAL_SCALE) > 0
                ? bcdiv((string) ($variantUnit->numerator ?? '1'), $denom, self::INTERNAL_SCALE)
                : '1.000000000000';
        }

        $normQty = $this->conversionService->normalizeQuantity($quantity);
        $lineBaseQty = bcmul($normQty, $unitFactor, self::INTERNAL_SCALE);
        $effectiveBaseQty = $combinedBaseQuantity !== null
            ? $this->conversionService->normalizeQuantity($combinedBaseQuantity)
            : $lineBaseQty;

        [$tier, $tierSource, $tierAuthorized, $tierWarning] = $this->resolveTier(
            $customer,
            $group,
            $explicitTierOverride,
            $allowManualTierOverride,
        );

        if ($tierWarning !== null) {
            $warnings[] = $tierWarning;
        }

        if (! $tierAuthorized) {
            return $this->buildErrorResult(
                status: 'tier_not_authorized',
                tier: $tier,
                tierSource: $tierSource,
                warnings: $warnings,
                explanation: $tierWarning ?? 'Manual tier override is not authorized for this customer or user.',
            );
        }

        // Lookup precedence:
        // 1. Shop unit override -> 2. Shop base override -> 3. Business unit price -> 4. Business base price (converted)
        $businessUnitRecord = $variantUnitId !== null
            ? $this->findActiveBusinessPrice($businessId, $variantId, $tier, $variantUnitId, $asOf)
            : null;
        $businessBaseRecord = $this->findActiveBusinessPrice($businessId, $variantId, $tier, null, $asOf);

        $shopUnitRecord = ($shopId !== null && $variantUnitId !== null)
            ? $this->findActiveShopPrice($businessId, $shopId, $variantId, $tier, $variantUnitId, $asOf)
            : null;
        $shopBaseRecord = $shopId !== null
            ? $this->findActiveShopPrice($businessId, $shopId, $variantId, $tier, null, $asOf)
            : null;

        $activeShopRecord = $shopUnitRecord ?? $shopBaseRecord;
        $activeBusinessRecord = $businessUnitRecord ?? $businessBaseRecord;

        $businessPrice = $this->resolveBusinessRecordPrice($activeBusinessRecord, $businessUnitRecord === null && $variantUnitId !== null ? $unitFactor : null);

        $pendingApproval = PriceChangeRequest::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('pricing_channel', $tier)
            ->where('status', 'pending')
            ->when(
                $variantUnitId !== null,
                fn ($q) => $q->where(fn ($sub) => $sub->where('variant_unit_id', $variantUnitId)->orWhereNull('variant_unit_id')),
                fn ($q) => $q->whereNull('variant_unit_id')
            )
            ->latest('id')
            ->first();

        $resolvedPrice = null;
        $priceSource = null;
        $policyId = null;
        $policyRecord = null;
        $effectiveDate = null;
        $minimumSellingPrice = $activeShopRecord?->minimum_selling_price;
        $shopOverridePrice = null;
        $minQtyRecord = null;

        if ($activeShopRecord && $activeShopRecord->pricing_mode !== 'inherit') {
            $mode = $activeShopRecord->pricing_mode;
            $minQtyRecord = $activeShopRecord;
            $effectiveDate = $activeShopRecord->effective_from?->toIso8601String();
            $policyId = $activeShopRecord->pricing_policy_id;

            if ($mode === 'manual_override' || $mode === 'manual') {
                $shopOverridePrice = $activeShopRecord->manual_price;
                if ($shopOverridePrice !== null && $shopUnitRecord === null && $variantUnitId !== null) {
                    $shopOverridePrice = bcmul((string) $shopOverridePrice, $unitFactor, self::INTERNAL_SCALE);
                }
                $resolvedPrice = $shopOverridePrice;
                $priceSource = 'shop_override';
            } elseif ($mode === 'fixed_adjustment' || $mode === 'percentage_adjustment') {
                if ($businessPrice === null) {
                    return $this->buildErrorResult(
                        status: 'price_not_configured',
                        tier: $tier,
                        tierSource: $tierSource,
                        warnings: ["Business base {$tier} price is not configured for shop adjustment."],
                        explanation: "Cannot apply shop {$mode} without an active business {$tier} price.",
                        pendingApproval: $pendingApproval,
                    );
                }

                $computed = $mode === 'fixed_adjustment'
                    ? bcadd($businessPrice, (string) ($activeShopRecord->adjustment_amount ?? '0'), self::INTERNAL_SCALE)
                    : bcmul(
                        $businessPrice,
                        bcadd('1', bcdiv((string) ($activeShopRecord->adjustment_percentage ?? '0'), '100', self::INTERNAL_SCALE), self::INTERNAL_SCALE),
                        self::INTERNAL_SCALE
                    );

                $shopOverridePrice = $computed;
                $resolvedPrice = $computed;
                $priceSource = 'shop_override';
            } elseif ($mode === 'independent_policy' && $activeShopRecord->pricing_policy_id) {
                $policyRecord = PricingPolicy::query()->forBusiness($businessId)->find($activeShopRecord->pricing_policy_id);
                if (! $policyRecord) {
                    return $this->buildErrorResult(
                        status: 'price_not_configured',
                        tier: $tier,
                        tierSource: $tierSource,
                        warnings: ['Shop pricing policy not found.'],
                        explanation: 'Assigned shop pricing policy could not be found.',
                    );
                }

                $costResult = $this->costProvider->getCostPerBaseUnit($businessId, $variantId, $policyRecord->cost_basis ?? 'weighted_average', $batchId);
                if (! ($costResult['available'] ?? false) || $costResult['cost_per_base_unit'] === null) {
                    return $this->buildErrorResult(
                        status: 'cost_unavailable',
                        tier: $tier,
                        tierSource: $tierSource,
                        warnings: ['Cost basis is unavailable for dynamic cost-dependent pricing.'],
                        explanation: 'Cannot calculate dynamic shop price without an authoritative cost basis.',
                        pendingApproval: $pendingApproval,
                    );
                }

                $calc = $this->calculateFromPolicy($policyRecord, (string) $costResult['cost_per_base_unit']);
                $computed = $variantUnitId !== null && $shopUnitRecord === null
                    ? bcmul($calc['rounded_price'], $unitFactor, self::INTERNAL_SCALE)
                    : $calc['rounded_price'];
                $shopOverridePrice = $computed;
                $resolvedPrice = $computed;
                $priceSource = 'shop_policy';
            }
        } elseif ($activeBusinessRecord !== null && $businessPrice !== null) {
            $minQtyRecord = $activeBusinessRecord;
            $resolvedPrice = $businessPrice;
            $priceSource = $businessUnitRecord !== null ? 'business_unit_price' : ($variantUnitId !== null ? 'business_base_converted' : 'business_price');
            $policyId = $activeBusinessRecord->pricing_policy_id;
            $effectiveDate = $activeBusinessRecord->effective_from?->toIso8601String();
        }

        if ($resolvedPrice === null) {
            return $this->buildErrorResult(
                status: 'price_not_configured',
                tier: $tier,
                tierSource: $tierSource,
                warnings: ["Price Not Configured for {$tier} tier."],
                explanation: "No active {$tier} price configured for this variant.",
                businessPrice: $businessPrice,
                shopOverridePrice: $shopOverridePrice,
                pendingApproval: $pendingApproval,
            );
        }

        $resolvedPrice = $this->conversionService->trimDecimal((string) $resolvedPrice);
        if ($businessPrice !== null) {
            $businessPrice = $this->conversionService->trimDecimal((string) $businessPrice);
        }
        if ($shopOverridePrice !== null) {
            $shopOverridePrice = $this->conversionService->trimDecimal((string) $shopOverridePrice);
        }

        // Minimum selling price protection check
        if ($minimumSellingPrice !== null && bccomp($resolvedPrice, (string) $minimumSellingPrice, self::INTERNAL_SCALE) < 0) {
            $warnings[] = "Resolved price (৳{$resolvedPrice}) is below minimum selling price (৳{$minimumSellingPrice}).";

            return $this->buildErrorResult(
                status: 'below_minimum_price',
                tier: $tier,
                tierSource: $tierSource,
                warnings: $warnings,
                explanation: "Resolved {$tier} price violates minimum selling price protection (৳{$minimumSellingPrice}).",
                businessPrice: $businessPrice,
                shopOverridePrice: $shopOverridePrice,
                minimumSellingPrice: $minimumSellingPrice,
                pendingApproval: $pendingApproval,
            );
        }

        // Wholesale minimum quantity eligibility check
        $minQty = $minQtyRecord?->minimum_quantity;
        if ($tier === 'wholesale' && $minQty !== null && bccomp((string) $minQty, '0', self::INTERNAL_SCALE) > 0) {
            $qtyToCompare = $minQtyRecord->variant_unit_id !== null
                ? $normQty
                : $effectiveBaseQty;

            if (bccomp($qtyToCompare, (string) $minQty, self::INTERNAL_SCALE) < 0) {
                $minTrimmed = $this->conversionService->trimDecimal((string) $minQty);
                $reqTrimmed = $this->conversionService->trimDecimal($qtyToCompare);
                $warnings[] = "Minimum quantity for {$tier} tier is {$minTrimmed} (current {$reqTrimmed}).";

                return $this->buildErrorResult(
                    status: 'below_wholesale_minimum',
                    tier: $tier,
                    tierSource: $tierSource,
                    warnings: $warnings,
                    explanation: "Quantity {$reqTrimmed} is below the wholesale minimum of {$minTrimmed}.",
                    businessPrice: $businessPrice,
                    shopOverridePrice: $shopOverridePrice,
                    minimumQuantity: $minTrimmed,
                    minimumSellingPrice: $minimumSellingPrice,
                    pendingApproval: $pendingApproval,
                );
            }
        }

        $policyRecord ??= $policyId ? PricingPolicy::query()->forBusiness($businessId)->find($policyId) : null;

        $result = [
            'status' => 'resolved',
            'currency' => 'BDT',
            'resolved_tier' => $tier,
            'tier_source' => $tierSource,
            'resolved_price' => $resolvedPrice,
            'price_source' => $priceSource,
            'pricing_policy_id' => $policyId,
            'pricing_policy_name' => $policyRecord?->name,
            'effective_date' => $effectiveDate,
            'business_price' => $businessPrice,
            'shop_override_price' => $shopOverridePrice,
            'minimum_quantity' => $minQty !== null ? $this->conversionService->trimDecimal((string) $minQty) : null,
            'minimum_selling_price' => $minimumSellingPrice !== null ? $this->conversionService->trimDecimal((string) $minimumSellingPrice) : null,
            'has_pending_approval' => $pendingApproval !== null,
            'pending_proposed_price' => $pendingApproval ? $this->conversionService->trimDecimal((string) $pendingApproval->proposed_selling_price) : null,
            'eligible' => true,
            'warnings' => $warnings,
            'explanation' => "Resolved {$tier} price (৳{$resolvedPrice}) from {$priceSource} via {$tierSource}.",
        ];

        if ($includeConfidential) {
            $costBasis = $policyRecord?->cost_basis ?? 'weighted_average';
            $costInfo = $this->costProvider->getCostPerBaseUnit($businessId, $variantId, $costBasis, $batchId);
            $costPerUnit = ($costInfo['available'] ?? false) && $costInfo['cost_per_base_unit'] !== null
                ? bcmul((string) $costInfo['cost_per_base_unit'], $unitFactor, self::INTERNAL_SCALE)
                : null;

            $markupPct = null;
            $marginPct = null;
            if ($costPerUnit !== null && bccomp($costPerUnit, '0', self::INTERNAL_SCALE) > 0 && bccomp($resolvedPrice, '0', self::INTERNAL_SCALE) > 0) {
                $markupPct = bcmul(bcdiv(bcsub($resolvedPrice, $costPerUnit, self::INTERNAL_SCALE), $costPerUnit, self::INTERNAL_SCALE), '100', 2);
                $marginPct = bcmul(bcdiv(bcsub($resolvedPrice, $costPerUnit, self::INTERNAL_SCALE), $resolvedPrice, self::INTERNAL_SCALE), '100', 2);
            }

            $result['confidential'] = [
                'cost_basis' => $costBasis,
                'cost_available' => (bool) ($costInfo['available'] ?? false),
                'cost_per_unit' => $costPerUnit !== null ? $this->conversionService->trimDecimal($costPerUnit) : null,
                'cost_source_reference' => $costInfo['source_reference'] ?? null,
                'pricing_method' => $policyRecord?->pricing_method ?? 'manual',
                'estimated_markup_pct' => $markupPct,
                'estimated_margin_pct' => $marginPct,
            ];
        }

        return $result;
    }

    /**
     * @return array{0: string, 1: string, 2: bool, 3: string|null}
     */
    private function resolveTier(
        ?Customer $customer,
        ?CustomerGroup $group,
        ?string $explicitTierOverride,
        bool $allowManualTierOverride,
    ): array {
        if ($explicitTierOverride === 'retail') {
            return ['retail', 'explicit_override', true, null];
        }

        if ($explicitTierOverride === 'wholesale') {
            if ($customer !== null && $customer->is_walk_in) {
                return ['wholesale', 'walk_in_blocked', false, 'Wholesale pricing is not permitted for Walk-in Customers.'];
            }

            if (! $allowManualTierOverride) {
                $customerEligible = $this->isCustomerWholesaleEligible($customer, $group);
                if (! $customerEligible) {
                    return ['wholesale', 'unauthorized_tier_override', false, 'Only authorized managers/owners can apply wholesale pricing for retail customers.'];
                }
            }

            return ['wholesale', 'explicit_override', true, null];
        }

        if ($customer !== null) {
            if ($customer->is_walk_in) {
                return ['retail', 'walk_in_protection', true, null];
            }

            $activeGroup = $group ?? ($customer->customerGroup && $customer->customerGroup->status === 'active'
                ? $customer->customerGroup
                : null);

            if (in_array($customer->pricing_preference, ['retail', 'wholesale'], true)) {
                if ($activeGroup === null || $customer->pricing_preference !== $activeGroup->pricing_preference) {
                    return [$customer->pricing_preference, 'customer_preference', true, null];
                }
            }

            if ($activeGroup !== null && in_array($activeGroup->pricing_preference, ['retail', 'wholesale'], true)) {
                return [$activeGroup->pricing_preference, 'customer_group', true, null];
            }
        }

        if ($group !== null && $group->status === 'active' && in_array($group->pricing_preference, ['retail', 'wholesale'], true)) {
            return [$group->pricing_preference, 'customer_group', true, null];
        }

        return ['retail', 'business_default', true, null];
    }

    public function isCustomerWholesaleEligible(?Customer $customer, ?CustomerGroup $group = null): bool
    {
        if ($customer === null || $customer->is_walk_in) {
            return false;
        }

        if ($customer->pricing_preference === 'wholesale') {
            return true;
        }

        $activeGroup = $group ?? ($customer->customerGroup && $customer->customerGroup->status === 'active'
            ? $customer->customerGroup
            : null);

        return $activeGroup !== null && $activeGroup->pricing_preference === 'wholesale';
    }

    private function resolveBusinessRecordPrice(?VariantPrice $record, ?string $unitFactor): ?string
    {
        if (! $record || $record->approved_selling_price === null) {
            return null;
        }

        $price = (string) $record->approved_selling_price;
        if ($unitFactor !== null) {
            $price = bcmul($price, $unitFactor, self::INTERNAL_SCALE);
        }

        return $price;
    }

    private function calculateFromPolicy(PricingPolicy $policy, string $cost): array
    {
        $value = match ($policy->pricing_method) {
            'fixed_profit' => (string) ($policy->fixed_profit_amount ?? '0'),
            'markup_percentage' => (string) ($policy->markup_percentage ?? '0'),
            'target_margin' => (string) ($policy->margin_percentage ?? '0'),
            default => throw new InvalidArgumentException("Policy method {$policy->pricing_method} is not dynamic."),
        };

        return $this->corePricingService->calculateSuggestedPrice(
            $cost,
            $policy->pricing_method,
            $value,
            $policy->rounding_method ?? 'none',
        );
    }

    private function buildErrorResult(
        string $status,
        string $tier,
        string $tierSource,
        array $warnings,
        string $explanation,
        ?string $businessPrice = null,
        ?string $shopOverridePrice = null,
        ?string $minimumQuantity = null,
        ?string $minimumSellingPrice = null,
        ?PriceChangeRequest $pendingApproval = null,
    ): array {
        return [
            'status' => $status,
            'currency' => 'BDT',
            'resolved_tier' => $tier,
            'tier_source' => $tierSource,
            'resolved_price' => null,
            'price_source' => null,
            'pricing_policy_id' => null,
            'pricing_policy_name' => null,
            'effective_date' => null,
            'business_price' => $businessPrice,
            'shop_override_price' => $shopOverridePrice,
            'minimum_quantity' => $minimumQuantity,
            'minimum_selling_price' => $minimumSellingPrice,
            'has_pending_approval' => $pendingApproval !== null,
            'pending_proposed_price' => $pendingApproval ? $this->conversionService->trimDecimal((string) $pendingApproval->proposed_selling_price) : null,
            'eligible' => false,
            'warnings' => $warnings,
            'explanation' => $explanation,
        ];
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
            ->when($variantUnitId === null, fn ($q) => $q->whereNull('variant_unit_id'))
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
            ->when($variantUnitId === null, fn ($q) => $q->whereNull('variant_unit_id'))
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $asOf))
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>=', $asOf))
            ->latest('id')
            ->first();
    }
}
