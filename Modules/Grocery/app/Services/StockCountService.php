<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockAdjustment;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\StockCount;
use Modules\Grocery\Models\StockCountAttempt;
use Modules\Grocery\Models\StockCountAuditLog;
use Modules\Grocery\Models\StockCountItem;

class StockCountService
{
    private const SCALE = 6;

    public function __construct(
        private readonly StockAdjustmentService $adjustmentService
    ) {}

    public function generateNextNumber(int $businessId): string
    {
        $last = StockCount::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('count_number');

        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $next = (int) $m[1] + 1;
        } else {
            $next = 1;
        }

        return sprintf('CNT-%06d', $next);
    }

    public function createCount(int $businessId, array $data, int $actorId): StockCount
    {
        return DB::transaction(function () use ($businessId, $data, $actorId) {
            $warehouse = Warehouse::query()->where('business_id', $businessId)->findOrFail((int) $data['warehouse_id']);

            $count = StockCount::create([
                'business_id' => $businessId,
                'count_number' => $this->generateNextNumber($businessId),
                'title' => $data['title'],
                'shop_id' => $data['shop_id'] ?? $warehouse->shop_id,
                'warehouse_id' => $warehouse->id,
                'count_method' => $data['count_method'] ?? 'full_warehouse',
                'movement_policy' => $data['movement_policy'] ?? 'movement_aware',
                'is_blind' => (bool) ($data['is_blind'] ?? false),
                'scheduled_date' => $data['scheduled_date'] ?? now()->toDateString(),
                'document_status' => 'draft',
                'version' => 1,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
            ]);

            $variantIds = $data['variant_ids'] ?? [];
            $balances = StockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->when(count($variantIds) > 0, fn ($q) => $q->whereIn('variant_id', $variantIds))
                ->get();

            if ($balances->isEmpty() && count($variantIds) > 0) {
                foreach ($variantIds as $vid) {
                    $variant = ProductVariant::where('business_id', $businessId)->findOrFail((int) $vid);
                    StockCountItem::create([
                        'business_id' => $businessId,
                        'stock_count_id' => $count->id,
                        'product_id' => $variant->product_id,
                        'variant_id' => $variant->id,
                        'expected_quantity_snapshot' => '0.000000',
                    ]);
                }
            } else {
                foreach ($balances as $bal) {
                    $variant = ProductVariant::find($bal->variant_id);
                    if (! $variant) {
                        continue;
                    }
                    StockCountItem::create([
                        'business_id' => $businessId,
                        'stock_count_id' => $count->id,
                        'product_id' => $variant->product_id,
                        'variant_id' => $variant->id,
                        'expected_quantity_snapshot' => $bal->quantity_on_hand,
                    ]);
                }
            }

            StockCountAuditLog::create([
                'business_id' => $businessId,
                'stock_count_id' => $count->id,
                'actor_id' => $actorId,
                'event' => 'created',
            ]);

            return $count->load('items');
        });
    }

    public function startCount(StockCount $count, int $actorId): StockCount
    {
        return DB::transaction(function () use ($count, $actorId) {
            $locked = StockCount::query()
                ->where('business_id', $count->business_id)
                ->lockForUpdate()
                ->findOrFail($count->id);

            if (! in_array($locked->document_status, ['draft', 'scheduled'], true)) {
                throw ValidationException::withMessages(['document_status' => 'Count can only be started from draft or scheduled status.']);
            }

            $now = now();
            foreach ($locked->items as $item) {
                $bal = StockBalance::query()
                    ->where('business_id', $locked->business_id)
                    ->where('warehouse_id', $locked->warehouse_id)
                    ->where('variant_id', $item->variant_id)
                    ->first();

                $item->update([
                    'expected_quantity_snapshot' => (string) ($bal?->quantity_on_hand ?? '0.000000'),
                    'snapshot_taken_at' => $now,
                ]);
            }

            $locked->update([
                'document_status' => 'in_progress',
                'started_at' => $now,
                'version' => $locked->version + 1,
            ]);

            StockCountAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_count_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'started',
            ]);

            return $locked->load('items');
        });
    }

    public function recordCounts(StockCount $count, array $lines, int $actorId): StockCount
    {
        return DB::transaction(function () use ($count, $lines, $actorId) {
            $locked = StockCount::query()
                ->where('business_id', $count->business_id)
                ->lockForUpdate()
                ->findOrFail($count->id);

            if (! in_array($locked->document_status, ['in_progress', 'recount_required'], true)) {
                throw ValidationException::withMessages(['document_status' => 'Count is not in progress.']);
            }

            foreach ($lines as $line) {
                $item = StockCountItem::query()
                    ->where('stock_count_id', $locked->id)
                    ->lockForUpdate()
                    ->findOrFail((int) $line['item_id']);

                if ($line['counted_quantity'] === null || $line['counted_quantity'] === '') {
                    continue; // Leave uncounted
                }

                $qty = (string) $line['counted_quantity'];
                if (bccomp($qty, '0', self::SCALE) < 0) {
                    throw ValidationException::withMessages(['items' => 'Counted quantity cannot be negative.']);
                }

                $attemptNumber = $item->attempts()->count() + 1;
                $attemptType = $item->recount_required ? 'recount' : 'initial';

                StockCountAttempt::create([
                    'business_id' => $locked->business_id,
                    'stock_count_item_id' => $item->id,
                    'attempt_number' => $attemptNumber,
                    'attempt_type' => $attemptType,
                    'counted_quantity' => $qty,
                    'counted_by' => $actorId,
                    'counted_at' => now(),
                    'reason' => $line['reason'] ?? null,
                    'is_accepted' => true,
                ]);

                $discrepancy = bcsub($qty, (string) $item->expected_quantity_snapshot, self::SCALE);

                $item->update([
                    'counted_quantity' => $qty,
                    'accepted_quantity' => $qty,
                    'discrepancy_quantity' => $discrepancy,
                    'recount_required' => false,
                    'counted_by' => $actorId,
                    'counted_at' => now(),
                    'notes' => $line['notes'] ?? $item->notes,
                ]);
            }

            $allCounted = ! $locked->items()->whereNull('counted_quantity')->exists();
            if ($allCounted) {
                $locked->update([
                    'document_status' => 'pending_review',
                    'version' => $locked->version + 1,
                ]);
            }

            return $locked->load('items');
        });
    }

    public function requestRecount(StockCount $count, int $itemId, string $reason, int $actorId): StockCountItem
    {
        return DB::transaction(function () use ($count, $itemId, $reason, $actorId) {
            $locked = StockCount::where('business_id', $count->business_id)->lockForUpdate()->findOrFail($count->id);
            $item = StockCountItem::where('stock_count_id', $locked->id)->lockForUpdate()->findOrFail($itemId);

            $item->update(['recount_required' => true]);
            $locked->update([
                'document_status' => 'recount_required',
                'version' => $locked->version + 1,
            ]);

            StockCountAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_count_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'recount_requested',
                'metadata' => ['item_id' => $item->id, 'reason' => $reason],
            ]);

            return $item->fresh();
        });
    }

    public function approveAndGenerateAdjustment(StockCount $count, int $actorId): array
    {
        return DB::transaction(function () use ($count, $actorId) {
            $locked = StockCount::where('business_id', $count->business_id)->lockForUpdate()->findOrFail($count->id);

            if ($locked->stock_adjustment_id) {
                throw ValidationException::withMessages(['stock_adjustment_id' => 'Adjustment already generated for this count.']);
            }

            $discrepancyItems = $locked->items()
                ->whereNotNull('discrepancy_quantity')
                ->where('discrepancy_quantity', '!=', '0.000000')
                ->get();

            $locked->update([
                'approved_by' => $actorId,
                'approved_at' => now(),
                'version' => $locked->version + 1,
            ]);

            if ($discrepancyItems->isEmpty()) {
                $locked->update([
                    'document_status' => 'completed',
                    'completed_at' => now(),
                ]);

                return ['count' => $locked->fresh(), 'adjustment' => null];
            }

            $adjItems = $discrepancyItems->map(fn ($item) => [
                'variant_id' => $item->variant_id,
                'adjustment_quantity' => $item->discrepancy_quantity,
            ])->all();

            $adjustment = $this->adjustmentService->createDraft($locked->business_id, [
                'warehouse_id' => $locked->warehouse_id,
                'shop_id' => $locked->shop_id,
                'adjustment_date' => now()->toDateString(),
                'adjustment_mode' => 'delta',
                'reason_text' => "Physical Count {$locked->count_number}",
                'items' => $adjItems,
            ], $actorId);

            $locked->update([
                'document_status' => 'adjustment_pending',
                'stock_adjustment_id' => $adjustment->id,
            ]);

            StockCountAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_count_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'adjustment_generated',
                'metadata' => ['adjustment_number' => $adjustment->adjustment_number],
            ]);

            return ['count' => $locked->fresh(), 'adjustment' => $adjustment];
        });
    }

    public function completeCount(StockCount $count, int $actorId): StockCount
    {
        return DB::transaction(function () use ($count, $actorId) {
            $locked = StockCount::where('business_id', $count->business_id)->lockForUpdate()->findOrFail($count->id);

            if ($locked->stock_adjustment_id) {
                $adj = StockAdjustment::find($locked->stock_adjustment_id);
                if (! $adj || $adj->document_status !== 'posted') {
                    throw ValidationException::withMessages(['stock_adjustment_id' => 'Linked stock adjustment must be posted before completing count.']);
                }
            }

            $locked->update([
                'document_status' => 'completed',
                'completed_at' => now(),
                'version' => $locked->version + 1,
            ]);

            StockCountAuditLog::create([
                'business_id' => $locked->business_id,
                'stock_count_id' => $locked->id,
                'actor_id' => $actorId,
                'event' => 'completed',
            ]);

            return $locked->fresh();
        });
    }
}
