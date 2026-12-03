<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Grocery\Models\BarcodeLabelTemplate;
use Modules\Grocery\Models\BarcodePrintJob;
use Modules\Grocery\Models\BarcodePrintJobItem;
use Modules\Grocery\Models\ProductVariant;

class BarcodeLabelService
{
    public function seedDefaultTemplates(int $businessId, ?int $userId = null): void
    {
        if (BarcodeLabelTemplate::where('business_id', $businessId)->exists()) {
            return;
        }

        $defaults = [
            [
                'code' => 'LBL-RETAIL-50X30',
                'name' => 'Retail Product Template (50 × 30 mm)',
                'template_type' => 'retail_price',
                'width_mm' => 50,
                'height_mm' => 30,
                'barcode_format' => 'CODE128',
                'language' => 'bilingual',
                'is_default' => true,
                'elements_json' => [
                    ['id' => 'el-1', 'type' => 'business_name', 'label' => 'Business Name', 'x' => 4, 'y' => 2, 'w' => 42, 'h' => 4, 'fontSize' => 7, 'fontWeight' => 'bold', 'align' => 'center'],
                    ['id' => 'el-2', 'type' => 'product_name', 'label' => 'Product Name', 'x' => 4, 'y' => 6, 'w' => 42, 'h' => 5, 'fontSize' => 8, 'fontWeight' => 'semibold', 'align' => 'center'],
                    ['id' => 'el-3', 'type' => 'retail_price', 'label' => 'Retail Price', 'x' => 10, 'y' => 11, 'w' => 30, 'h' => 6, 'fontSize' => 12, 'fontWeight' => 'bold', 'align' => 'center'],
                    ['id' => 'el-4', 'type' => 'barcode', 'label' => 'Barcode', 'x' => 5, 'y' => 18, 'w' => 40, 'h' => 8, 'fontSize' => 7, 'fontWeight' => 'normal', 'align' => 'center'],
                    ['id' => 'el-5', 'type' => 'sku', 'label' => 'SKU', 'x' => 4, 'y' => 26, 'w' => 42, 'h' => 3, 'fontSize' => 6, 'fontWeight' => 'normal', 'align' => 'center'],
                ],
            ],
            [
                'code' => 'LBL-BATCH-60X40',
                'name' => 'Batch & Expiry Label (60 × 40 mm)',
                'template_type' => 'batch_expiry',
                'width_mm' => 60,
                'height_mm' => 40,
                'barcode_format' => 'CODE128',
                'language' => 'en',
                'is_default' => false,
                'elements_json' => [
                    ['id' => 'el-1', 'type' => 'product_name', 'label' => 'Product Name', 'x' => 4, 'y' => 3, 'w' => 52, 'h' => 6, 'fontSize' => 9, 'fontWeight' => 'bold', 'align' => 'left'],
                    ['id' => 'el-2', 'type' => 'batch_code', 'label' => 'Batch Code', 'x' => 4, 'y' => 10, 'w' => 26, 'h' => 5, 'fontSize' => 8, 'fontWeight' => 'normal', 'align' => 'left'],
                    ['id' => 'el-3', 'type' => 'expiry_date', 'label' => 'Expiry Date', 'x' => 30, 'y' => 10, 'w' => 26, 'h' => 5, 'fontSize' => 8, 'fontWeight' => 'bold', 'align' => 'right'],
                    ['id' => 'el-4', 'type' => 'barcode', 'label' => 'Barcode', 'x' => 6, 'y' => 18, 'w' => 48, 'h' => 14, 'fontSize' => 8, 'fontWeight' => 'normal', 'align' => 'center'],
                ],
            ],
        ];

        foreach ($defaults as $tpl) {
            BarcodeLabelTemplate::create([
                ...$tpl,
                'business_id' => $businessId,
                'is_system' => true,
                'is_active' => true,
                'created_by' => $userId,
            ]);
        }
    }

    public function generateRef(int $businessId): string
    {
        $prefix = 'LBL-' . now('Asia/Dhaka')->format('Ymd') . '-';
        $last = BarcodePrintJob::where('business_id', $businessId)
            ->where('job_ref', 'like', $prefix . '%')
            ->withTrashed()
            ->orderByDesc('id')
            ->value('job_ref');

        $seq = 1;
        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $seq = ((int) $m[1]) + 1;
        }

        return $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }

    public function generateInternalBarcode(int $businessId, int $variantId): string
    {
        return DB::transaction(function () use ($businessId, $variantId) {
            $variant = ProductVariant::where('business_id', $businessId)
                ->lockForUpdate()
                ->findOrFail($variantId);

            // Preserve leading zeros as string
            $code = str_pad((string) $businessId, 2, '0', STR_PAD_LEFT)
                . str_pad((string) $variant->id, 8, '0', STR_PAD_LEFT);

            if (Schema::hasTable('grocery_product_barcodes')) {
                DB::table('grocery_product_barcodes')->insert([
                    'business_id' => $businessId,
                    'variant_id' => $variant->id,
                    'barcode' => $code,
                    'format' => 'CODE128',
                    'is_primary' => true,
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } elseif (Schema::hasColumn('grocery_product_variants', 'barcode')) {
                $variant->update(['barcode' => $code]);
            }

            return $code;
        });
    }

    public function createPrintJob(int $businessId, int $userId, array $data): BarcodePrintJob
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $template = !empty($data['template_id'])
                ? BarcodeLabelTemplate::where('business_id', $businessId)->find($data['template_id'])
                : BarcodeLabelTemplate::where('business_id', $businessId)->where('is_default', true)->first();

            $job = BarcodePrintJob::create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'warehouse_id' => $data['warehouse_id'] ?? null,
                'job_ref' => $this->generateRef($businessId),
                'source_type' => $data['source_type'] ?? 'manual',
                'source_id' => $data['source_id'] ?? null,
                'template_id' => $template?->id,
                'template_version' => $template?->version ?? 1,
                'printer_profile_id' => $data['printer_profile_id'] ?? null,
                'status' => $data['status'] ?? 'generated',
                'requested_by' => $userId,
            ]);

            $totalLabels = 0;
            foreach ($data['items'] as $item) {
                $count = max(1, (int) ($item['label_count'] ?? 1));
                BarcodePrintJobItem::create([
                    'print_job_id' => $job->id,
                    'business_id' => $businessId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'] ?? null,
                    'batch_id' => $item['batch_id'] ?? null,
                    'barcode' => (string) $item['barcode'],
                    'barcode_format' => $item['barcode_format'] ?? 'CODE128',
                    'price_source' => $item['price_source'] ?? 'retail',
                    'label_price' => isset($item['label_price']) ? (float) $item['label_price'] : null,
                    'label_count' => $count,
                ]);
                $totalLabels += $count;
            }

            $job->update([
                'total_products' => count($data['items']),
                'total_labels' => $totalLabels,
            ]);

            return $job->fresh(['items', 'template', 'printerProfile']);
        });
    }

    public function reprint(BarcodePrintJob $job): BarcodePrintJob
    {
        $job->increment('reprint_count');
        return $job->fresh(['items', 'template', 'printerProfile']);
    }

    public function calculateSheetCount(int $totalLabels, int $labelsPerSheet, int $startPosition = 1): int
    {
        if ($totalLabels <= 0 || $labelsPerSheet <= 0) {
            return 0;
        }
        $firstSheetUsable = max(1, $labelsPerSheet - max(0, $startPosition - 1));
        if ($totalLabels <= $firstSheetUsable) {
            return 1;
        }
        $remaining = $totalLabels - $firstSheetUsable;
        return 1 + (int) ceil($remaining / $labelsPerSheet);
    }
}
