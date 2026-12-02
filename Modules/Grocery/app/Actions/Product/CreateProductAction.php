<?php

namespace Modules\Grocery\Actions\Product;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductUnit;
use Modules\Grocery\Services\ProductTypeValidationService;

class CreateProductAction
{
    public function __construct(
        protected ProductTypeValidationService $typeValidation
    ) {}

    public function execute(int $businessId, array $data, ?int $userId = null): Product
    {
        return DB::transaction(function () use ($businessId, $data, $userId): Product {
            $this->typeValidation->validateConfiguration($businessId, [
                'product_type' => $data['product_type'],
                'base_unit_id' => $data['base_unit_id'],
                'net_content_quantity' => $data['net_content_quantity'] ?? null,
                'net_content_unit_id' => $data['net_content_unit_id'] ?? null,
            ]);

            $code = ! empty($data['code'])
                ? strtoupper(trim((string) $data['code']))
                : $this->generateUniqueCode($businessId);

            $slug = $this->generateUniqueSlug($businessId, (string) $data['name']);

            $trackExpiry = (bool) ($data['track_expiry'] ?? false);
            $trackBatches = $trackExpiry ? true : (bool) ($data['track_batches'] ?? false);

            $product = Product::create([
                'business_id' => $businessId,
                'category_id' => (int) $data['category_id'],
                'subcategory_id' => ! empty($data['subcategory_id']) ? (int) $data['subcategory_id'] : null,
                'brand_id' => ! empty($data['brand_id']) ? (int) $data['brand_id'] : null,
                'name' => trim((string) $data['name']),
                'name_bn' => isset($data['name_bn']) && $data['name_bn'] !== '' ? trim((string) $data['name_bn']) : null,
                'code' => $code,
                'slug' => $slug,
                'product_type' => $data['product_type'],
                'base_unit_id' => (int) $data['base_unit_id'],
                'net_content_quantity' => ! empty($data['net_content_quantity']) ? (string) $data['net_content_quantity'] : null,
                'net_content_unit_id' => ! empty($data['net_content_unit_id']) ? (int) $data['net_content_unit_id'] : null,
                'track_batches' => $trackBatches,
                'tax_profile_id' => ! empty($data['tax_profile_id']) ? (int) $data['tax_profile_id'] : null,
                'tax_inclusion_override' => ! empty($data['tax_inclusion_override']) && $data['tax_inclusion_override'] !== 'inherit' ? $data['tax_inclusion_override'] : null,
                'track_expiry' => $trackExpiry,
                'image' => $data['image'] ?? null,
                'description' => isset($data['description']) && $data['description'] !== '' ? trim((string) $data['description']) : null,
                'status' => $data['status'] ?? CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            $this->syncProductUnits($product, $data['product_units'] ?? [], $userId);

            return $product->load(['category', 'subcategory', 'brand', 'baseUnit', 'netContentUnit', 'productUnits.unit']);
        });
    }

    public function syncProductUnits(Product $product, array $unitsData, ?int $userId = null): void
    {
        $product->productUnits()->delete();

        $hasBase = false;
        $defaultPurchaseAssigned = false;
        $defaultSalesAssigned = false;

        foreach ($unitsData as $row) {
            $unitId = (int) $row['unit_id'];
            $isBase = $unitId === (int) $product->base_unit_id;
            if ($isBase) {
                $hasBase = true;
            }

            $isPurchase = (bool) ($row['is_purchase_unit'] ?? false);
            $isSales = (bool) ($row['is_sales_unit'] ?? false);
            $isDefaultPurchase = $isPurchase && ! $defaultPurchaseAssigned && (bool) ($row['is_default_purchase_unit'] ?? false);
            $isDefaultSales = $isSales && ! $defaultSalesAssigned && (bool) ($row['is_default_sales_unit'] ?? false);

            if ($isDefaultPurchase) {
                $defaultPurchaseAssigned = true;
            }
            if ($isDefaultSales) {
                $defaultSalesAssigned = true;
            }

            ProductUnit::create([
                'business_id' => $product->business_id,
                'product_id' => $product->id,
                'unit_id' => $unitId,
                'numerator' => $isBase ? '1' : (string) ($row['numerator'] ?? '1'),
                'denominator' => $isBase ? '1' : (string) ($row['denominator'] ?? '1'),
                'is_purchase_unit' => $isPurchase,
                'is_sales_unit' => $isSales,
                'is_default_purchase_unit' => $isDefaultPurchase,
                'is_default_sales_unit' => $isDefaultSales,
                'status' => CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);
        }

        if (! $hasBase) {
            ProductUnit::create([
                'business_id' => $product->business_id,
                'product_id' => $product->id,
                'unit_id' => $product->base_unit_id,
                'numerator' => '1',
                'denominator' => '1',
                'is_purchase_unit' => true,
                'is_sales_unit' => true,
                'is_default_purchase_unit' => ! $defaultPurchaseAssigned,
                'is_default_sales_unit' => ! $defaultSalesAssigned,
                'status' => CategoryStatus::Active->value,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);
        }
    }

    protected function generateUniqueCode(int $businessId): string
    {
        $sequence = Product::withTrashed()->where('business_id', $businessId)->count() + 1;

        do {
            $code = 'PRD-'.str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
            $exists = Product::withTrashed()->where('business_id', $businessId)->where('code', $code)->exists();
            $sequence++;
        } while ($exists);

        return $code;
    }

    protected function generateUniqueSlug(int $businessId, string $name): string
    {
        $base = Str::slug($name) ?: 'product';
        $slug = $base;
        $i = 1;

        while (Product::withTrashed()->where('business_id', $businessId)->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
