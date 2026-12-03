<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\ReorderPolicy;
use Modules\Grocery\Models\ReorderRecommendation;
use Modules\Grocery\Models\ReplenishmentPlan;
use Modules\Grocery\Models\ReplenishmentPlanItem;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;

class ReorderService
{
    public function calculateNetDailyDemand(float $grossSales, float $returns, int $lookbackDays): float
    {
        if ($lookbackDays <= 0) {
            return 0.0;
        }
        $net = max(0.0, $grossSales - $returns);
        return round($net / $lookbackDays, 6);
    }

    public function calculateReorderPoint(float $avgDailyDemand, int $leadTimeDays, float $safetyStock): float
    {
        return round(($avgDailyDemand * $leadTimeDays) + $safetyStock, 6);
    }

    public function roundToPurchaseMultiple(float $requiredQty, float $minOrderQty, float $multiple): float
    {
        if ($requiredQty <= 0) {
            return 0.0;
        }
        $qty = max($requiredQty, $minOrderQty);
        if ($multiple > 0) {
            $qty = ceil($qty / $multiple) * $multiple;
        }
        return round($qty, 6);
    }

    public function getEligibleAvailableStock(int $businessId, int $warehouseId, int $variantId): float
    {
        $onHand = (float) StockBalance::where('business_id', $businessId)
            ->where('warehouse_id', $warehouseId)
            ->where('variant_id', $variantId)
            ->sum('quantity_on_hand');

        $restricted = (float) RestrictedStockBalance::where('business_id', $businessId)
            ->where('warehouse_id', $warehouseId)
            ->where('variant_id', $variantId)
            ->sum('quantity');

        return max(0.0, round($onHand - $restricted, 6));
    }

    public function evaluatePolicies(int $businessId): int
    {
        $policies = ReorderPolicy::where('business_id', $businessId)
            ->where('is_active', true)
            ->get();

        $count = 0;
        foreach ($policies as $policy) {
            if (!$policy->warehouse_id || !$policy->variant_id) {
                continue;
            }

            $available = $this->getEligibleAvailableStock($businessId, $policy->warehouse_id, $policy->variant_id);
            $target = (float) $policy->target_stock > 0 ? (float) $policy->target_stock : (float) $policy->max_stock;
            $rop = (float) $policy->reorder_point;

            $gap = max(0.0, $target - $available);
            $transferQty = 0.0;
            $purchaseQty = 0.0;
            $priority = 'covered';

            if ($available <= 0) {
                $priority = 'critical';
            } elseif ($available <= $rop) {
                $priority = 'reorder';
            }

            if ($gap > 0 && $available <= $rop) {
                // Check other warehouses for transferable surplus
                $otherBalances = StockBalance::where('business_id', $businessId)
                    ->where('variant_id', $policy->variant_id)
                    ->where('warehouse_id', '!=', $policy->warehouse_id)
                    ->get();

                foreach ($otherBalances as $ob) {
                    $otherAvail = $this->getEligibleAvailableStock($businessId, $ob->warehouse_id, $policy->variant_id);
                    $otherPolicy = ReorderPolicy::where('business_id', $businessId)
                        ->where('warehouse_id', $ob->warehouse_id)
                        ->where('variant_id', $policy->variant_id)
                        ->first();
                    $protected = $otherPolicy ? (float) $otherPolicy->reorder_point : 0.0;
                    $surplus = max(0.0, $otherAvail - $protected);
                    if ($surplus > 0) {
                        $take = min($gap - $transferQty, $surplus);
                        $transferQty += $take;
                    }
                    if ($transferQty >= $gap) {
                        break;
                    }
                }

                $remaining = max(0.0, $gap - $transferQty);
                $purchaseQty = $this->roundToPurchaseMultiple(
                    $remaining,
                    (float) $policy->min_order_qty,
                    (float) $policy->order_multiple
                );
            }

            ReorderRecommendation::updateOrCreate(
                [
                    'business_id' => $businessId,
                    'warehouse_id' => $policy->warehouse_id,
                    'product_id' => $policy->product_id,
                    'variant_id' => $policy->variant_id,
                ],
                [
                    'policy_id' => $policy->id,
                    'available_stock' => $available,
                    'incoming_stock' => 0,
                    'avg_daily_demand' => 0,
                    'suggested_transfer_qty' => $transferQty,
                    'suggested_purchase_qty' => $purchaseQty,
                    'priority' => $priority,
                    'status' => 'pending',
                    'evaluated_at' => now(),
                ]
            );
            $count++;
        }

        return $count;
    }

