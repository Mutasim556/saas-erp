<?php

namespace Modules\Grocery\Actions\Product;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Services\ProductTypeValidationService;

class UpdateProductAction
{
    public function __construct(
        protected ProductTypeValidationService $typeValidation,
        protected CreateProductAction $createAction
    ) {}

    public function execute(Product $product, array $data, ?int $userId = null): Product
    {
        return DB::transaction(function () use ($product, $data, $userId): Product {
            $this->typeValidation->validateConfiguration($product->business_id, [
                'product_type' => $data['product_type'],
                'base_unit_id' => $data['base_unit_id'],
                'net_content_quantity' => $data['net_content_quantity'] ?? null,
                'net_content_unit_id' => $data['net_content_unit_id'] ?? null,
            ]);

            $trackExpiry = (bool) ($data['track_expiry'] ?? false);
            $trackBatches = $trackExpiry ? true : (bool) ($data['track_batches'] ?? false);

            $product->update([
                'category_id' => (int) $data['category_id'],
                'subcategory_id' => ! empty($data['subcategory_id']) ? (int) $data['subcategory_id'] : null,
                'brand_id' => ! empty($data['brand_id']) ? (int) $data['brand_id'] : null,
                'name' => trim((string) $data['name']),
                'name_bn' => isset($data['name_bn']) && $data['name_bn'] !== '' ? trim((string) $data['name_bn']) : null,
                'code' => ! empty($data['code']) ? strtoupper(trim((string) $data['code'])) : $product->code,
                'product_type' => $data['product_type'],
                'base_unit_id' => (int) $data['base_unit_id'],
                'net_content_quantity' => ! empty($data['net_content_quantity']) ? (string) $data['net_content_quantity'] : null,
                'net_content_unit_id' => ! empty($data['net_content_unit_id']) ? (int) $data['net_content_unit_id'] : null,
                'track_batches' => $trackBatches,
                'track_expiry' => $trackExpiry,
                'image' => array_key_exists('image', $data) ? $data['image'] : $product->image,
                'description' => isset($data['description']) && $data['description'] !== '' ? trim((string) $data['description']) : null,
                'status' => $data['status'] ?? $product->status->value,
                'tax_profile_id' => array_key_exists('tax_profile_id', $data)
                    ? (! empty($data['tax_profile_id']) ? (int) $data['tax_profile_id'] : null)
                    : $product->tax_profile_id,
                'tax_inclusion_override' => array_key_exists('tax_inclusion_override', $data)
                    ? (! empty($data['tax_inclusion_override']) && $data['tax_inclusion_override'] !== 'inherit' ? $data['tax_inclusion_override'] : null)
                    : $product->tax_inclusion_override,
                'updated_by' => $userId,
            ]);

            if (isset($data['product_units'])) {
                $this->createAction->syncProductUnits($product, $data['product_units'], $userId);
            }

            return $product->fresh(['category', 'subcategory', 'brand', 'baseUnit', 'netContentUnit', 'productUnits.unit']);
        });
    }
}
