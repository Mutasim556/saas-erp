<?php

namespace Modules\Grocery\Services;

use InvalidArgumentException;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Barcode;

class BarcodeLookupService
{
    public function __construct(
        protected UnitConversionService $conversionService
    ) {}

    public function lookup(int $businessId, string $scannedBarcode): array
    {
        $normalized = trim($scannedBarcode);
        if ($normalized === '') {
            throw new InvalidArgumentException('Please enter or scan a barcode.');
        }

        $record = Barcode::query()
            ->forBusiness($businessId)
            ->where('barcode', $normalized)
            ->with(['variant.product.category', 'variant.product.brand', 'variant.baseUnit', 'variantUnit.unit'])
            ->first();

        if (! $record) {
            throw new InvalidArgumentException("Unknown barcode: \"{$normalized}\".");
        }

        if ($record->status !== CategoryStatus::Active) {
            throw new InvalidArgumentException("Barcode \"{$normalized}\" is {$record->status->value}.");
        }

        $variant = $record->variant;
        if (! $variant || $variant->status !== CategoryStatus::Active) {
            throw new InvalidArgumentException('Associated product variant is inactive or archived.');
        }

        $product = $variant->product;
        if (! $product || $product->status !== CategoryStatus::Active) {
            throw new InvalidArgumentException('Associated product is inactive or archived.');
        }

        $variantUnit = $record->variantUnit;
        if (! $variantUnit || $variantUnit->status !== CategoryStatus::Active) {
            throw new InvalidArgumentException('Associated transaction unit is inactive.');
        }

        $factor = bcdiv($variantUnit->numerator, $variantUnit->denominator, UnitConversionService::INTERNAL_SCALE);

        return [
            'barcode' => $record->barcode,
            'symbology' => $record->symbology->value,
            'source' => $record->source,
            'is_primary' => $record->is_primary,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'product_name_bn' => $product->name_bn,
            'variant_id' => $variant->id,
            'variant_name' => $variant->name,
            'sku' => $variant->sku,
            'transaction_unit' => $variantUnit->unit?->short_name,
            'base_unit' => $variant->baseUnit?->short_name,
            'conversion_factor' => $this->conversionService->trimDecimal($factor),
            'pricing_status' => 'Pricing Not Configured',
        ];
    }
}
