<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\ProductStructure;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductAttributeValue;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\VariantUnit;

class VariantGenerationService
{
    public const MAX_COMBINATIONS = 50;

    public function __construct(
        protected ProductTypeValidationService $typeValidation,
        protected SkuGenerationService $skuService
    ) {}

    public function normalizeCombinationKey(array $attributeValuePairs): string
    {
        ksort($attributeValuePairs);
        $parts = [];
        foreach ($attributeValuePairs as $attrId => $valId) {
            $parts[] = "{$attrId}:{$valId}";
        }

        return implode('|', $parts);
    }

    public function previewCombinations(int $businessId, array $attributeGroups): array
    {
        if (empty($attributeGroups)) {
            return [];
        }

        $combinations = [[]];
        foreach ($attributeGroups as $attrId => $valueIds) {
            if (empty($valueIds)) {
                continue;
            }
            $next = [];
            foreach ($combinations as $combo) {
                foreach ($valueIds as $valId) {
                    $copy = $combo;
                    $copy[(int) $attrId] = (int) $valId;
                    $next[] = $copy;
                    if (count($next) > self::MAX_COMBINATIONS) {
                        throw new InvalidArgumentException('Combination count exceeds the maximum limit of '.self::MAX_COMBINATIONS.'.');
                    }
                }
            }
            $combinations = $next;
        }

        $allValIds = collect($combinations)->flatten()->unique()->values();
        $values = ProductAttributeValue::query()
            ->where('business_id', $businessId)
            ->whereIn('id', $allValIds)
            ->get()
            ->keyBy('id');

        return array_map(function (array $pairs) use ($values): array {
            $labels = [];
            foreach ($pairs as $valId) {
                $v = $values->get($valId);
                if ($v) {
                    $labels[] = $v->value;
                }
            }

            return [
                'combination_key' => $this->normalizeCombinationKey($pairs),
                'attribute_values' => $pairs,
                'name_suffix' => implode(' / ', $labels),
            ];
        }, $combinations);
    }

    public function createVariant(Product $product, array $data, ?int $userId = null): ProductVariant
    {
        return DB::transaction(function () use ($product, $data, $userId): ProductVariant {
            $baseUnitId = (int) ($data['base_unit_id'] ?? $product->base_unit_id);

            $this->typeValidation->validateConfiguration($product->business_id, [
                'product_type' => $product->product_type->value,
                'base_unit_id' => $baseUnitId,
                'net_content_quantity' => $data['net_content_quantity'] ?? null,
                'net_content_unit_id' => $data['net_content_unit_id'] ?? null,
            ]);

            $pairs = $data['attribute_values'] ?? [];
            $combinationKey = ! empty($pairs)
                ? $this->normalizeCombinationKey($pairs)
                : ($data['combination_key'] ?? 'default');

            $exists = ProductVariant::withTrashed()
                ->where('product_id', $product->id)
                ->where('combination_key', $combinationKey)
                ->exists();

            if ($exists) {
                throw new InvalidArgumentException('A variant with this attribute combination already exists for this product.');
            }

            $code = ! empty($data['code'])
                ? strtoupper(trim((string) $data['code']))
                : $this->generateUniqueCode($product->business_id);

            $trackExpiry = (bool) ($data['track_expiry'] ?? $product->track_expiry);
            $trackBatches = $trackExpiry ? true : (bool) ($data['track_batches'] ?? $product->track_batches);

            $variant = ProductVariant::create([
                'business_id' => $product->business_id,
                'product_id' => $product->id,
                'code' => $code,
                'name' => trim((string) $data['name']),
                'name_bn' => isset($data['name_bn']) && $data['name_bn'] !== '' ? trim((string) $data['name_bn']) : null,
                'combination_key' => $combinationKey,
                'is_default' => (bool) ($data['is_default'] ?? false),
                'base_unit_id' => $baseUnitId,
                'net_content_quantity' => ! empty($data['net_content_quantity']) ? (string) $data['net_content_quantity'] : null,
                'net_content_unit_id' => ! empty($data['net_content_unit_id']) ? (int) $data['net_content_unit_id'] : null,
                'image' => $data['image'] ?? null,
                'track_batches' => $trackBatches,
                'track_expiry' => $trackExpiry,
                'sort_order' => (int) ($data['sort_order'] ?? 0),
                'status' => $data['status'] ?? CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            foreach ($pairs as $attrId => $valId) {
                $variant->attributeValues()->attach((int) $valId, [
                    'business_id' => $product->business_id,
                    'attribute_id' => (int) $attrId,
                ]);
            }

            VariantUnit::create([
                'business_id' => $product->business_id,
                'variant_id' => $variant->id,
                'unit_id' => $baseUnitId,
                'numerator' => '1',
                'denominator' => '1',
                'is_purchase_unit' => true,
                'is_sales_unit' => true,
                'is_default_purchase_unit' => true,
                'is_default_sales_unit' => true,
                'status' => CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            if ($product->product_structure !== ProductStructure::Variable && ! $variant->is_default) {
                $product->update(['product_structure' => ProductStructure::Variable->value]);
            }

            if (! empty($data['sku'])) {
                $this->skuService->assignManualSku($variant, (string) $data['sku'], $userId);
            } else {
                $this->skuService->assignAutomaticSku($variant, $userId);
            }

            return $variant->fresh(['baseUnit', 'netContentUnit', 'attributeValues', 'variantUnits.unit']);
        });
    }

    protected function generateUniqueCode(int $businessId): string
    {
        $seq = ProductVariant::withTrashed()->where('business_id', $businessId)->count() + 1;

        do {
            $code = 'VAR-'.str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
            $exists = ProductVariant::withTrashed()->where('business_id', $businessId)->where('code', $code)->exists();
            $seq++;
        } while ($exists);

        return $code;
    }
}
