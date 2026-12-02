<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Contracts\PricingCostProvider;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\PurchaseInvoiceItem;

class InventoryPricingCostProvider implements PricingCostProvider
{
    public const SCALE = 6;

    public function getCostPerBaseUnit(
        int $businessId,
        int $variantId,
        string $costBasis = 'weighted_average',
        ?int $batchId = null,
    ): array {
        return match ($costBasis) {
            'latest_purchase' => $this->resolveLatestPurchaseCost($businessId, $variantId),
            'batch_specific' => $this->resolveBatchCost($businessId, $variantId, $batchId),
            default => $this->resolveWeightedAverageCost($businessId, $variantId),
        };
    }

    private function resolveWeightedAverageCost(int $businessId, int $variantId): array
    {
        $balances = InventoryValuationBalance::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('valued_quantity', '>', 0)
            ->get();

        $totalQty = '0.000000';
        $totalVal = '0.000000';

        foreach ($balances as $balance) {
            $totalQty = bcadd($totalQty, (string) $balance->valued_quantity, self::SCALE);
            $totalVal = bcadd($totalVal, (string) $balance->known_inventory_value, self::SCALE);
        }

        if (bccomp($totalQty, '0', self::SCALE) > 0) {
            $unitCost = bcdiv($totalVal, $totalQty, self::SCALE);

            return [
                'variant_id' => $variantId,
                'cost_per_base_unit' => $unitCost,
                'cost_basis' => 'weighted_average',
                'available' => true,
                'source_reference' => 'inventory_valuation_balance',
                'calculated_at' => now()->toIso8601String(),
            ];
        }

        $layers = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('is_cost_known', true)
            ->where('remaining_quantity', '>', 0)
            ->get();

        $layerQty = '0.000000';
        $layerVal = '0.000000';
        foreach ($layers as $layer) {
            $layerQty = bcadd($layerQty, (string) $layer->remaining_quantity, self::SCALE);
            $layerVal = bcadd($layerVal, (string) ($layer->remaining_value ?? '0'), self::SCALE);
        }

        if (bccomp($layerQty, '0', self::SCALE) > 0) {
            return [
                'variant_id' => $variantId,
                'cost_per_base_unit' => bcdiv($layerVal, $layerQty, self::SCALE),
                'cost_basis' => 'weighted_average',
                'available' => true,
                'source_reference' => 'inventory_cost_layers',
                'calculated_at' => now()->toIso8601String(),
            ];
        }

        return [
            'variant_id' => $variantId,
            'cost_per_base_unit' => null,
            'cost_basis' => 'weighted_average',
            'available' => false,
            'source_reference' => null,
            'calculated_at' => now()->toIso8601String(),
        ];
    }

    private function resolveLatestPurchaseCost(int $businessId, int $variantId): array
    {
        $latestLayer = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('source_type', 'purchase_invoice')
            ->where('is_cost_known', true)
            ->whereNotNull('unit_cost')
            ->orderByDesc('acquired_at')
            ->orderByDesc('id')
            ->first();

        if ($latestLayer && $latestLayer->unit_cost !== null) {
            return [
                'variant_id' => $variantId,
                'cost_per_base_unit' => (string) $latestLayer->unit_cost,
                'cost_basis' => 'latest_purchase',
                'available' => true,
                'source_reference' => "purchase_invoice:{$latestLayer->source_id}",
                'calculated_at' => now()->toIso8601String(),
            ];
        }

        $postedItem = PurchaseInvoiceItem::query()
            ->where('grocery_purchase_invoice_items.business_id', $businessId)
            ->where('grocery_purchase_invoice_items.variant_id', $variantId)
            ->join('grocery_purchase_invoices', 'grocery_purchase_invoices.id', '=', 'grocery_purchase_invoice_items.purchase_invoice_id')
            ->where('grocery_purchase_invoices.document_status', 'posted')
            ->orderByDesc('grocery_purchase_invoices.posted_at')
            ->orderByDesc('grocery_purchase_invoice_items.id')
            ->select('grocery_purchase_invoice_items.*')
            ->first();

        if ($postedItem && $postedItem->normalized_base_unit_cost !== null) {
            return [
                'variant_id' => $variantId,
                'cost_per_base_unit' => (string) $postedItem->normalized_base_unit_cost,
                'cost_basis' => 'latest_purchase',
                'available' => true,
                'source_reference' => "purchase_invoice_item:{$postedItem->id}",
                'calculated_at' => now()->toIso8601String(),
            ];
        }

        return [
            'variant_id' => $variantId,
            'cost_per_base_unit' => null,
            'cost_basis' => 'latest_purchase',
            'available' => false,
            'source_reference' => null,
            'calculated_at' => now()->toIso8601String(),
        ];
    }

    private function resolveBatchCost(int $businessId, int $variantId, ?int $batchId): array
    {
        if (! $batchId) {
            return [
                'variant_id' => $variantId,
                'cost_per_base_unit' => null,
                'cost_basis' => 'batch_specific',
                'available' => false,
                'source_reference' => null,
                'reason' => 'batch_context_required',
                'calculated_at' => now()->toIso8601String(),
            ];
        }

        $layers = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->where('batch_id', $batchId)
            ->where('remaining_quantity', '>', 0)
            ->get();

        if ($layers->isEmpty() || $layers->contains(fn ($l) => ! $l->is_cost_known || $l->unit_cost === null)) {
            return [
                'variant_id' => $variantId,
                'cost_per_base_unit' => null,
                'cost_basis' => 'batch_specific',
                'available' => false,
                'source_reference' => null,
                'reason' => 'batch_cost_unknown',
                'calculated_at' => now()->toIso8601String(),
            ];
        }

        $distinctCosts = $layers->pluck('unit_cost')->map(fn ($c) => bcadd((string) $c, '0', self::SCALE))->unique();
        if ($distinctCosts->count() > 1) {
            return [
                'variant_id' => $variantId,
                'cost_per_base_unit' => null,
                'cost_basis' => 'batch_specific',
                'available' => false,
                'source_reference' => null,
                'reason' => 'ambiguous_batch_cost',
                'calculated_at' => now()->toIso8601String(),
            ];
        }

        return [
            'variant_id' => $variantId,
            'cost_per_base_unit' => (string) $distinctCosts->first(),
            'cost_basis' => 'batch_specific',
            'available' => true,
            'source_reference' => "batch:{$batchId}",
            'calculated_at' => now()->toIso8601String(),
        ];
    }
}
