<?php

namespace Modules\Grocery\Services;

use Modules\Business\Models\Business;
use Modules\Grocery\Models\StockAlert;
use Modules\Grocery\Models\StockPolicy;

class LowStockMonitoringService
{
    public const SCALE = 6;

    public function __construct(
        protected CurrentStockQueryService $currentStockService,
    ) {}

    /**
     * Evaluate all active stock policies for a business and update/create/resolve alerts.
     *
     * @return array{evaluated: int, created: int, updated: int, resolved: int}
     */
    public function evaluateBusiness(Business $business, bool $dryRun = false): array
    {
        $policies = StockPolicy::query()
            ->where('business_id', $business->id)
            ->where('status', 'active')
            ->where('monitoring_enabled', true)
            ->with(['variant.baseUnit', 'preferredPurchaseUnit.unit'])
            ->get();

        $evaluated = 0;
        $created = 0;
        $updated = 0;
        $resolved = 0;

        foreach ($policies as $policy) {
            $evaluated++;
            $filters = [
                'shop_id' => $policy->scope_type === 'shop' ? $policy->shop_id : 'all',
                'warehouse_id' => $policy->scope_type === 'warehouse' ? $policy->warehouse_id : 'all',
            ];

            $stock = $this->currentStockService->query($business->id, $filters)['items']
                ->firstWhere('variant_id', $policy->variant_id);

            if (! $stock || ! $stock['is_initialized']) {
                continue;
            }

            $monitoredQty = (string) $stock['eligible_quantity'];
            $classification = $this->classify($monitoredQty, $policy);

            $scopeId = match ($policy->scope_type) {
                'warehouse' => (int) $policy->warehouse_id,
                'shop' => (int) $policy->shop_id,
                default => $business->id,
            };

            $existingAlert = StockAlert::query()
                ->where('business_id', $business->id)
                ->where('variant_id', $policy->variant_id)
                ->where('stock_policy_id', $policy->id)
                ->where('monitoring_scope_type', $policy->scope_type)
                ->where('monitoring_scope_id', $scopeId)
                ->whereIn('status', ['active', 'acknowledged'])
                ->first();

            $isShortage = in_array($classification['status'], ['out_of_stock', 'critical_stock', 'low_stock', 'reorder_required'], true);

            if ($isShortage) {
                $recommended = $this->calculateRecommendedQuantity($monitoredQty, $policy);

                if ($existingAlert) {
                    if (! $dryRun) {
                        $existingAlert->update([
                            'severity' => $classification['status'],
                            'monitored_quantity' => $monitoredQty,
                            'applicable_threshold' => $classification['threshold'],
                            'recommended_quantity' => $recommended['recommended_base_quantity'],
                            'last_evaluated_at' => now(),
                        ]);
                    }
                    $updated++;
                } else {
                    if (! $dryRun) {
                        StockAlert::create([
                            'business_id' => $business->id,
                            'variant_id' => $policy->variant_id,
                            'stock_policy_id' => $policy->id,
                            'monitoring_scope_type' => $policy->scope_type,
                            'monitoring_scope_id' => $scopeId,
                            'severity' => $classification['status'],
                            'alert_type' => $classification['status'],
                            'monitored_quantity' => $monitoredQty,
                            'applicable_threshold' => $classification['threshold'],
                            'recommended_quantity' => $recommended['recommended_base_quantity'],
                            'status' => 'active',
                            'first_detected_at' => now(),
                            'last_evaluated_at' => now(),
                        ]);
                    }
                    $created++;
                }
            } elseif ($existingAlert) {
                if (! $dryRun) {
                    $existingAlert->update([
                        'status' => 'resolved',
                        'resolved_at' => now(),
                        'resolution_reason' => 'Stock replenished above threshold',
                        'last_evaluated_at' => now(),
                    ]);
                }
                $resolved++;
            }
        }

        return compact('evaluated', 'created', 'updated', 'resolved');
    }

    /**
     * @return array{status: string, threshold: string}
     */
    public function classify(string $monitoredQty, StockPolicy $policy): array
    {
        if (bccomp($monitoredQty, '0', self::SCALE) <= 0) {
            return ['status' => 'out_of_stock', 'threshold' => '0.000000'];
        }

        if ($policy->safety_stock !== null && bccomp($monitoredQty, (string) $policy->safety_stock, self::SCALE) <= 0) {
            return ['status' => 'critical_stock', 'threshold' => (string) $policy->safety_stock];
        }

        if ($policy->minimum_stock !== null && bccomp($monitoredQty, (string) $policy->minimum_stock, self::SCALE) <= 0) {
            return ['status' => 'low_stock', 'threshold' => (string) $policy->minimum_stock];
        }

        if ($policy->reorder_point !== null && bccomp($monitoredQty, (string) $policy->reorder_point, self::SCALE) <= 0) {
            return ['status' => 'reorder_required', 'threshold' => (string) $policy->reorder_point];
        }

        if ($policy->maximum_stock !== null && bccomp($monitoredQty, (string) $policy->maximum_stock, self::SCALE) > 0) {
            return ['status' => 'overstock', 'threshold' => (string) $policy->maximum_stock];
        }

        return ['status' => 'healthy', 'threshold' => (string) ($policy->reorder_point ?? '0.000000')];
    }

    /**
     * @return array{required_base_quantity: string, recommended_base_quantity: string, max_stock_conflict: bool}
     */
    public function calculateRecommendedQuantity(string $monitoredQty, StockPolicy $policy): array
    {
        $target = (string) ($policy->target_stock ?? $policy->reorder_point ?? '0.000000');
        $required = bccomp($target, $monitoredQty, self::SCALE) > 0
            ? bcsub($target, $monitoredQty, self::SCALE)
            : '0.000000';

        $recommended = $required;

        if ($policy->minimum_order_quantity !== null && bccomp($recommended, (string) $policy->minimum_order_quantity, self::SCALE) < 0 && bccomp($recommended, '0', self::SCALE) > 0) {
            $recommended = (string) $policy->minimum_order_quantity;
        }

        if ($policy->preferredPurchaseUnit && bccomp((string) $policy->preferredPurchaseUnit->conversion_factor, '0', self::SCALE) > 0) {
            $factor = (string) $policy->preferredPurchaseUnit->conversion_factor;
            $packs = ceil((float) bcdiv($recommended, $factor, self::SCALE));
            $recommended = bcmul((string) $packs, $factor, self::SCALE);
        }

        $projected = bcadd($monitoredQty, $recommended, self::SCALE);
        $maxConflict = $policy->maximum_stock !== null && bccomp($projected, (string) $policy->maximum_stock, self::SCALE) > 0;

        return [
            'required_base_quantity' => $required,
            'recommended_base_quantity' => $recommended,
            'max_stock_conflict' => $maxConflict,
        ];
    }
}
