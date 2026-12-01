<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseInvoiceItem;
use Modules\Grocery\Models\SupplierProduct;
use Modules\Grocery\Models\VariantUnit;

class PurchaseConversionService
{
    public const SCALE = 6;
    public const DIV_SCALE = 12;

    /**
     * Calculate exact rational conversion and normalized base-unit cost for a purchase line.
     *
     * @param  array<string, mixed>  $itemData
     * @return array<string, mixed>
     */
    public function calculateLineConversion(
        int $businessId,
        ProductVariant $variant,
        array $itemData,
        ?int $supplierId = null
    ): array {
        $variantUnitId = ! empty($itemData['variant_unit_id']) ? (int) $itemData['variant_unit_id'] : null;
        $numerator = '1.000000';
        $denominator = '1.000000';
        $purchaseUnitId = $variant->base_unit_id;
        $conversionSource = 'base_unit';

        if ($variantUnitId !== null) {
            $vu = VariantUnit::query()
                ->where('business_id', $businessId)
                ->where('variant_id', $variant->id)
                ->findOrFail($variantUnitId);

            $numerator = number_format((float) $vu->numerator, self::SCALE, '.', '');
            $denominator = number_format((float) $vu->denominator, self::SCALE, '.', '');
            $purchaseUnitId = $vu->unit_id;
            $conversionSource = 'variant_unit';
        } elseif ($supplierId !== null) {
            $supplierProduct = SupplierProduct::query()
                ->where('business_id', $businessId)
                ->where('supplier_id', $supplierId)
                ->where('variant_id', $variant->id)
                ->first();

            $supplierUnitId = $supplierProduct?->preferred_purchase_unit_id ?? null;
            if ($supplierUnitId !== null) {
                $vu = VariantUnit::query()
                    ->where('business_id', $businessId)
                    ->where('variant_id', $variant->id)
                    ->where('id', $supplierUnitId)
                    ->where('status', 'active')
                    ->first();

                if ($vu) {
                    $variantUnitId = $vu->id;
                    $numerator = number_format((float) $vu->numerator, self::SCALE, '.', '');
                    $denominator = number_format((float) $vu->denominator, self::SCALE, '.', '');
                    $purchaseUnitId = $vu->unit_id;
                    $conversionSource = 'supplier_product';
                }
            }
        }

        if ($variantUnitId === null) {
            $defaultVu = VariantUnit::query()
                ->where('business_id', $businessId)
                ->where('variant_id', $variant->id)
                ->where('is_default_purchase_unit', true)
                ->where('status', 'active')
                ->first();

            if ($defaultVu) {
                $variantUnitId = $defaultVu->id;
                $numerator = number_format((float) $defaultVu->numerator, self::SCALE, '.', '');
                $denominator = number_format((float) $defaultVu->denominator, self::SCALE, '.', '');
                $purchaseUnitId = $defaultVu->unit_id;
                $conversionSource = 'variant_unit';
            }
        }

        $measuredGross = isset($itemData['measured_weight_gross']) && $itemData['measured_weight_gross'] !== '' && $itemData['measured_weight_gross'] !== null
            ? number_format((float) $itemData['measured_weight_gross'], self::SCALE, '.', '')
            : null;
        $measuredTare = isset($itemData['measured_weight_tare']) && $itemData['measured_weight_tare'] !== '' && $itemData['measured_weight_tare'] !== null
            ? number_format((float) $itemData['measured_weight_tare'], self::SCALE, '.', '')
            : '0.000000';
        $measuredNet = null;

        if ($measuredGross !== null) {
            if (bccomp($measuredTare, '0.000000', self::SCALE) < 0) {
                throw new InvalidInventoryOperationException('Measured tare weight cannot be negative.');
            }
            $measuredNet = bcsub($measuredGross, $measuredTare, self::SCALE);
            if (bccomp($measuredNet, '0.000000', self::SCALE) <= 0) {
                throw new InvalidInventoryOperationException('Measured net weight must be greater than zero.');
            }
            $quantity = $measuredNet;
            $conversionSource = 'measured_weight';
        } else {
            $quantity = number_format((float) $itemData['quantity'], self::SCALE, '.', '');
            if (bccomp($quantity, '0.000000', self::SCALE) <= 0) {
                throw new InvalidInventoryOperationException('Purchase quantity must be greater than zero.');
            }
        }

        $ratio = bcdiv($numerator, $denominator, self::DIV_SCALE);
        $baseQuantity = bcmul($quantity, $ratio, self::SCALE);

        $unitPrice = isset($itemData['unit_purchase_price']) && $itemData['unit_purchase_price'] !== '' && $itemData['unit_purchase_price'] !== null
            ? number_format((float) $itemData['unit_purchase_price'], self::SCALE, '.', '')
            : null;

        $grossLineAmount = null;
        $normalizedBaseUnitCost = null;

        if ($unitPrice !== null) {
            $grossLineAmount = bcmul($quantity, $unitPrice, self::SCALE);
            if (bccomp($baseQuantity, '0.000000', self::SCALE) > 0) {
                $normalizedBaseUnitCost = bcdiv($grossLineAmount, $baseQuantity, self::SCALE);
            }
        }

        return [
            'variant_unit_id' => $variantUnitId,
            'purchase_unit_id' => $purchaseUnitId,
            'base_unit_id' => $variant->base_unit_id,
            'quantity' => $quantity,
            'conversion_numerator' => $numerator,
            'conversion_denominator' => $denominator,
            'base_quantity' => $baseQuantity,
            'conversion_source' => $conversionSource,
            'conversion_status' => 'current',
            'unit_purchase_price' => $unitPrice,
            'gross_line_amount' => $grossLineAmount,
            'normalized_base_unit_cost' => $normalizedBaseUnitCost,
            'measured_weight_gross' => $measuredGross,
            'measured_weight_tare' => $measuredGross !== null ? $measuredTare : null,
            'measured_weight_net' => $measuredNet,
            'conversion_verified_at' => now(),
        ];
    }

