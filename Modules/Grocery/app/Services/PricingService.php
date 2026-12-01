<?php

namespace Modules\Grocery\Services;

use InvalidArgumentException;
use Modules\Business\Models\Shop;
use Modules\Grocery\Contracts\PricingCostProvider;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Models\VariantPrice;
use Modules\Grocery\Models\VariantUnit;

class PricingService
{
    public const INTERNAL_SCALE = 12;

    public function __construct(
        protected PricingCostProvider $costProvider,
        protected UnitConversionService $conversionService
    ) {}

    public function calculateSuggestedPrice(
        string $cost,
        string $method,
        ?string $value = null,
        string $roundingMethod = 'none'
    ): array {
        $normCost = $this->conversionService->normalizeQuantity($cost);
        $rawPrice = match ($method) {
            'fixed_profit' => bcadd($normCost, $this->conversionService->normalizeQuantity($value ?? '0'), self::INTERNAL_SCALE),
            'markup_percentage' => $this->calculateMarkupPrice($normCost, $value ?? '0'),
            'target_margin' => $this->calculateMarginPrice($normCost, $value ?? '0'),
            default => throw new InvalidArgumentException("Unsupported calculation method: {$method}."),
        };

        $roundedPrice = $this->applyRounding($rawPrice, $roundingMethod);

        $markupPct = bccomp($normCost, '0', self::INTERNAL_SCALE) > 0
            ? bcmul(bcdiv(bcsub($roundedPrice, $normCost, self::INTERNAL_SCALE), $normCost, self::INTERNAL_SCALE), '100', 2)
            : null;

        $marginPct = bccomp($roundedPrice, '0', self::INTERNAL_SCALE) > 0
            ? bcmul(bcdiv(bcsub($roundedPrice, $normCost, self::INTERNAL_SCALE), $roundedPrice, self::INTERNAL_SCALE), '100', 2)
            : null;

        return [
            'cost' => $normCost,
            'raw_price' => $this->conversionService->trimDecimal($rawPrice),
            'rounded_price' => $this->conversionService->trimDecimal($roundedPrice),
            'estimated_markup_pct' => $markupPct,
            'estimated_margin_pct' => $marginPct,
        ];
    }

    public function resolveSellingPrice(
        int $businessId,
        int $variantId,
        string $channel = 'retail',
        ?int $variantUnitId = null,
        string $quantityInBaseUnit = '1'
    ): array {
        $variant = ProductVariant::query()->forBusiness($businessId)->find($variantId);
        if (! $variant) {
            throw new InvalidArgumentException('Variant does not belong to this business.');
        }

        $now = now();
        $baseQuery = VariantPrice::query()
            ->forBusiness($businessId)
            ->where('variant_id', $variantId)
            ->where('pricing_channel', $channel)
            ->where('status', CategoryStatus::Active->value)
            ->where('effective_from', '<=', $now)
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>=', $now));

        // 1. Explicit unit price
        if ($variantUnitId !== null) {
            $unitPrice = (clone $baseQuery)->where('variant_unit_id', $variantUnitId)->latest('effective_from')->first();
            if ($unitPrice) {
                if ($channel === 'wholesale' && $unitPrice->minimum_quantity !== null) {
                    if (bccomp($quantityInBaseUnit, $unitPrice->minimum_quantity, self::INTERNAL_SCALE) < 0) {
                        return [
                            'available' => false,
                            'status' => 'below_wholesale_minimum',
                            'minimum_quantity' => $unitPrice->minimum_quantity,
                            'price' => null,
                        ];
                    }
                }

                return [
                    'available' => true,
                    'status' => 'approved_active',
                    'price' => $this->conversionService->trimDecimal($unitPrice->approved_selling_price),
                    'source' => 'explicit_unit',
                ];
            }
        }

        // 2. Base unit price converted to requested unit
        $basePrice = (clone $baseQuery)->whereNull('variant_unit_id')->latest('effective_from')->first();
        if (! $basePrice) {
            return [
                'available' => false,
                'status' => 'price_not_configured',
                'price' => null,
            ];
        }

        if ($channel === 'wholesale' && $basePrice->minimum_quantity !== null) {
            if (bccomp($quantityInBaseUnit, $basePrice->minimum_quantity, self::INTERNAL_SCALE) < 0) {
                return [
                    'available' => false,
                    'status' => 'below_wholesale_minimum',
                    'minimum_quantity' => $basePrice->minimum_quantity,
                    'price' => null,
                ];
            }
        }

        $price = $basePrice->approved_selling_price;
        if ($variantUnitId !== null) {
            $vu = VariantUnit::query()->forBusiness($businessId)->where('variant_id', $variantId)->find($variantUnitId);
            if (! $vu) {
                throw new InvalidArgumentException('Invalid variant unit.');
            }
            $ratio = bcdiv($vu->numerator, $vu->denominator, self::INTERNAL_SCALE);
            $price = bcmul($price, $ratio, self::INTERNAL_SCALE);
        }

        return [
            'available' => true,
            'status' => 'approved_active',
            'price' => $this->conversionService->trimDecimal($price),
            'source' => 'base_converted',
        ];
    }

