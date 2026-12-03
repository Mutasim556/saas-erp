<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\RestrictedStockBalance;
use Modules\Grocery\Models\StockBalance;
use Modules\Grocery\Models\WasteReason;
use Modules\Grocery\Models\WasteReport;
use Modules\Grocery\Models\WasteReportAuditLog;
use Modules\Grocery\Models\WasteReportLine;

class WastageService
{
    public function seedDefaultReasons(int $businessId, ?int $userId = null): void
    {
        if (WasteReason::where('business_id', $businessId)->exists()) {
            return;
        }

        $defaults = [
            ['code' => 'SPOILAGE', 'name' => 'Natural Spoilage', 'name_bn' => 'প্রাকৃতিক পচন', 'category' => 'spoilage'],
            ['code' => 'TRIM_PREP', 'name' => 'Trim & Prep Loss', 'name_bn' => 'কাটা ও প্রস্তুতি ক্ষতি', 'category' => 'operational'],
            ['code' => 'SPILLAGE', 'name' => 'Spillage & Breakage', 'name_bn' => 'পড়ে যাওয়া ও ভাঙা', 'category' => 'handling'],
            ['code' => 'SHRINKAGE', 'name' => 'Operational Shrinkage', 'name_bn' => 'অপারেশনাল ঘাটতি', 'category' => 'shrinkage'],
            ['code' => 'MOISTURE_LOSS', 'name' => 'Moisture & Weight Loss', 'name_bn' => 'আর্দ্রতা ও ওজন হ্রাস', 'category' => 'moisture'],
            ['code' => 'UNEXPLAINED_LOSS', 'name' => 'Unexplained Physical Loss', 'name_bn' => 'অজ্ঞাত শারীরিক ক্ষতি', 'category' => 'other'],
        ];

        foreach ($defaults as $item) {
            WasteReason::create([
                'business_id' => $businessId,
                'code' => $item['code'],
                'name' => $item['name'],
                'name_bn' => $item['name_bn'],
                'category' => $item['category'],
                'is_system' => true,
                'is_active' => true,
                'created_by' => $userId,
            ]);
        }
    }

    public function generateRef(int $businessId): string
    {
        $prefix = 'WST-' . now('Asia/Dhaka')->format('Ymd') . '-';
        $last = WasteReport::where('business_id', $businessId)
            ->where('waste_ref', 'like', $prefix . '%')
            ->withTrashed()
            ->orderByDesc('id')
            ->value('waste_ref');

        $seq = 1;
        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $seq = ((int) $m[1]) + 1;
        }

