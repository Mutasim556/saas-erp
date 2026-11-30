<?php

namespace Modules\Grocery\Services;

use InvalidArgumentException;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\ProductType;
use Modules\Grocery\Enums\UnitType;
use Modules\Grocery\Models\Unit;

class ProductTypeValidationService
{
    public function __construct(
        protected UnitConversionService $conversionService
    ) {}

    public function validateConfiguration(int $businessId, array $config): array
    {
        $productType = ProductType::tryFrom((string) ($config['product_type'] ?? ''));
        if (! $productType) {
            throw new InvalidArgumentException('Unsupported product type. Must be "loose" or "packaged".');
        }

        $baseUnitId = (int) ($config['base_unit_id'] ?? 0);
        $baseUnit = Unit::query()->forBusiness($businessId)->find($baseUnitId);

        if (! $baseUnit) {
            throw new InvalidArgumentException('Base inventory unit does not belong to this business.');
        }

        if ($baseUnit->status !== CategoryStatus::Active) {
            throw new InvalidArgumentException('Base inventory unit must be active.');
        }

        if (! in_array($baseUnit->unit_type->value, $productType->compatibleUnitTypes(), true)) {
            throw new InvalidArgumentException(
                "Unit \"{$baseUnit->name}\" ({$baseUnit->unit_type->value}) is not compatible with {$productType->label()}."
            );
        }

        $allowsFractional = $this->resolveFractionalBehavior($productType, $baseUnit, $config['allows_fractional_quantity'] ?? null);

        $netContent = null;
        if (! empty($config['net_content_quantity']) || ! empty($config['net_content_unit_id'])) {
            $netContent = $this->validateNetContent(
                $businessId,
                (string) ($config['net_content_quantity'] ?? ''),
                (int) ($config['net_content_unit_id'] ?? 0)
            );
        }

        return [
            'product_type' => $productType->value,
            'base_unit' => $baseUnit,
            'allows_fractional_quantity' => $allowsFractional,
            'decimal_precision' => $allowsFractional ? $baseUnit->decimal_precision : 0,
            'net_content' => $netContent,
        ];
    }

    public function resolveFractionalBehavior(ProductType $productType, Unit $baseUnit, ?bool $requested = null): bool
    {
        if ($productType === ProductType::Packaged) {
            if ($requested === true) {
                throw new InvalidArgumentException('Sealed packaged products require whole-package quantities.');
            }

            return false;
        }

        if ($baseUnit->unit_type === UnitType::Count) {
            if ($requested === true) {
                throw new InvalidArgumentException('Count-based loose products (e.g. eggs) require whole-number quantities.');
            }

            return false;
        }

        if (! $baseUnit->allow_decimal) {
            return false;
        }

        return $requested ?? true;
    }

    public function validateQuantity(Unit $baseUnit, ProductType|string $productType, string $quantity, ?bool $allowsFractional = null): string
    {
        $type = $productType instanceof ProductType ? $productType : ProductType::from($productType);
        $normalized = $this->conversionService->normalizeQuantity($quantity);

        if (bccomp($normalized, '0', UnitConversionService::INTERNAL_SCALE) <= 0) {
            throw new InvalidArgumentException('Quantity must be greater than zero.');
        }

        $fractionalAllowed = $this->resolveFractionalBehavior($type, $baseUnit, $allowsFractional);

        if (str_contains($normalized, '.')) {
            if (! $fractionalAllowed) {
                throw new InvalidArgumentException(
                    "Fractional quantity \"{$normalized}\" is not permitted for {$baseUnit->name} ({$type->label()})."
                );
            }

            $decimals = strlen(explode('.', $normalized)[1]);
            if ($decimals > $baseUnit->decimal_precision) {
                throw new InvalidArgumentException(
                    "Quantity \"{$normalized}\" exceeds the allowed decimal precision of {$baseUnit->decimal_precision} for {$baseUnit->name}."
                );
            }
        }

        return $normalized;
    }

    public function validateNetContent(int $businessId, string $quantity, int $unitId): array
    {
        $normalized = $this->conversionService->normalizeQuantity($quantity);

        if (bccomp($normalized, '0', UnitConversionService::INTERNAL_SCALE) <= 0) {
            throw new InvalidArgumentException('Net content quantity must be greater than zero.');
        }

        $unit = Unit::query()->forBusiness($businessId)->find($unitId);
        if (! $unit || $unit->status !== CategoryStatus::Active) {
            throw new InvalidArgumentException('Net content unit must be an active unit belonging to this business.');
        }

        return [
            'quantity' => $normalized,
            'unit' => $unit,
        ];
    }
}
