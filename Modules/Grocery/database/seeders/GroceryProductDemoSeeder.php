<?php

namespace Modules\Grocery\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Grocery\Actions\Product\CreateProductAction;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Support\BangladeshProductDemoDataset;

class GroceryProductDemoSeeder extends Seeder
{
    public function seedForBusiness(int $businessId, ?int $userId = null, bool $dryRun = false): array
    {
        $summary = [
            'total_dataset' => count(BangladeshProductDemoDataset::all()),
            'created' => 0,
            'existing' => 0,
            'skipped' => 0,
            'loose_count' => 0,
            'packaged_count' => 0,
            'product_units_created' => 0,
            'missing_prerequisites' => [],
        ];

        $categories = Category::query()->forBusiness($businessId)->whereNull('parent_id')->get()->keyBy(fn ($c) => strtolower($c->name));
        $brands = Brand::query()->forBusiness($businessId)->get()->keyBy(fn ($b) => strtolower($b->name));
        $units = Unit::query()->forBusiness($businessId)->get()->keyBy(fn ($u) => strtolower($u->short_name));
        $existingNames = Product::withTrashed()->where('business_id', $businessId)->pluck('name')->map(fn ($n) => strtolower($n))->flip();

        $action = app(CreateProductAction::class);

        foreach (BangladeshProductDemoDataset::all() as $item) {
            if ($existingNames->has(strtolower($item['name']))) {
                $summary['existing']++;

                continue;
            }

            $category = $categories->get(strtolower($item['category']));
            $baseUnit = $units->get(strtolower($item['base']));

            if (! $category || ! $baseUnit) {
                $summary['skipped']++;
                $summary['missing_prerequisites'][] = $item['name'];

                continue;
            }

            $brand = ! empty($item['brand']) ? $brands->get(strtolower($item['brand'])) : null;
            $netUnit = ! empty($item['net_unit']) ? $units->get(strtolower($item['net_unit'])) : null;

            $productUnits = [];
            foreach ($item['extra'] ?? [] as $ex) {
                $u = $units->get(strtolower($ex['unit']));
                if ($u) {
                    $productUnits[] = [
                        'unit_id' => $u->id,
                        'numerator' => $ex['num'],
                        'denominator' => '1',
                        'is_purchase_unit' => (bool) ($ex['purchase'] ?? true),
                        'is_sales_unit' => (bool) ($ex['sales'] ?? false),
                    ];
                }
            }

            if ($dryRun) {
                $summary['created']++;
                $item['type'] === 'loose' ? $summary['loose_count']++ : $summary['packaged_count']++;

                continue;
            }

            $product = $action->execute($businessId, [
                'name' => $item['name'],
                'name_bn' => $item['name_bn'],
                'category_id' => $category->id,
                'brand_id' => $brand?->id,
                'product_type' => $item['type'],
                'base_unit_id' => $baseUnit->id,
                'net_content_quantity' => $netUnit ? ($item['net_qty'] ?? null) : null,
                'net_content_unit_id' => $netUnit?->id,
                'track_batches' => (bool) ($item['expiry'] ?? false),
                'track_expiry' => (bool) ($item['expiry'] ?? false),
                'product_units' => $productUnits,
            ], $userId);

            $summary['created']++;
            $item['type'] === 'loose' ? $summary['loose_count']++ : $summary['packaged_count']++;
            $summary['product_units_created'] += $product->productUnits()->count();
        }

        return $summary;
    }
}