        return $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }

    public function createReport(int $businessId, int $userId, array $data): WasteReport
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $status = ($data['submit_for_approval'] ?? false) ? 'pending_approval' : 'draft';
            $wasteMode = $data['waste_mode'] ?? 'confirmed_physical_loss';

            $report = WasteReport::create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'warehouse_id' => $data['warehouse_id'],
                'waste_ref' => $this->generateRef($businessId),
                'waste_mode' => $wasteMode,
                'status' => $status,
                'report_date' => $data['report_date'] ?? now('Asia/Dhaka')->toDateString(),
                'notes' => $data['notes'] ?? null,
                'reported_by' => $userId,
                'idempotency_key' => $data['idempotency_key'] ?? null,
            ]);

            $totalQty = '0';
            $totalLoss = '0';

            foreach ($data['lines'] as $lineData) {
                $qty = number_format((float) $lineData['quantity'], 6, '.', '');
                $unitCost = isset($lineData['unit_cost'])
                    ? number_format((float) $lineData['unit_cost'], 4, '.', '')
                    : $this->resolveUnitCost(
                        $businessId,
                        (int) $data['warehouse_id'],
                        (int) $lineData['product_id'],
                        isset($lineData['variant_id']) ? (int) $lineData['variant_id'] : null,
                        isset($lineData['batch_id']) ? (int) $lineData['batch_id'] : null
                    );

                $lineLoss = bcmul($qty, $unitCost, 4);

                WasteReportLine::create([
                    'waste_report_id' => $report->id,
                    'business_id' => $businessId,
                    'product_id' => $lineData['product_id'],
                    'variant_id' => $lineData['variant_id'] ?? null,
                    'batch_id' => $lineData['batch_id'] ?? null,
                    'waste_reason_id' => $lineData['waste_reason_id'] ?? null,
                    'quantity' => $qty,
                    'recovered_quantity' => 0,
                    'disposed_quantity' => 0,
                    'unit_cost' => $unitCost,
                    'line_loss_value' => $wasteMode === 'confirmed_physical_loss' ? $lineLoss : '0.0000',
                    'line_status' => 'pending',
                    'notes' => $lineData['notes'] ?? null,
                ]);

                $totalQty = bcadd($totalQty, $qty, 6);
                if ($wasteMode === 'confirmed_physical_loss') {
                    $totalLoss = bcadd($totalLoss, $lineLoss, 4);
                }
            }

            $report->update([
                'total_quantity' => $totalQty,
                'total_loss_value' => $totalLoss,
            ]);

            $this->logAudit($report, 'created', null, $status, 'Waste report created', $userId);

            return $report->fresh(['lines.product', 'lines.variant', 'lines.batch', 'lines.reason', 'warehouse']);
        });
    }

    public function approve(WasteReport $report, int $userId, ?string $notes = null): WasteReport
    {
        return DB::transaction(function () use ($report, $userId, $notes) {
            $locked = WasteReport::where('id', $report->id)->lockForUpdate()->firstOrFail();

            if (!in_array($locked->status, ['draft', 'pending_approval'], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Only draft or pending reports can be approved.',
                ]);
            }

            $from = $locked->status;
            $locked->update([
                'status' => 'approved',
                'approved_by' => $userId,
                'approved_at' => now(),
            ]);

            $this->logAudit($locked, 'approved', $from, 'approved', $notes ?? 'Report approved', $userId);

            return $locked->fresh();
        });
    }

    public function reject(WasteReport $report, int $userId, string $reason): WasteReport
    {
        return DB::transaction(function () use ($report, $userId, $reason) {
            $locked = WasteReport::where('id', $report->id)->lockForUpdate()->firstOrFail();

            if (!in_array($locked->status, ['draft', 'pending_approval', 'approved'], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Posted or already rejected reports cannot be rejected.',
                ]);
            }

            $from = $locked->status;
            $locked->update([
                'status' => 'rejected',
                'rejected_by' => $userId,
                'rejected_at' => now(),
                'rejection_reason' => $reason,
            ]);

            $this->logAudit($locked, 'rejected', $from, 'rejected', $reason, $userId);

            return $locked->fresh();
        });
    }

    public function post(WasteReport $report, int $userId): WasteReport
    {
        return DB::transaction(function () use ($report, $userId) {
            $locked = WasteReport::where('id', $report->id)
                ->with('lines')
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === 'posted') {
                return $locked;
            }

            if ($locked->status === 'rejected') {
                throw ValidationException::withMessages([
                    'status' => 'Rejected reports cannot be posted.',
                ]);
            }

            $from = $locked->status;
            $totalDisposed = '0';
            $totalLoss = '0';

            foreach ($locked->lines as $line) {
                $balance = $this->lockSaleableBalance(
                    $locked->business_id,
                    $locked->warehouse_id,
                    $line->product_id,
                    $line->variant_id,
                    $line->batch_id
                );

                if (!$balance || bccomp((string) $balance->quantity_on_hand, (string) $line->quantity, 6) < 0) {
                    $available = $balance ? (string) $balance->quantity_on_hand : '0';
                    throw ValidationException::withMessages([
                        'quantity' => "Insufficient saleable stock for product #{$line->product_id}. Available: {$available}, Requested: {$line->quantity}.",
                    ]);
                }

                // Deduct from saleable stock
                $balance->quantity_on_hand = bcsub((string) $balance->quantity_on_hand, (string) $line->quantity, 6);
                $balance->save();

                if ($locked->waste_mode === 'existing_physical_waste') {
                    // Move into restricted wastage balance
                    $restricted = RestrictedStockBalance::firstOrNew([
                        'business_id' => $locked->business_id,
                        'warehouse_id' => $locked->warehouse_id,
                        'product_id' => $line->product_id,
                        'variant_id' => $line->variant_id,
                        'batch_id' => $line->batch_id,
                        'condition_type' => 'wastage',
                    ]);
                    $restricted->quantity = bcadd((string) ($restricted->quantity ?? '0'), (string) $line->quantity, 6);
                    $restricted->save();

                    $line->update([
                        'line_status' => 'restricted',
                        'line_loss_value' => '0.0000',
                    ]);
                } else {
                    // Confirmed physical loss: immediate disposal & loss recognition
                    $lineLoss = bcmul((string) $line->quantity, (string) $line->unit_cost, 4);
                    $line->update([
                        'disposed_quantity' => $line->quantity,
                        'line_loss_value' => $lineLoss,
                        'line_status' => 'posted',
                    ]);

                    $totalDisposed = bcadd($totalDisposed, (string) $line->quantity, 6);
                    $totalLoss = bcadd($totalLoss, $lineLoss, 4);
                }
            }

            $locked->update([
                'status' => 'posted',
                'posted_by' => $userId,
                'posted_at' => now(),
                'approved_by' => $locked->approved_by ?? $userId,
                'approved_at' => $locked->approved_at ?? now(),
                'total_disposed_quantity' => $totalDisposed,
                'total_loss_value' => $totalLoss,
            ]);

            $this->logAudit($locked, 'posted', $from, 'posted', 'Waste report posted to inventory', $userId);

            return $locked->fresh(['lines']);
        });
    }

    public function resolveLine(
        WasteReport $report,
        int $lineId,
        int $userId,
        float $recoverQty,
        float $disposeQty,
        ?string $notes = null
    ): WasteReport {
        return DB::transaction(function () use ($report, $lineId, $userId, $recoverQty, $disposeQty, $notes) {
            $locked = WasteReport::where('id', $report->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'posted' || $locked->waste_mode !== 'existing_physical_waste') {
                throw ValidationException::withMessages([
                    'status' => 'Only posted existing-physical-waste reports can be recovered or disposed.',
                ]);
            }

            $line = WasteReportLine::where('id', $lineId)
                ->where('waste_report_id', $locked->id)
                ->lockForUpdate()
                ->firstOrFail();

            $recoverStr = number_format($recoverQty, 6, '.', '');
            $disposeStr = number_format($disposeQty, 6, '.', '');
            $actionTotal = bcadd($recoverStr, $disposeStr, 6);

            if (bccomp($actionTotal, '0', 6) <= 0) {
                throw ValidationException::withMessages([
                    'quantity' => 'Recovery or disposal quantity must be greater than zero.',
                ]);
            }

            $alreadyResolved = bcadd((string) $line->recovered_quantity, (string) $line->disposed_quantity, 6);
            $remaining = bcsub((string) $line->quantity, $alreadyResolved, 6);

            if (bccomp($actionTotal, $remaining, 6) > 0) {
                throw ValidationException::withMessages([
                    'quantity' => "Resolution quantity ({$actionTotal}) exceeds remaining restricted quantity ({$remaining}).",
                ]);
            }

            $restricted = RestrictedStockBalance::where([
                'business_id' => $locked->business_id,
                'warehouse_id' => $locked->warehouse_id,
                'variant_id' => $line->variant_id,
                'batch_id' => $line->batch_id,
                'condition_type' => 'wastage',
            ])->lockForUpdate()->first();

            if (!$restricted || bccomp((string) $restricted->quantity, $actionTotal, 6) < 0) {
                throw ValidationException::withMessages([
                    'quantity' => 'Insufficient restricted wastage balance.',
                ]);
            }

            // Reduce restricted wastage balance
            $restricted->quantity = bcsub((string) $restricted->quantity, $actionTotal, 6);
            $restricted->save();

            // Return recovered quantity to saleable stock
            if (bccomp($recoverStr, '0', 6) > 0) {
                $balance = $this->lockSaleableBalance(
                    $locked->business_id,
                    $locked->warehouse_id,
                    $line->product_id,
                    $line->variant_id,
                    $line->batch_id
                );

                if ($balance) {
                    $balance->quantity_on_hand = bcadd((string) $balance->quantity_on_hand, $recoverStr, 6);
                    $balance->save();
                } else {
                    StockBalance::create([
                        'business_id' => $locked->business_id,
                        'warehouse_id' => $locked->warehouse_id,
                        'product_id' => $line->product_id,
                        'variant_id' => $line->variant_id,
                        'batch_id' => $line->batch_id,
                        'quantity_on_hand' => $recoverStr,
                        'average_cost' => $line->unit_cost,
                    ]);
                }
            }

            $newRecovered = bcadd((string) $line->recovered_quantity, $recoverStr, 6);
            $newDisposed = bcadd((string) $line->disposed_quantity, $disposeStr, 6);
            $newLoss = bcmul($newDisposed, (string) $line->unit_cost, 4);
            $newRemaining = bcsub((string) $line->quantity, bcadd($newRecovered, $newDisposed, 6), 6);

            $line->update([
                'recovered_quantity' => $newRecovered,
                'disposed_quantity' => $newDisposed,
                'line_loss_value' => $newLoss,
                'line_status' => bccomp($newRemaining, '0', 6) <= 0 ? 'resolved' : 'partially_resolved',
            ]);

            // Recalculate report totals
            $lines = WasteReportLine::where('waste_report_id', $locked->id)->get();
            $totalRec = '0';
            $totalDisp = '0';
            $totalLoss = '0';
            foreach ($lines as $l) {
                $totalRec = bcadd($totalRec, (string) $l->recovered_quantity, 6);
                $totalDisp = bcadd($totalDisp, (string) $l->disposed_quantity, 6);
                $totalLoss = bcadd($totalLoss, (string) $l->line_loss_value, 4);
            }

            $locked->update([
                'total_recovered_quantity' => $totalRec,
                'total_disposed_quantity' => $totalDisp,
                'total_loss_value' => $totalLoss,
            ]);

            $this->logAudit(
                $locked,
                'line_resolved',
                'posted',
                'posted',
                $notes ?? "Recovered {$recoverStr}, Disposed {$disposeStr} on line #{$line->id}",
                $userId,
                ['line_id' => $line->id, 'recovered' => $recoverStr, 'disposed' => $disposeStr]
            );

            return $locked->fresh(['lines']);
        });
    }

    protected function resolveUnitCost(int $businessId, int $warehouseId, int $productId, ?int $variantId, ?int $batchId): string
    {
        if ($batchId) {
            $batch = Batch::where('business_id', $businessId)->where('id', $batchId)->first();
            if ($batch && (float) ($batch->unit_cost ?? 0) > 0) {
                return number_format((float) $batch->unit_cost, 4, '.', '');
            }
        }

        if ($variantId) {
            $variant = \Modules\Grocery\Models\ProductVariant::where('business_id', $businessId)->where('id', $variantId)->first();
            if ($variant && (float) ($variant->cost_price ?? 0) > 0) {
                return number_format((float) $variant->cost_price, 4, '.', '');
            }
        }

        return '0.0000';
    }

    protected function lockSaleableBalance(int $businessId, int $warehouseId, int $productId, ?int $variantId, ?int $batchId): ?StockBalance
    {
        return StockBalance::where('business_id', $businessId)
            ->where('warehouse_id', $warehouseId)
            ->when($variantId, fn ($q) => $q->where('variant_id', $variantId))
            ->lockForUpdate()
            ->first();
    }

    protected function logAudit(
        WasteReport $report,
        string $action,
        ?string $fromStatus,
        ?string $toStatus,
        ?string $notes,
        ?int $userId,
        array $metadata = []
    ): void {
        WasteReportAuditLog::create([
            'waste_report_id' => $report->id,
            'business_id' => $report->business_id,
            'action' => $action,
            'from_status' => $fromStatus,
            'to_status' => $toStatus,
            'notes' => $notes,
            'metadata' => $metadata ?: null,
            'performed_by' => $userId,
            'performed_at' => now(),
        ]);
    }
}
