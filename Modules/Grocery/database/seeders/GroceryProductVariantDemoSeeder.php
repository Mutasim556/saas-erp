<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use Modules\Grocery\Actions\Product\CreateProductAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\ProductStructure;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductAttribute;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Services\VariantGenerationService;
use Modules\Grocery\Support\BangladeshVariantDemoDataset;

class GroceryProductVariantDemoSeeder extends Seeder
{
    public function seedForBusiness(int $businessId, ?int $userId = null, bool $dryRun = false): array
    {
        $summary = [
            'attributes_created' => 0,
            'values_created' => 0,
            'families_created' => 0,
            'variants_created' => 0,
            'existing_skipped' => 0,
            'missing_prerequisites' => [],
        ];

        $attrMap = [];
        foreach (BangladeshVariantDemoDataset::attributes() as $i => $attrDef) {
            $slug = Str::slug($attrDef['name']);
            $attr = ProductAttribute::withTrashed()
                ->where('business_id', $businessId)
                ->where('slug', $slug)
                ->first();

            if (! $attr && ! $dryRun) {
                $seq = ProductAttribute::withTrashed()->where('business_id', $businessId)->count() + 1;
                $attr = ProductAttribute::create([
                    'business_id' => $businessId,
                    'name' => $attrDef['name'],
                    'name_bn' => $attrDef['name_bn'],
                    'code' => 'ATTR-'.str_pad((string) $seq, 3, '0', STR_PAD_LEFT),
                    'slug' => $slug,
                    'sort_order' => $i + 1,
                    'status' => CategoryStatus::Active->value,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
                $summary['attributes_created']++;
            }

            if ($attr) {
                $attrMap[$attrDef['name']] = $attr;
                foreach ($attrDef['values'] as $j => $valStr) {
                    $norm = strtolower(preg_replace('/\s+/', '', trim($valStr)));
                    $val = $attr->values()->where('normalized_value', $norm)->first();
                    if (! $val && ! $dryRun) {
                        $val = $attr->values()->create([
                            'business_id' => $businessId,
                            'value' => $valStr,
                            'normalized_value' => $norm,
                            'sort_order' => $j + 1,
                            'status' => CategoryStatus::Active->value,
                            'created_by' => $userId,
                            'updated_by' => $userId,
                        ]);
                        $summary['values_created']++;
                    }
                }
            }
        }

        if ($dryRun) {
            return $summary;
        }

        $categories = Category::query()->forBusiness($businessId)->whereNull('parent_id')->get()->keyBy(fn ($c) => strtolower($c->name));
        $brands = Brand::query()->forBusiness($businessId)->get()->keyBy(fn ($b) => strtolower($b->name));
        $units = Unit::query()->forBusiness($businessId)->get()->keyBy(fn ($u) => strtolower($u->short_name));

        $createProduct = app(CreateProductAction::class);
        $variantService = app(VariantGenerationService::class);

        foreach (BangladeshVariantDemoDataset::families() as $family) {
            $category = $categories->get(strtolower($family['category']));
            $baseUnit = $units->get(strtolower($family['base']));

            if (! $category || ! $baseUnit) {
                $summary['missing_prerequisites'][] = $family['name'];

                continue;
            }

            $product = Product::withTrashed()
                ->where('business_id', $businessId)
                ->whereRaw('LOWER(name) = ?', [strtolower($family['name'])])
                ->first();

            if (! $product) {
                $brand = ! empty($family['brand']) ? $brands->get(strtolower($family['brand'])) : null;
                $product = $createProduct->execute($businessId, [
                    'name' => $family['name'],
                    'name_bn' => $family['name_bn'],
                    'category_id' => $category->id,
                    'brand_id' => $brand?->id,
                    'product_type' => $family['type'],
                    'base_unit_id' => $baseUnit->id,
                ], $userId);
                $product->update(['product_structure' => ProductStructure::Variable->value]);
                $summary['families_created']++;
            } else {
                $summary['existing_skipped']++;
            }

            foreach ($family['variants'] as $vDef) {
                $pairs = [];
                $suffixParts = [];
                foreach ($vDef['attrs'] as $attrName => $valStr) {
                    $attr = $attrMap[$attrName] ?? null;
                    if (! $attr) {
                        continue;
                    }
                    $norm = strtolower(preg_replace('/\s+/', '', trim($valStr)));
                    $val = $attr->values()->where('normalized_value', $norm)->first();
                    if ($val) {
                        $pairs[$attr->id] = $val->id;
                        $suffixParts[] = $val->value;
                    }
                }

                $comboKey = $variantService->normalizeCombinationKey($pairs);
                $exists = $product->variants()->withTrashed()->where('combination_key', $comboKey)->exists();
                if ($exists) {
                    continue;
                }

                $netUnit = ! empty($vDef['net_unit']) ? $units->get(strtolower($vDef['net_unit'])) : null;

                $variantService->createVariant($product, [
                    'name' => $family['name'].' - '.implode(' / ', $suffixParts),
                    'base_unit_id' => $baseUnit->id,
                    'net_content_quantity' => $netUnit ? ($vDef['net_qty'] ?? null) : null,
                    'net_content_unit_id' => $netUnit?->id,
                    'attribute_values' => $pairs,
                ], $userId);

                $summary['variants_created']++;
            }
        }

        return $summary;
    }
}