    public function generateRef(int $businessId): string
    {
        $prefix = 'RPL-' . now('Asia/Dhaka')->format('Ymd') . '-';
        $last = ReplenishmentPlan::where('business_id', $businessId)
            ->where('plan_ref', 'like', $prefix . '%')
            ->withTrashed()
            ->orderByDesc('id')
            ->value('plan_ref');

        $seq = 1;
        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $seq = ((int) $m[1]) + 1;
        }

        return $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }

    public function createPlan(int $businessId, int $userId, array $data): ReplenishmentPlan
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $status = ($data['submit_for_approval'] ?? false) ? 'pending_approval' : 'draft';

            $plan = ReplenishmentPlan::create([
                'business_id' => $businessId,
                'warehouse_id' => $data['warehouse_id'],
                'plan_ref' => $this->generateRef($businessId),
                'title' => $data['title'] ?? null,
                'status' => $status,
                'plan_date' => $data['plan_date'] ?? now('Asia/Dhaka')->toDateString(),
                'notes' => $data['notes'] ?? null,
                'created_by' => $userId,
            ]);

            $totalTransfer = 0.0;
            $totalPurchase = 0.0;
            $totalBudget = 0.0;

            foreach ($data['items'] as $item) {
                $tQty = (float) ($item['transfer_qty'] ?? 0);
                $pQty = (float) ($item['purchase_qty'] ?? 0);
                $uCost = (float) ($item['estimated_unit_cost'] ?? 0);
                $lineCost = round($pQty * $uCost, 2);

                ReplenishmentPlanItem::create([
                    'plan_id' => $plan->id,
                    'business_id' => $businessId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'] ?? null,
                    'source_warehouse_id' => $item['source_warehouse_id'] ?? null,
                    'transfer_qty' => $tQty,
                    'supplier_id' => $item['supplier_id'] ?? null,
                    'purchase_qty' => $pQty,
                    'estimated_unit_cost' => $uCost,
                    'estimated_line_cost' => $lineCost,
                    'override_reason' => $item['override_reason'] ?? null,
                ]);

                $totalTransfer += $tQty;
                $totalPurchase += $pQty;
                $totalBudget += $lineCost;
            }

            $plan->update([
                'total_products' => count($data['items']),
                'total_transfer_qty' => $totalTransfer,
                'total_purchase_qty' => $totalPurchase,
                'estimated_budget' => $totalBudget,
            ]);

            return $plan->fresh(['items', 'warehouse']);
        });
    }

    public function approvePlan(ReplenishmentPlan $plan, int $userId): ReplenishmentPlan
    {
        return DB::transaction(function () use ($plan, $userId) {
            $locked = ReplenishmentPlan::where('id', $plan->id)->lockForUpdate()->firstOrFail();
            if (!in_array($locked->status, ['draft', 'pending_approval'], true)) {
                throw ValidationException::withMessages(['status' => 'Only draft or pending plans can be approved.']);
            }
            $locked->update([
                'status' => 'approved',
                'approved_by' => $userId,
                'approved_at' => now(),
            ]);
            return $locked->fresh();
        });
    }

    public function generateDocuments(ReplenishmentPlan $plan): ReplenishmentPlan
    {
        return DB::transaction(function () use ($plan) {
            $locked = ReplenishmentPlan::where('id', $plan->id)->lockForUpdate()->firstOrFail();
            if ($locked->status === 'documents_generated') {
                return $locked;
            }
            if ($locked->status !== 'approved') {
                throw ValidationException::withMessages(['status' => 'Plan must be approved before generating documents.']);
            }
            $locked->update(['status' => 'documents_generated']);
            return $locked->fresh();
        });
    }
}
