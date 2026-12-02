<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\VariantUnit;

class PosSalesUnitService
{
    public const SCALE = 6;

    public function __construct(
        protected UnitConversionService $unitConversionService,
        protected CustomerGroupPricingService $pricingService,
    ) {}

    /**
     * Validate whether a computed base inventory quantity is representable in the base unit's precision.
     */
    public function isBaseQuantityRepresentable(ProductVariant $variant, string $baseQty): array
    {
        $baseUnit = $variant->baseUnit;
        $isPackaged = ($variant->product?->product_type ?? 'loose') === 'packaged';
        $baseAllowDecimal = ! $isPackaged && (bool) ($baseUnit?->allow_decimal ?? false);
        $basePrecision = $baseAllowDecimal ? (int) ($baseUnit?->decimal_precision ?? 3) : 0;

        $trimmed = rtrim(rtrim($baseQty, '0'), '.');
        $dotPos = strpos($trimmed, '.');
        $decimals = $dotPos === false ? 0 : strlen($trimmed) - $dotPos - 1;

        if (! $baseAllowDecimal && $decimals > 0) {
            return [
                'valid' => false,
                'message' => "Conversion yields fractional base inventory ({$trimmed} {$baseUnit?->short_name}), which is not allowed for discrete inventory.",
            ];
        }

        if ($baseAllowDecimal && $decimals > $basePrecision) {
            return [
                'valid' => false,
                'message' => "Base inventory ({$trimmed} {$baseUnit?->short_name}) exceeds allowed precision of {$basePrecision} decimal places.",
            ];
        }

        return ['valid' => true, 'message' => null];
    }

    /**
     * Calculate sell-by-monetary-amount quantity with downward rounding to permitted increment
     * and half-up paisa rounding for the final pre-discount line amount.
     *
     * @return array<string, mixed>
     */
    public function calculateByAmount(
        int $businessId,
        ProductVariant $variant,
        ?VariantUnit $variantUnit,
        string $requestedAmount,
        ?Customer $customer = null,
        ?int $shopId = null,
        ?string $pricingMode = null,
    ): array {
        $isPackaged = ($variant->product?->product_type ?? 'loose') === 'packaged';
        $unitModel = $variantUnit?->unit ?? $variant->baseUnit;
        $allowDecimal = ! $isPackaged && (bool) ($unitModel?->allow_decimal ?? false);
        $precision = $allowDecimal ? (int) ($unitModel?->decimal_precision ?? 3) : 0;

        if ($isPackaged || ! $allowDecimal) {
            return [
                'allowed' => false,
                'message' => 'Sell-by-amount is only supported for decimal loose products.',
            ];
        }

        $reqAmt = number_format((float) $requestedAmount, 2, '.', '');
        if (bccomp($reqAmt, '0', 2) <= 0) {
            return [
                'allowed' => false,
                'message' => 'Requested monetary amount must be greater than zero.',
            ];
        }

        $explicitTier = in_array($pricingMode, ['retail', 'wholesale'], true) ? $pricingMode : null;
        $priceInfo = $this->pricingService->resolvePrice(
            $businessId,
            $variant->id,
            $customer,
            null,
            $shopId,
            $variantUnit?->id,
            '1',
            null,
            $explicitTier,
        );

        if ($variantUnit && $priceInfo['status'] !== 'resolved') {
            $num = (string) ($variantUnit->numerator ?? '1');
            $den = (string) ($variantUnit->denominator ?? '1');
            $factor = bccomp($den, '0', self::SCALE) > 0 ? bcdiv($num, $den, self::SCALE) : '1.000000';
            if (bccomp($factor, '1', self::SCALE) === 0) {
                $priceInfo = $this->pricingService->resolvePrice($businessId, $variant->id, $customer, null, $shopId, null, '1', null, $explicitTier);
            }
        }

        if ($priceInfo['status'] !== 'resolved' || $priceInfo['resolved_price'] === null || bccomp((string) $priceInfo['resolved_price'], '0', self::SCALE) <= 0) {
            return [
                'allowed' => false,
                'message' => 'Selling price is not configured for this unit.',
            ];
        }

        $unitPrice = (string) $priceInfo['resolved_price'];
        $rawQty = bcdiv($reqAmt, $unitPrice, 12);

        // Downward rounding to permitted precision increment (e.g. 0.001 kg = 1 gram)
        $scaleFactor = bcpow('10', (string) $precision, 0);
        $scaled = bcmul($rawQty, $scaleFactor, 6);
        $flooredSteps = (string) floor((float) $scaled);
        $roundedQty = bcdiv($flooredSteps, $scaleFactor, $precision);

        if (bccomp($roundedQty, '0', $precision) <= 0) {
            return [
                'allowed' => false,
                'message' => 'Requested amount is too small for the minimum permitted measurement increment.',
            ];
        }

        // Half-up paisa rounding on pre-discount line amount
        $exactLine = bcmul($roundedQty, $unitPrice, 6);
        $actualAmount = number_format(round((float) $exactLine, 2, PHP_ROUND_HALF_UP), 2, '.', '');
        $roundingDiff = bcsub($reqAmt, $actualAmount, 2);

        return [
            'allowed' => true,
            'requested_amount' => $reqAmt,
            'unit_price' => $unitPrice,
            'unit_short_name' => $unitModel?->short_name ?? 'unit',
            'calculated_quantity' => rtrim(rtrim($rawQty, '0'), '.'),
            'rounded_quantity' => $roundedQty,
            'actual_amount' => $actualAmount,
            'rounding_difference' => $roundingDiff,
        ];
    }

