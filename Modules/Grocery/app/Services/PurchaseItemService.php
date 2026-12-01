<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseInvoiceBatchAllocation;
use Modules\Grocery\Models\PurchaseInvoiceItem;
use Modules\Grocery\Models\VariantUnit;

class PurchaseItemService
{
    public const SCALE = 6;

    public function __construct(
        protected PurchaseConversionService $conversionService
    ) {}

    /**
     * Sync draft purchase invoice items and recalculate merchandise subtotal.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    public function syncItems(PurchaseInvoice $invoice, int $actorId, array $items): PurchaseInvoice
    {
        if ($invoice->document_status !== 'draft') {
            throw new InvalidInventoryOperationException('Only draft purchase invoices can modify items.');
        }

        return DB::transaction(function () use ($invoice, $actorId, $items) {
            $locked = PurchaseInvoice::query()
                ->where('business_id', $invoice->business_id)
                ->lockForUpdate()
                ->findOrFail($invoice->id);

            $locked->items()->delete();

            $subtotal = '0.000000';
            $hasAnyPrice = false;

            foreach ($items as $index => $itemData) {
                $variant = ProductVariant::query()
                    ->where('business_id', $locked->business_id)
                    ->findOrFail((int) $itemData['variant_id']);

                $calc = $this->conversionService->calculateLineConversion(
                    $locked->business_id,
                    $variant,
                    $itemData,
                    $locked->supplier_id
                );

                if ($calc['gross_line_amount'] !== null) {
                    $subtotal = bcadd($subtotal, $calc['gross_line_amount'], self::SCALE);
                    $hasAnyPrice = true;
                }

                $item = PurchaseInvoiceItem::create([
                    'business_id' => $locked->business_id,
                    'purchase_invoice_id' => $locked->id,
                    'line_number' => $index + 1,
                    'variant_id' => $variant->id,
                    ...$calc,
                    'notes' => $itemData['notes'] ?? null,
                    'created_by' => $actorId,
                    'updated_by' => $actorId,
                ]);

                if (! empty($itemData['batch_allocations'])) {
                    foreach ($itemData['batch_allocations'] as $alloc) {
                        $mfg = $alloc['manufacturing_date'] ?? null;
                        $exp = $alloc['expiry_date'] ?? null;
                        if ($mfg && $exp && strtotime((string) $mfg) > strtotime((string) $exp)) {
                            throw new InvalidInventoryOperationException('Manufacturing date cannot be after expiry date.');
                        }

                        PurchaseInvoiceBatchAllocation::create([
                            'business_id' => $locked->business_id,
                            'purchase_invoice_item_id' => $item->id,
                            'existing_batch_id' => ! empty($alloc['existing_batch_id']) ? (int) $alloc['existing_batch_id'] : null,
                            'manufacturer_batch_number' => $alloc['manufacturer_batch_number'] ?? null,
                            'manufacturing_date' => $mfg,
                            'expiry_date' => $exp,
                            'allocated_base_quantity' => number_format((float) $alloc['allocated_base_quantity'], self::SCALE, '.', ''),
                            'notes' => $alloc['notes'] ?? null,
                        ]);
                    }
                }
            }

            $locked->update([
                'subtotal' => $hasAnyPrice ? $subtotal : null,
                'updated_by' => $actorId,
                'version' => $locked->version + 1,
            ]);

            return $locked->load(['items.variant.product', 'items.purchaseUnit', 'items.baseUnit', 'items.batchAllocations']);
        });
    }
}
