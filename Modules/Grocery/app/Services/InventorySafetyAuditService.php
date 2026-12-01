<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\InventoryValuationBalance;
use Modules\Grocery\Models\StockBalance;

class InventorySafetyAuditService
{
    public const SCALE = 6;

    public function __construct(
        protected StockBalanceReconciliationService $reconciliationService,
    ) {}

    /**
     * Run a read-only inventory safety & integrity audit for a business.
     *
     * @return array<string, mixed>
     */
    public function runAudit(int $businessId): array
    {
        $issues = [];

        $negativePhysical = StockBalance::query()
            ->where('business_id', $businessId)
            ->where('quantity_on_hand', '<', 0)
            ->get();

        foreach ($negativePhysical as $bal) {
            $issues[] = [
                'severity' => 'critical',
                'code' => 'NEGATIVE_PHYSICAL_BALANCE',
                'message' => "Variant #{$bal->variant_id} at Warehouse #{$bal->warehouse_id} has negative physical balance ({$bal->quantity_on_hand}).",
            ];
        }

        $negativeBatch = BatchStockBalance::query()
            ->where('business_id', $businessId)
            ->where('quantity_on_hand', '<', 0)
            ->get();

        foreach ($negativeBatch as $bb) {
            $issues[] = [
                'severity' => 'critical',
                'code' => 'NEGATIVE_BATCH_BALANCE',
                'message' => "Batch #{$bb->batch_id} at Warehouse #{$bb->warehouse_id} has negative batch balance ({$bb->quantity_on_hand}).",
            ];
        }

        $reconciliation = $this->reconciliationService->reconcile($businessId);
        if (! $reconciliation['is_consistent']) {
            $issues[] = [
                'severity' => 'critical',
                'code' => 'MOVEMENT_BALANCE_MISMATCH',
                'message' => 'Stock balance projections do not match the immutable movement ledger.',
            ];
        }

        $unresolvedValuation = InventoryValuationBalance::query()
            ->where('business_id', $businessId)
            ->where('unresolved_cost_quantity', '>', 0)
            ->count();

        if ($unresolvedValuation > 0) {
            $issues[] = [
                'severity' => 'warning',
                'code' => 'UNRESOLVED_ACQUISITION_COST',
                'message' => "{$unresolvedValuation} valuation pool(s) contain unresolved acquisition costs.",
            ];
        }

        return [
            'business_id' => $businessId,
            'checked_at' => now()->toIso8601String(),
            'negative_physical_count' => $negativePhysical->count(),
            'negative_batch_count' => $negativeBatch->count(),
            'critical_count' => collect($issues)->where('severity', 'critical')->count(),
            'warning_count' => collect($issues)->where('severity', 'warning')->count(),
            'issues' => $issues,
            'is_safe' => collect($issues)->where('severity', 'critical')->isEmpty(),
        ];
    }
}