    /**
     * Compute equivalent quantity when changing a cart line's sales unit.
     *
     * @return array<string, mixed>
     */
    public function convertLineUnit(
        int $businessId,
        ProductVariant $variant,
        ?VariantUnit $fromUnit,
        ?VariantUnit $toUnit,
        string $currentQty,
        ?Customer $customer = null,
        ?int $shopId = null,
        ?string $pricingMode = null,
    ): array {
        $fromNum = $fromUnit ? (string) ($fromUnit->numerator ?? '1') : '1';
        $fromDen = $fromUnit ? (string) ($fromUnit->denominator ?? '1') : '1';
        $fromFactor = bccomp($fromDen, '0', self::SCALE) > 0 ? bcdiv($fromNum, $fromDen, self::SCALE) : '1';

        $toNum = $toUnit ? (string) ($toUnit->numerator ?? '1') : '1';
        $toDen = $toUnit ? (string) ($toUnit->denominator ?? '1') : '1';
        $toFactor = bccomp($toDen, '0', self::SCALE) > 0 ? bcdiv($toNum, $toDen, self::SCALE) : '1';

        $baseQty = bcmul(number_format((float) $currentQty, self::SCALE, '.', ''), $fromFactor, self::SCALE);
        $equivalentRaw = bccomp($toFactor, '0', self::SCALE) > 0 ? bcdiv($baseQty, $toFactor, self::SCALE) : '0';

        $isPackaged = ($variant->product?->product_type ?? 'loose') === 'packaged';
        $toUnitModel = $toUnit?->unit ?? $variant->baseUnit;
        $toAllowDecimal = ! $isPackaged && (bool) ($toUnitModel?->allow_decimal ?? false);
        $toPrecision = $toAllowDecimal ? (int) ($toUnitModel?->decimal_precision ?? 3) : 0;

        $trimmedEq = rtrim(rtrim($equivalentRaw, '0'), '.');
        $dotPos = strpos($trimmedEq, '.');
        $eqDecimals = $dotPos === false ? 0 : strlen($trimmedEq) - $dotPos - 1;

        $representable = ($toAllowDecimal ? $eqDecimals <= $toPrecision : $eqDecimals === 0)
            && bccomp($equivalentRaw, '0', self::SCALE) > 0;

        $explicitTier = in_array($pricingMode, ['retail', 'wholesale'], true) ? $pricingMode : null;
        $priceInfo = $this->pricingService->resolvePrice(
            $businessId,
            $variant->id,
            $customer,
            null,
            $shopId,
            $toUnit?->id,
            $trimmedEq !== '' ? $trimmedEq : '1',
            null,
            $explicitTier,
        );

        return [
            'base_quantity' => rtrim(rtrim($baseQty, '0'), '.'),
            'equivalent_quantity' => $trimmedEq,
            'representable' => $representable,
            'to_allow_decimal' => $toAllowDecimal,
            'to_precision' => $toPrecision,
            'to_unit_short_name' => $toUnitModel?->short_name ?? 'pcs',
            'resolved_price' => $priceInfo['resolved_price'],
            'price_status' => $priceInfo['status'],
        ];
    }

    /**
     * Verify a VariantUnit is active and authorized for POS sales.
     */
    public function isSalesUnitAuthorized(?VariantUnit $variantUnit): bool
    {
        if (! $variantUnit) {
            return true;
        }

        $statusVal = $variantUnit->status instanceof CategoryStatus ? $variantUnit->status->value : $variantUnit->status;

        return $statusVal === 'active' && (bool) $variantUnit->is_sales_unit;
    }
}