    public function applyRounding(string $amount, string $method): string
    {
        return match ($method) {
            'nearest_paisa' => number_format((float) $amount, 2, '.', ''),
            'nearest_taka' => (string) round((float) $amount, 0),
            'ceil_1' => (string) ceil((float) $amount),
            'ceil_5' => (string) (ceil((float) $amount / 5) * 5),
            'ceil_10' => (string) (ceil((float) $amount / 10) * 10),
            default => $amount,
        };
    }

    protected function calculateMarkupPrice(string $cost, string $markupPct): string
    {
        $pct = $this->conversionService->normalizeQuantity($markupPct);
        $multiplier = bcadd('1', bcdiv($pct, '100', self::INTERNAL_SCALE), self::INTERNAL_SCALE);

        return bcmul($cost, $multiplier, self::INTERNAL_SCALE);
    }

    protected function calculateMarginPrice(string $cost, string $marginPct): string
    {
        $pct = $this->conversionService->normalizeQuantity($marginPct);
        if (bccomp($pct, '100', self::INTERNAL_SCALE) >= 0) {
            throw new InvalidArgumentException('Target gross margin must be less than 100%.');
        }

        $divisor = bcsub('1', bcdiv($pct, '100', self::INTERNAL_SCALE), self::INTERNAL_SCALE);

        return bcdiv($cost, $divisor, self::INTERNAL_SCALE);
    }

    public function resolveShopSellingPrice(
        int $businessId,
        int $shopId,
        int $variantId,
        string $channel = 'retail',
        ?int $variantUnitId = null,
        string $quantityInBaseUnit = '1'
    ): array {
        $shop = Shop::query()->where('business_id', $businessId)->find($shopId);
        if (! $shop) {
            throw new InvalidArgumentException('Shop does not belong to this business.');
        }

        $now = now();
        $shopQuery = ShopVariantPrice::query()
            ->forBusiness($businessId)
            ->forShop($shopId)
            ->where('variant_id', $variantId)
            ->where('pricing_channel', $channel)
            ->where('status', CategoryStatus::Active->value)
            ->where('effective_from', '<=', $now)
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>=', $now));

        $override = null;
        if ($variantUnitId !== null) {
            $override = (clone $shopQuery)->where('variant_unit_id', $variantUnitId)->latest('effective_from')->first();
        }
        if (! $override) {
            $override = (clone $shopQuery)->whereNull('variant_unit_id')->latest('effective_from')->first();
        }

        if (! $override || $override->pricing_mode === 'inherit') {
            $businessRes = $this->resolveSellingPrice($businessId, $variantId, $channel, $variantUnitId, $quantityInBaseUnit);

            return [
                ...$businessRes,
                'scope' => 'business_inherited',
                'pricing_mode' => 'inherit',
                'shop_id' => $shopId,
            ];
        }

        if ($channel === 'wholesale' && $override->minimum_quantity !== null) {
            if (bccomp($quantityInBaseUnit, $override->minimum_quantity, self::INTERNAL_SCALE) < 0) {
                return [
                    'available' => false,
                    'status' => 'below_wholesale_minimum',
                    'minimum_quantity' => $override->minimum_quantity,
                    'price' => null,
                    'scope' => 'shop_override',
                    'pricing_mode' => $override->pricing_mode,
                    'shop_id' => $shopId,
                ];
            }
        }

        if ($override->pricing_mode === 'manual_override') {
            return [
                'available' => true,
                'status' => 'approved_active',
                'price' => $this->conversionService->trimDecimal((string) $override->manual_price),
                'scope' => 'shop_override',
                'pricing_mode' => 'manual_override',
                'shop_id' => $shopId,
            ];
        }

        $businessRes = $this->resolveSellingPrice($businessId, $variantId, $channel, $variantUnitId, $quantityInBaseUnit);
        if (! ($businessRes['available'] ?? false)) {
            return [
                ...$businessRes,
                'scope' => 'shop_override',
                'pricing_mode' => $override->pricing_mode,
                'shop_id' => $shopId,
            ];
        }

        $basePrice = (string) $businessRes['price'];
        $computed = match ($override->pricing_mode) {
            'fixed_adjustment' => bcadd($basePrice, (string) ($override->adjustment_amount ?? '0'), self::INTERNAL_SCALE),
            'percentage_adjustment' => bcmul(
                $basePrice,
                bcadd('1', bcdiv((string) ($override->adjustment_percentage ?? '0'), '100', self::INTERNAL_SCALE), self::INTERNAL_SCALE),
                self::INTERNAL_SCALE
            ),
            default => $basePrice,
        };

        return [
            'available' => true,
            'status' => 'approved_active',
            'price' => $this->conversionService->trimDecimal($computed),
            'scope' => 'shop_override',
            'pricing_mode' => $override->pricing_mode,
            'shop_id' => $shopId,
        ];
    }
}