    /**
     * Detect items on an invoice whose snapshotted conversion no longer matches current VariantUnit configuration.
     *
     * @return array<int, int>
     */
    public function detectStaleConversions(PurchaseInvoice $invoice): array
    {
        $invoice->loadMissing('items.variantUnit');
        $staleItemIds = [];

        foreach ($invoice->items as $item) {
            if (! $item->variant_unit_id || ! $item->variantUnit) {
                continue;
            }

            $currentNum = number_format((float) $item->variantUnit->numerator, self::SCALE, '.', '');
            $currentDen = number_format((float) $item->variantUnit->denominator, self::SCALE, '.', '');
            $snapNum = number_format((float) $item->conversion_numerator, self::SCALE, '.', '');
            $snapDen = number_format((float) $item->conversion_denominator, self::SCALE, '.', '');

            $vuStatus = $item->variantUnit->status instanceof \BackedEnum
                ? $item->variantUnit->status->value
                : $item->variantUnit->status;

            if (bccomp($currentNum, $snapNum, self::SCALE) !== 0
                || bccomp($currentDen, $snapDen, self::SCALE) !== 0
                || $vuStatus !== 'active'
            ) {
                $staleItemIds[] = $item->id;
            }
        }

        return $staleItemIds;
    }

    /**
     * Refresh a draft invoice item's conversion snapshot from current VariantUnit configuration.
     */
    public function refreshItemConversion(PurchaseInvoiceItem $item, int $actorId): PurchaseInvoiceItem
    {
        $invoice = $item->purchaseInvoice;
        if (! $invoice || $invoice->document_status !== 'draft') {
            throw new InvalidInventoryOperationException('Only draft purchase invoice items can refresh conversions.');
        }

        return DB::transaction(function () use ($item, $invoice, $actorId) {
            $variant = ProductVariant::query()
                ->where('business_id', $invoice->business_id)
                ->findOrFail($item->variant_id);

            $calc = $this->calculateLineConversion(
                $invoice->business_id,
                $variant,
                [
                    'variant_unit_id' => $item->variant_unit_id,
                    'quantity' => $item->quantity,
                    'unit_purchase_price' => $item->unit_purchase_price,
                    'measured_weight_gross' => $item->measured_weight_gross,
                    'measured_weight_tare' => $item->measured_weight_tare,
                ],
                $invoice->supplier_id
            );

            $item->update([
                ...$calc,
                'updated_by' => $actorId,
            ]);

            return $item->fresh();
        });
    }

    /**
     * Finalized conversion contract for G040 operational stock posting.
     *
     * @return array<string, mixed>
     */
    public function getFinalizedConversionSummary(PurchaseInvoice $invoice): array
    {
        $invoice->loadMissing('items');
        $staleIds = $this->detectStaleConversions($invoice);

        return [
            'purchase_invoice_id' => $invoice->id,
            'has_stale_conversions' => count($staleIds) > 0,
            'stale_item_ids' => $staleIds,
            'items' => $invoice->items->map(fn (PurchaseInvoiceItem $item) => [
                'purchase_invoice_item_id' => $item->id,
                'variant_id' => $item->variant_id,
                'base_quantity' => $item->base_quantity,
                'normalized_base_unit_cost' => $item->normalized_base_unit_cost,
                'conversion_source' => $item->conversion_source,
                'conversion_status' => in_array($item->id, $staleIds, true) ? 'stale' : $item->conversion_status,
            ])->values()->all(),
        ];
    }
}
