<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Modules\Grocery\Actions\Product\CreateProductAction;
use Modules\Grocery\Actions\Product\UpdateProductAction;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductImportBatch;
use Modules\Grocery\Models\Unit;
use PhpOffice\PhpSpreadsheet\IOFactory;

class ProductImportService
{
    public const DISALLOWED_COLUMNS = ['purchase_price', 'cost_price', 'opening_stock', 'current_stock', 'stock_quantity'];

    public function __construct(
        protected CreateProductAction $createAction,
        protected UpdateProductAction $updateAction
    ) {}

    public function parseFile(string $fullPath): array
    {
        $spreadsheet = IOFactory::load($fullPath);
        $sheet = $spreadsheet->getActiveSheet();
        $rows = $sheet->toArray(null, true, true, false);

        if (count($rows) < 1) {
            throw new InvalidArgumentException('The uploaded file is empty.');
        }

        $headers = array_map(fn ($h) => strtolower(trim((string) $h)), $rows[0]);

        foreach ($headers as $h) {
            if (in_array($h, self::DISALLOWED_COLUMNS, true)) {
                throw new InvalidArgumentException(
                    "Column \"{$h}\" is not permitted. Purchase costs and stock quantities must be recorded via purchase/inventory transactions."
                );
            }
        }

        $dataRows = [];
        for ($i = 1; $i < count($rows); $i++) {
            $raw = $rows[$i];
            if (count(array_filter($raw, fn ($v) => $v !== null && trim((string) $v) !== '')) === 0) {
                continue;
            }
            $assoc = [];
            foreach ($headers as $idx => $h) {
                if ($h !== '') {
                    $assoc[$h] = isset($raw[$idx]) ? trim((string) $raw[$idx]) : '';
                }
            }
            $assoc['_row'] = $i + 1;
            $dataRows[] = $assoc;
        }

        return ['headers' => $headers, 'rows' => $dataRows];
    }

    public function validateRows(int $businessId, array $rows, string $mode = 'create_only'): array
    {
        $categories = Category::query()->forBusiness($businessId)->whereNull('parent_id')->get()->keyBy(fn ($c) => strtoupper($c->code));
        $units = Unit::query()->forBusiness($businessId)->get()->keyBy(fn ($u) => strtolower($u->short_name));
        $existingCodes = Product::withTrashed()->where('business_id', $businessId)->pluck('code')->map(fn ($c) => strtoupper($c))->flip();

        $valid = 0;
        $errors = [];

        foreach ($rows as $row) {
            $rowNum = $row['_row'] ?? 0;
            $name = $row['name'] ?? '';
            $catCode = strtoupper($row['category_code'] ?? '');
            $unitCode = strtolower($row['base_unit_code'] ?? '');
            $prodCode = strtoupper($row['product_code'] ?? '');

            if ($name === '') {
                $errors[] = ['row' => $rowNum, 'field' => 'name', 'message' => 'Product name is required.'];

                continue;
            }

            if (! $categories->has($catCode)) {
                $errors[] = ['row' => $rowNum, 'field' => 'category_code', 'message' => "Unknown category code: {$catCode}."];

                continue;
            }

            if (! $units->has($unitCode)) {
                $errors[] = ['row' => $rowNum, 'field' => 'base_unit_code', 'message' => "Unknown unit symbol: {$unitCode}."];

                continue;
            }

            if ($mode === 'update_only' && ($prodCode === '' || ! $existingCodes->has($prodCode))) {
                $errors[] = ['row' => $rowNum, 'field' => 'product_code', 'message' => "Product code \"{$prodCode}\" not found for update."];

                continue;
            }

            $valid++;
        }

        return [
            'total' => count($rows),
            'valid' => $valid,
            'failed' => count($errors),
            'errors' => $errors,
        ];
    }

    public function executeBatch(ProductImportBatch $batch, array $rows, int $userId): ProductImportBatch
    {
        $batch->update(['status' => 'processing', 'started_at' => now(), 'total_rows' => count($rows)]);

        $categories = Category::query()->forBusiness($batch->business_id)->whereNull('parent_id')->get()->keyBy(fn ($c) => strtoupper($c->code));
        $brands = Brand::query()->forBusiness($batch->business_id)->get()->keyBy(fn ($b) => strtolower($b->name));
        $units = Unit::query()->forBusiness($batch->business_id)->get()->keyBy(fn ($u) => strtolower($u->short_name));

        $created = 0;
        $updated = 0;
        $skipped = 0;
        $failed = 0;
        $errors = [];

        foreach ($rows as $row) {
            $rowNum = $row['_row'] ?? 0;
            try {
                DB::transaction(function () use ($batch, $row, $categories, $brands, $units, $userId, &$created, &$updated, &$skipped) {
                    $cat = $categories->get(strtoupper($row['category_code'] ?? ''));
                    $unit = $units->get(strtolower($row['base_unit_code'] ?? ''));
                    if (! $cat || ! $unit || empty($row['name'])) {
                        throw new InvalidArgumentException('Missing required name, category_code, or base_unit_code.');
                    }

                    $brand = ! empty($row['brand_name']) ? $brands->get(strtolower($row['brand_name'])) : null;
                    $prodCode = ! empty($row['product_code']) ? strtoupper($row['product_code']) : null;
                    $existing = $prodCode
                        ? Product::query()->forBusiness($batch->business_id)->where('code', $prodCode)->first()
                        : null;

                    if ($existing) {
                        if ($batch->import_mode === 'create_only') {
                            $skipped++;

                            return;
                        }
                        $this->updateAction->execute($existing, [
                            'name' => $row['name'],
                            'name_bn' => $row['name_bn'] ?? $existing->name_bn,
                            'category_id' => $cat->id,
                            'brand_id' => $brand?->id ?? $existing->brand_id,
                            'product_type' => $row['product_type'] ?: $existing->product_type->value,
                            'base_unit_id' => $unit->id,
                        ], $userId);
                        $updated++;
                    } else {
                        if ($batch->import_mode === 'update_only') {
                            $skipped++;

                            return;
                        }
                        $this->createAction->execute($batch->business_id, [
                            'code' => $prodCode,
                            'name' => $row['name'],
                            'name_bn' => $row['name_bn'] ?? null,
                            'category_id' => $cat->id,
                            'brand_id' => $brand?->id,
                            'product_type' => $row['product_type'] ?: 'packaged',
                            'base_unit_id' => $unit->id,
                        ], $userId);
                        $created++;
                    }
                });
            } catch (\Throwable $e) {
                $failed++;
                $errors[] = ['row' => $rowNum, 'message' => $e->getMessage()];
            }
        }

        $batch->update([
            'status' => $failed > 0 ? 'completed_with_errors' : 'completed',
            'processed_rows' => count($rows),
            'created_rows' => $created,
            'updated_rows' => $updated,
            'skipped_rows' => $skipped,
            'failed_rows' => $failed,
            'error_summary' => $errors,
            'completed_at' => now(),
        ]);

        return $batch->fresh();
    }
}
