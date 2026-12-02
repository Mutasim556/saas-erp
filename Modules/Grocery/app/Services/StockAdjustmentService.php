<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\StockTransferDiscrepancy;
use Modules\Grocery\Models\StockAdjustment;
use Modules\Grocery\Models\StockAdjustmentAuditLog;
use Modules\Grocery\Models\StockAdjustmentItem;

class StockAdjustmentService
{
    private const SCALE = 6;

    public function __construct(
        private readonly StockTransferService $transferService
    ) {}

    public function generateNextNumber(int $businessId): string
    {
        $last = StockAdjustment::query()
            ->where('business_id', $businessId)
            ->withTrashed()
            ->orderByDesc('id')
            ->value('adjustment_number');

        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $next = (int) $m[1] + 1;
        } else {
            $next = 1;
        }

        return sprintf('ADJ-%06d', $next);
    }

    public function createDraft(int $businessId, array $data, int $actorId): StockAdjustment
    {
        return DB::transaction(function () use ($businessId, $data, $actorId) {
            $warehouse = Warehouse::query()->where('business_id', $businessId)->findOrFail((int) $data['warehouse_id']);

            $adjustment = StockAdjustment::create([
                'business_id' => $businessId,
                'adjustment_number' => $this->generateNextNumber($businessId),
                'shop_id' => $data['shop_id'] ?? $warehouse->shop_id,
                'warehouse_id' => $warehouse->id,
                'adjustment_date' => $data['adjustment_date'] ?? now()->toDateString(),
                'adjustment_mode' => $data['adjustment_mode'] ?? 'delta',
                'reason_id' => $data['reason_id'] ?? null,
                'reason_text' => $data['reason_text'] ?? null,
                'notes' => $data['notes'] ?? null,
                'document_status' => 'draft',
                'approval_status' => 'not_submitted',
                'version' => 1,
                'transfer_discrepancy_id' => $data['transfer_discrepancy_id'] ?? null,
                'requested_by' => $actorId,
            ]);

            $this->syncItems($adjustment, $data['items'] ?? []);

            StockAdjustmentAuditLog::create([
                'business_id' => $businessId,
                'stock_adjustment_id' => $adjustment->id,
                'actor_id' => $actorId,
                'event' => 'created',
            ]);

            return $adjustment->load('items');
        });
    }

    public function updateDraft(StockAdjustment $adjustment, array $data, int $actorId): StockAdjustment
    {
        return DB::transaction(function () use ($adjustment, $data, $actorId) {
            $locked = StockAdjustment::query()
                ->where('business_id', $adjustment->business_id)
                ->lockForUpdate()
                ->findOrFail($adjustment->id);

            if ($locked->document_status !== 'draft') {
                throw ValidationException::withMessages(['document_status' => 'Only draft adjustments can be edited.']);
            }

            $locked->update([
                'warehouse_id' => $data['warehouse_id'] ?? $locked->warehouse_id,
                'adjustment_date' => $data['adjustment_date'] ?? $locked->adjustment_date,
                'adjustment_mode' => $data['adjustment_mode'] ?? $locked->adjustment_mode,
                'reason_id' => $data['reason_id'] ?? $locked->reason_id,
                'reason_text' => $data['reason_text'] ?? $locked->reason_text,
                'notes' => $data['notes'] ?? $locked->notes,
                'approval_status' => 'not_submitted',
                'version' => $locked->version + 1,
            ]);

            if (isset($data['items'])) {
                $locked->items()->delete();
                $this->syncItems($locked, $data['items']);
            }

            StockAdjustmentAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_adjustment_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'updated',
            ]);

            return $locked->load('items');
        });
    }

    public function submit(StockAdjustment $adjustment, int $actorId): StockAdjustment
    {
        return DB::transaction(function () use ($adjustment, $actorId) {
            $locked = StockAdjustment::query()
                ->where('business_id', $adjustment->business_id)
                ->lockForUpdate()
                ->findOrFail($adjustment->id);

            if ($locked->document_status !== 'draft') {
                throw ValidationException::withMessages(['document_status' => 'Only draft adjustments can be submitted.']);
            }

            $locked->update([
                'document_status' => 'submitted',
                'approval_status' => 'pending_approval',
                'version' => $locked->version + 1,
            ]);

            StockAdjustmentAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_adjustment_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'submitted',
            ]);

            return $locked;
        });
    }

    public function approve(StockAdjustment $adjustment, int $actorId): StockAdjustment
    {
        return DB::transaction(function () use ($adjustment, $actorId) {
            $locked = StockAdjustment::query()
                ->where('business_id', $adjustment->business_id)
                ->lockForUpdate()
                ->findOrFail($adjustment->id);

            if ($locked->approval_status !== 'pending_approval') {
                throw ValidationException::withMessages(['approval_status' => 'Only pending adjustments can be approved.']);
            }

            $locked->update([
                'approval_status' => 'approved',
                'approved_by' => $actorId,
                'approved_at' => now(),
                'version' => $locked->version + 1,
            ]);

            StockAdjustmentAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_adjustment_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'approved',
            ]);

            return $locked;
        });
    }

    public function reject(StockAdjustment $adjustment, int $actorId, string $reason): StockAdjustment
    {
        return DB::transaction(function () use ($adjustment, $actorId, $reason) {
            $locked = StockAdjustment::query()
                ->where('business_id', $adjustment->business_id)
                ->lockForUpdate()
                ->findOrFail($adjustment->id);

            if ($locked->approval_status !== 'pending_approval') {
                throw ValidationException::withMessages(['approval_status' => 'Only pending adjustments can be rejected.']);
            }

            $locked->update([
                'approval_status' => 'rejected',
                'rejected_by' => $actorId,
                'rejected_at' => now(),
                'rejection_reason' => $reason,
                'version' => $locked->version + 1,
            ]);

            StockAdjustmentAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_adjustment_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'rejected',
                'metadata' => ['reason' => $reason],
            ]);

            return $locked;
        });
    }

    public function post(StockAdjustment $adjustment, int $actorId, ?string $idempotencyKey = null): StockAdjustment
    {
        return DB::transaction(function () use ($adjustment, $actorId, $idempotencyKey) {
            $locked = StockAdjustment::query()
                ->where('business_id', $adjustment->business_id)
                ->lockForUpdate()
                ->findOrFail($adjustment->id);

            if ($idempotencyKey) {
                $existing = StockAdjustment::query()
                    ->where('business_id', $locked->business_id)
                    ->where('idempotency_key', $idempotencyKey)
                    ->first();
                if ($existing) {
                    return $existing->load('items');
                }
            }

            if ($locked->document_status === 'posted') {
                return $locked->load('items');
            }

            if ($locked->approval_status !== 'approved') {
                throw ValidationException::withMessages(['approval_status' => 'Adjustment must be approved before posting.']);
            }

            $posVal = '0.0000';
            $negVal = '0.0000';

            foreach ($locked->items()->lockForUpdate()->get() as $item) {
                $balance = StockBalance::query()
                    ->where('business_id', $locked->business_id)
                    ->where('warehouse_id', $locked->warehouse_id)
                    ->where('variant_id', $item->variant_id)
                    ->lockForUpdate()
                    ->first();

                $currentOnHand = (string) ($balance?->quantity_on_hand ?? '0.000000');

                // Stale snapshot detection for physical_count mode
                if ($locked->adjustment_mode === 'physical_count' && bccomp((string) $item->system_quantity_snapshot, $currentOnHand, self::SCALE) !== 0) {
                    throw ValidationException::withMessages([
                        'items' => "Stale physical count snapshot for variant #{$item->variant_id}: snapshot was {$item->system_quantity_snapshot}, current stock is {$currentOnHand}. Re-count required.",
                    ]);
                }

                // Condition reclassification (does not change total physical quantity)
                if ($locked->adjustment_mode === 'condition_reclass' && $item->target_condition_type) {
                    $qty = (string) abs((float) $item->base_quantity);
                    if (bccomp($qty, $currentOnHand, self::SCALE) > 0) {
                        throw ValidationException::withMessages(['items' => "Insufficient saleable stock to reclassify variant #{$item->variant_id}."]);
                    }
                    $balance->update([
                        'quantity_on_hand' => bcsub($currentOnHand, $qty, self::SCALE),
                        'version' => ($balance->version ?? 0) + 1,
                    ]);
                    RestrictedStockBalance::create([
                        'business_id' => $locked->business_id,
                        'warehouse_id' => $locked->warehouse_id,
                        'variant_id' => $item->variant_id,
                        'batch_id' => $item->batch_id,
                        'condition_type' => $item->target_condition_type,
                        'quantity' => $qty,
                        'carrying_value' => $item->total_cost,
                        'source_reference' => $locked->adjustment_number,
                    ]);
                    continue;
                }

                $baseDelta = (string) $item->base_quantity;
                $isNegative = bccomp($baseDelta, '0', self::SCALE) < 0;
                $absQty = $isNegative ? bcsub('0', $baseDelta, self::SCALE) : $baseDelta;

                if ($isNegative && ! $locked->transfer_discrepancy_id) {
                    if (bccomp($absQty, $currentOnHand, self::SCALE) > 0) {
                        throw ValidationException::withMessages([
                            'items' => "Negative stock prevented for variant #{$item->variant_id}: requested -{$absQty}, on hand {$currentOnHand}.",
                        ]);
                    }
                }

                // Update balance unless resolving an already-dispatched transfer shortage
                if (! $locked->transfer_discrepancy_id) {
                    if ($balance) {
                        $newQty = bcadd($currentOnHand, $baseDelta, self::SCALE);
                        $balance->update([
                            'quantity_on_hand' => $newQty,
                            'version' => ($balance->version ?? 0) + 1,
                        ]);
                    } else {
                        $variant = ProductVariant::findOrFail($item->variant_id);
                        $balance = StockBalance::create([
                            'business_id' => $locked->business_id,
                            'warehouse_id' => $locked->warehouse_id,
                            'variant_id' => $item->variant_id,
                            'base_unit_id' => $variant->base_unit_id ?? 1,
                            'quantity_on_hand' => $baseDelta,
                            'version' => 1,
                        ]);
                    }

                    $movement = StockMovement::create([
                        'business_id' => $locked->business_id,
                        'variant_id' => $item->variant_id,
                        'warehouse_id' => $locked->warehouse_id,
                        'movement_type' => $isNegative ? 'adjustment_out' : 'adjustment_in',
                        'direction' => $isNegative ? 'out' : 'in',
                        'quantity' => $absQty,
                        'unit_id' => $item->unit_id ?? $balance->base_unit_id,
                        'conversion_numerator' => 1,
                        'conversion_denominator' => 1,
                        'base_unit_id' => $balance->base_unit_id,
                        'base_quantity' => $absQty,
                        'source_type' => StockAdjustment::class,
                        'source_id' => $locked->id,
                        'source_line_id' => $item->id,
                        'idempotency_key' => "gsa-{$locked->id}-{$item->id}",
                        'occurred_at' => now(),
                        'posted_at' => now(),
                        'notes' => "Stock adjustment {$locked->adjustment_number}",
                        'created_by' => $actorId,
                    ]);

                    $item->update(['stock_movement_id' => $movement->id]);
                }

                if ($isNegative) {
                    $negVal = bcadd($negVal, (string) $item->total_cost, 4);
                } else {
                    $posVal = bcadd($posVal, (string) $item->total_cost, 4);
                }
            }

            if ($locked->transfer_discrepancy_id) {
                $disc = StockTransferDiscrepancy::where('business_id', $locked->business_id)->find($locked->transfer_discrepancy_id);
                if ($disc) {
                    $disc->update([
                        'investigation_status' => 'resolved',
                        'resolved_by' => $actorId,
                        'resolved_at' => now(),
                        'resolution_notes' => "Resolved via {$locked->adjustment_number}",
                    ]);
                }
            }

            $locked->update([
                'document_status' => 'posted',
                'idempotency_key' => $idempotencyKey,
                'posted_by' => $actorId,
                'posted_at' => now(),
                'total_positive_value' => $posVal,
                'total_negative_value' => $negVal,
                'net_value_change' => bcsub($posVal, $negVal, 4),
                'version' => $locked->version + 1,
            ]);

            StockAdjustmentAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_adjustment_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'posted',
            ]);

            return $locked->load('items');
        });
    }

    public function reverse(StockAdjustment $adjustment, int $actorId): StockAdjustment
    {
        return DB::transaction(function () use ($adjustment, $actorId) {
            $locked = StockAdjustment::query()
                ->where('business_id', $adjustment->business_id)
                ->lockForUpdate()
                ->findOrFail($adjustment->id);

            if ($locked->document_status !== 'posted') {
                throw ValidationException::withMessages(['document_status' => 'Only posted adjustments can be reversed.']);
            }

            $reversal = StockAdjustment::create([
                'business_id' => $locked->business_id,
                'adjustment_number' => $this->generateNextNumber($locked->business_id),
                'shop_id' => $locked->shop_id,
                'warehouse_id' => $locked->warehouse_id,
                'adjustment_date' => now()->toDateString(),
                'adjustment_mode' => 'delta',
                'reason_text' => "Reversal of {$locked->adjustment_number}",
                'document_status' => 'draft',
                'approval_status' => 'approved',
                'original_adjustment_id' => $locked->id,
                'requested_by' => $actorId,
                'approved_by' => $actorId,
                'approved_at' => now(),
            ]);

            foreach ($locked->items as $item) {
                StockAdjustmentItem::create([
                    'business_id' => $locked->business_id,
                    'stock_adjustment_id' => $reversal->id,
                    'product_id' => $item->product_id,
                    'variant_id' => $item->variant_id,
                    'unit_id' => $item->unit_id,
                    'conversion_factor' => $item->conversion_factor,
                    'system_quantity_snapshot' => $item->system_quantity_snapshot,
                    'adjustment_quantity' => bcsub('0', (string) $item->adjustment_quantity, self::SCALE),
                    'base_quantity' => bcsub('0', (string) $item->base_quantity, self::SCALE),
                    'batch_id' => $item->batch_id,
                    'condition_type' => $item->condition_type,
                    'unit_cost' => $item->unit_cost,
                    'total_cost' => $item->total_cost,
                    'valuation_method' => $item->valuation_method,
                ]);
            }

            $this->post($reversal, $actorId, "rev-{$locked->id}");

            $locked->update([
                'document_status' => 'reversed',
                'reversed_by' => $actorId,
                'reversed_at' => now(),
                'version' => $locked->version + 1,
            ]);

            return $reversal->load('items');
        });
    }

    private function syncItems(StockAdjustment $adjustment, array $items): void
    {
        $posVal = '0.0000';
        $negVal = '0.0000';

        foreach ($items as $line) {
            $variant = ProductVariant::where('business_id', $adjustment->business_id)->findOrFail((int) $line['variant_id']);
            $balance = StockBalance::where('business_id', $adjustment->business_id)
                ->where('warehouse_id', $adjustment->warehouse_id)
                ->where('variant_id', $variant->id)
                ->first();

            $sysQty = (string) ($balance?->quantity_on_hand ?? '0.000000');
            $factor = (string) ($line['conversion_factor'] ?? '1');

            if ($adjustment->adjustment_mode === 'physical_count' && isset($line['entered_physical_quantity'])) {
                $physBase = bcmul((string) $line['entered_physical_quantity'], $factor, self::SCALE);
                $baseDelta = bcsub($physBase, $sysQty, self::SCALE);
                $adjQty = bcdiv($baseDelta, $factor, self::SCALE);
            } else {
                $adjQty = (string) ($line['adjustment_quantity'] ?? '0');
                $baseDelta = bcmul($adjQty, $factor, self::SCALE);
            }

            $absBase = bccomp($baseDelta, '0', self::SCALE) < 0 ? bcsub('0', $baseDelta, self::SCALE) : $baseDelta;
            $valMethod = $line['valuation_method'] ?? 'fifo';

            if (bccomp($baseDelta, '0', self::SCALE) > 0 && isset($line['unit_cost'])) {
                $unitCost = (string) $line['unit_cost'];
                $totalCost = bcmul($absBase, $unitCost, 4);
            } else {
                $est = $this->transferService->estimateProvisionalCost($adjustment->business_id, $adjustment->warehouse_id, $variant->id, $absBase, $valMethod);
                $unitCost = $est['unit_cost'];
                $totalCost = $est['total_cost'];
            }

            StockAdjustmentItem::create([
                'business_id' => $adjustment->business_id,
                'stock_adjustment_id' => $adjustment->id,
                'product_id' => $variant->product_id,
                'variant_id' => $variant->id,
                'unit_id' => $line['unit_id'] ?? $variant->base_unit_id,
                'conversion_factor' => $factor,
                'system_quantity_snapshot' => $sysQty,
                'snapshot_taken_at' => now(),
                'entered_physical_quantity' => $line['entered_physical_quantity'] ?? null,
                'adjustment_quantity' => $adjQty,
                'base_quantity' => $baseDelta,
                'batch_id' => $line['batch_id'] ?? null,
                'condition_type' => $line['condition_type'] ?? 'saleable',
                'target_condition_type' => $line['target_condition_type'] ?? null,
                'unit_cost' => $unitCost,
                'total_cost' => $totalCost,
                'valuation_method' => $valMethod,
                'notes' => $line['notes'] ?? null,
            ]);

            if (bccomp($baseDelta, '0', self::SCALE) < 0) {
                $negVal = bcadd($negVal, (string) $totalCost, 4);
            } else {
                $posVal = bcadd($posVal, (string) $totalCost, 4);
            }
        }

        $adjustment->update([
            'total_positive_value' => $posVal,
            'total_negative_value' => $negVal,
            'net_value_change' => bcsub($posVal, $negVal, 4),
        ]);
    }
}
