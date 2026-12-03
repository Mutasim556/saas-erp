<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\RepackingAuditLog;
use Modules\Grocery\Models\RepackingCostLine;
use Modules\Grocery\Models\RepackingOrder;
use Modules\Grocery\Models\RepackingOutputLine;
use Modules\Grocery\Models\RepackingPackagingLine;
use Modules\Grocery\Models\RepackingSourceLine;
use Modules\Grocery\Models\StockBalance;

class RepackingService
{
    public function generateRef(int $businessId): string
    {
        $prefix = 'RPK-' . now('Asia/Dhaka')->format('Ymd') . '-';
        $last = RepackingOrder::where('business_id', $businessId)
            ->where('repack_ref', 'like', $prefix . '%')
            ->withTrashed()
            ->orderByDesc('id')
            ->value('repack_ref');

        $seq = 1;
        if ($last && preg_match('/(\d+)$/', $last, $m)) {
            $seq = ((int) $m[1]) + 1;
        }

        return $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }

    public function createOrder(int $businessId, int $userId, array $data): RepackingOrder
    {
        return DB::transaction(function () use ($businessId, $userId, $data) {
            $status = ($data['submit_for_approval'] ?? false) ? 'pending_approval' : 'draft';

            $order = RepackingOrder::create([
                'business_id' => $businessId,
                'shop_id' => $data['shop_id'] ?? null,
                'warehouse_id' => $data['warehouse_id'],
                'template_id' => $data['template_id'] ?? null,
                'template_version' => $data['template_version'] ?? null,
                'repack_ref' => $this->generateRef($businessId),
                'status' => $status,
                'quality_status' => $data['quality_status'] ?? 'approved',
                'repack_date' => $data['repack_date'] ?? now('Asia/Dhaka')->toDateString(),
                'notes' => $data['notes'] ?? null,
                'created_by' => $userId,
                'idempotency_key' => $data['idempotency_key'] ?? null,
            ]);

            $totalSourceContent = '0';
            $totalRemainder = '0';
            $totalWasteContent = '0';
            $totalSourceCost = '0';
            $totalWasteLoss = '0';

            foreach ($data['source_lines'] as $line) {
                $qty = number_format((float) $line['quantity'], 6, '.', '');
                $rem = number_format((float) ($line['reusable_remainder'] ?? 0), 6, '.', '');
                $normWaste = number_format((float) ($line['normal_waste'] ?? 0), 6, '.', '');
                $abnWaste = number_format((float) ($line['abnormal_waste'] ?? 0), 6, '.', '');
                $unitCost = number_format((float) ($line['unit_cost'] ?? 0), 4, '.', '');

                $netConsumed = bcsub($qty, $rem, 6);
                $carryingValue = bcmul($netConsumed, $unitCost, 4);
                $abnWasteLoss = bcmul($abnWaste, $unitCost, 4);

                RepackingSourceLine::create([
                    'repacking_order_id' => $order->id,
                    'business_id' => $businessId,
                    'product_id' => $line['product_id'],
                    'variant_id' => $line['variant_id'] ?? null,
                    'batch_id' => $line['batch_id'] ?? null,
                    'quantity' => $qty,
                    'reusable_remainder' => $rem,
                    'normal_waste' => $normWaste,
                    'abnormal_waste' => $abnWaste,
                    'unit_cost' => $unitCost,
                    'carrying_value' => $carryingValue,
                    'notes' => $line['notes'] ?? null,
                ]);

                $totalSourceContent = bcadd($totalSourceContent, $qty, 6);
                $totalRemainder = bcadd($totalRemainder, $rem, 6);
                $totalWasteContent = bcadd($totalWasteContent, bcadd($normWaste, $abnWaste, 6), 6);
                $totalSourceCost = bcadd($totalSourceCost, $carryingValue, 4);
                $totalWasteLoss = bcadd($totalWasteLoss, $abnWasteLoss, 4);
            }

            $totalPackagingCost = '0';
            foreach ($data['packaging_lines'] ?? [] as $pLine) {
                $reqQty = number_format((float) ($pLine['required_quantity'] ?? 0), 6, '.', '');
                $consQty = number_format((float) ($pLine['consumed_quantity'] ?? $reqQty), 6, '.', '');
                $wasteQty = number_format((float) ($pLine['wasted_quantity'] ?? 0), 6, '.', '');
                $unitCost = number_format((float) ($pLine['unit_cost'] ?? 0), 4, '.', '');
                $totalPkgQty = bcadd($consQty, $wasteQty, 6);
                $carrying = bcmul($totalPkgQty, $unitCost, 4);

                RepackingPackagingLine::create([
                    'repacking_order_id' => $order->id,
                    'business_id' => $businessId,
                    'product_id' => $pLine['product_id'],
                    'variant_id' => $pLine['variant_id'] ?? null,
                    'required_quantity' => $reqQty,
                    'consumed_quantity' => $consQty,
                    'wasted_quantity' => $wasteQty,
                    'unit_cost' => $unitCost,
                    'carrying_value' => $carrying,
                    'notes' => $pLine['notes'] ?? null,
                ]);

                $totalPackagingCost = bcadd($totalPackagingCost, $carrying, 4);
            }

            $totalProcessingCost = '0';
            foreach ($data['cost_lines'] ?? [] as $cLine) {
                $amt = number_format((float) ($cLine['amount'] ?? 0), 4, '.', '');
                $cap = (bool) ($cLine['is_capitalized'] ?? true);

                RepackingCostLine::create([
                    'repacking_order_id' => $order->id,
                    'business_id' => $businessId,
                    'category' => $cLine['category'] ?? 'direct_labor',
                    'description' => $cLine['description'] ?? 'Processing Cost',
                    'amount' => $amt,
                    'is_capitalized' => $cap,
                    'reference' => $cLine['reference'] ?? null,
                ]);

                if ($cap) {
                    $totalProcessingCost = bcadd($totalProcessingCost, $amt, 4);
                }
            }

            // Net finished carrying value = source consumed - abnormal waste loss + packaging + capitalized processing
            $totalFinishedValue = bcsub(
                bcadd(bcadd($totalSourceCost, $totalPackagingCost, 4), $totalProcessingCost, 4),
                $totalWasteLoss,
                4
            );

            $totalFinishedContent = '0';
            $outputRows = [];
            foreach ($data['output_lines'] as $oLine) {
                $pkgSize = number_format((float) ($oLine['package_size'] ?? 1), 6, '.', '');
                $expPackets = number_format((float) ($oLine['expected_packets'] ?? 0), 6, '.', '');
                $actPackets = number_format((float) ($oLine['actual_packets'] ?? $expPackets), 6, '.', '');
                $content = bcmul($actPackets, $pkgSize, 6);
                $totalFinishedContent = bcadd($totalFinishedContent, $content, 6);
                $outputRows[] = [
                    'data' => $oLine,
                    'pkgSize' => $pkgSize,
                    'expPackets' => $expPackets,
                    'actPackets' => $actPackets,
                    'content' => $content,
                ];
            }

            $allocatedSum = '0';
            $count = count($outputRows);
            foreach ($outputRows as $idx => $row) {
                $oLine = $row['data'];
                if (bccomp($totalFinishedContent, '0', 6) > 0) {
                    if ($idx === $count - 1) {
                        $alloc = bcsub($totalFinishedValue, $allocatedSum, 4);
                    } else {
                        $ratio = bcdiv($row['content'], $totalFinishedContent, 8);
                        $alloc = number_format((float) bcmul($totalFinishedValue, $ratio, 6), 2, '.', '');
                        $allocatedSum = bcadd($allocatedSum, $alloc, 4);
                    }
                } else {
                    $alloc = '0.0000';
                }

                $unitCost = bccomp($row['actPackets'], '0', 6) > 0
                    ? bcdiv($alloc, $row['actPackets'], 4)
                    : '0.0000';

                RepackingOutputLine::create([
                    'repacking_order_id' => $order->id,
                    'business_id' => $businessId,
                    'product_id' => $oLine['product_id'],
                    'variant_id' => $oLine['variant_id'] ?? null,
                    'package_size' => $row['pkgSize'],
                    'expected_packets' => $row['expPackets'],
                    'actual_packets' => $row['actPackets'],
                    'total_content' => $row['content'],
                    'expiry_date' => $oLine['expiry_date'] ?? null,
                    'allocated_carrying_value' => $alloc,
                    'unit_cost' => $unitCost,
                    'notes' => $oLine['notes'] ?? null,
                ]);
            }

            $order->update([
                'total_source_content' => $totalSourceContent,
                'total_finished_content' => $totalFinishedContent,
                'total_reusable_remainder' => $totalRemainder,
                'total_waste_content' => $totalWasteContent,
                'total_source_cost' => $totalSourceCost,
                'total_packaging_cost' => $totalPackagingCost,
                'total_processing_cost' => $totalProcessingCost,
                'total_waste_loss' => $totalWasteLoss,
                'total_finished_value' => $totalFinishedValue,
            ]);

            $this->logAudit($order, 'created', null, $status, 'Repacking order created', $userId);

            return $order->fresh(['sourceLines', 'outputLines', 'packagingLines', 'costLines', 'warehouse']);
        });
    }

    public function approve(RepackingOrder $order, int $userId, ?string $notes = null): RepackingOrder
    {
        return DB::transaction(function () use ($order, $userId, $notes) {
            $locked = RepackingOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (!in_array($locked->status, ['draft', 'pending_approval'], true)) {
                throw ValidationException::withMessages(['status' => 'Only draft or pending orders can be approved.']);
            }

            $from = $locked->status;
            $locked->update([
                'status' => 'approved',
                'approved_by' => $userId,
                'approved_at' => now(),
            ]);

            $this->logAudit($locked, 'approved', $from, 'approved', $notes ?? 'Repacking order approved', $userId);

            return $locked->fresh();
        });
    }

    public function reject(RepackingOrder $order, int $userId, string $reason): RepackingOrder
    {
        return DB::transaction(function () use ($order, $userId, $reason) {
            $locked = RepackingOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, ['posted', 'rejected', 'cancelled'], true)) {
                throw ValidationException::withMessages(['status' => 'Order cannot be rejected in its current state.']);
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

    public function cancel(RepackingOrder $order, int $userId, ?string $reason = null): RepackingOrder
    {
        return DB::transaction(function () use ($order, $userId, $reason) {
            $locked = RepackingOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === 'posted') {
                throw ValidationException::withMessages(['status' => 'Posted repacking orders cannot be cancelled.']);
            }

            $from = $locked->status;
            $locked->update(['status' => 'cancelled']);

            $this->logAudit($locked, 'cancelled', $from, 'cancelled', $reason ?? 'Order cancelled', $userId);

            return $locked->fresh();
        });
    }

    public function post(RepackingOrder $order, int $userId): RepackingOrder
    {
        return DB::transaction(function () use ($order, $userId) {
            $locked = RepackingOrder::where('id', $order->id)
                ->with(['sourceLines', 'outputLines', 'packagingLines'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === 'posted') {
                return $locked;
            }

            if (in_array($locked->status, ['rejected', 'cancelled'], true)) {
                throw ValidationException::withMessages(['status' => 'Rejected or cancelled orders cannot be posted.']);
            }

            // Validate material balance conservation:
            // Source Input = Finished Content + Reusable Remainder + Waste Content
            $accounted = bcadd(
                bcadd((string) $locked->total_finished_content, (string) $locked->total_reusable_remainder, 6),
                (string) $locked->total_waste_content,
                6
            );
            $diff = abs((float) bcsub((string) $locked->total_source_content, $accounted, 6));
            if ($diff > 0.0001) {
                throw ValidationException::withMessages([
                    'material_balance' => "Material balance mismatch: Source ({$locked->total_source_content}) != Accounted ({$accounted}).",
                ]);
            }

            // Deduct net consumed source inventory
            foreach ($locked->sourceLines as $sLine) {
                $netConsumed = bcsub((string) $sLine->quantity, (string) $sLine->reusable_remainder, 6);
                if (bccomp($netConsumed, '0', 6) <= 0) {
                    continue;
                }

                $balance = StockBalance::where('business_id', $locked->business_id)
                    ->where('warehouse_id', $locked->warehouse_id)
                    ->when($sLine->variant_id, fn ($q) => $q->where('variant_id', $sLine->variant_id))
                    ->lockForUpdate()
                    ->first();

                if (!$balance || bccomp((string) $balance->quantity_on_hand, $netConsumed, 6) < 0) {
                    $avail = $balance ? (string) $balance->quantity_on_hand : '0';
                    throw ValidationException::withMessages([
                        'source_stock' => "Insufficient source stock for product #{$sLine->product_id}. Available: {$avail}, Required: {$netConsumed}.",
                    ]);
                }

                $balance->quantity_on_hand = bcsub((string) $balance->quantity_on_hand, $netConsumed, 6);
                $balance->save();
            }

            // Deduct consumed + wasted packaging materials
            foreach ($locked->packagingLines as $pLine) {
                $pkgTotal = bcadd((string) $pLine->consumed_quantity, (string) $pLine->wasted_quantity, 6);
                if (bccomp($pkgTotal, '0', 6) <= 0) {
                    continue;
                }

                $balance = StockBalance::where('business_id', $locked->business_id)
                    ->where('warehouse_id', $locked->warehouse_id)
                    ->when($pLine->variant_id, fn ($q) => $q->where('variant_id', $pLine->variant_id))
                    ->lockForUpdate()
                    ->first();

                if (!$balance || bccomp((string) $balance->quantity_on_hand, $pkgTotal, 6) < 0) {
                    $avail = $balance ? (string) $balance->quantity_on_hand : '0';
                    throw ValidationException::withMessages([
                        'packaging_stock' => "Insufficient packaging stock for product #{$pLine->product_id}. Available: {$avail}, Required: {$pkgTotal}.",
                    ]);
                }

                $balance->quantity_on_hand = bcsub((string) $balance->quantity_on_hand, $pkgTotal, 6);
                $balance->save();
            }

            // Add produced finished inventory
            foreach ($locked->outputLines as $oLine) {
                if (bccomp((string) $oLine->actual_packets, '0', 6) <= 0) {
                    continue;
                }

                $balance = StockBalance::where('business_id', $locked->business_id)
                    ->where('warehouse_id', $locked->warehouse_id)
                    ->when($oLine->variant_id, fn ($q) => $q->where('variant_id', $oLine->variant_id))
                    ->lockForUpdate()
                    ->first();

                if ($balance) {
                    $balance->quantity_on_hand = bcadd((string) $balance->quantity_on_hand, (string) $oLine->actual_packets, 6);
                    $balance->save();
                } else {
                    $product = Product::find($oLine->product_id);
                    StockBalance::create([
                        'business_id' => $locked->business_id,
                        'warehouse_id' => $locked->warehouse_id,
                        'variant_id' => $oLine->variant_id,
                        'base_unit_id' => $product?->base_unit_id ?? 1,
                        'quantity_on_hand' => $oLine->actual_packets,
                    ]);
                }
            }

            $from = $locked->status;
            $locked->update([
                'status' => 'posted',
                'posted_by' => $userId,
                'posted_at' => now(),
                'approved_by' => $locked->approved_by ?? $userId,
                'approved_at' => $locked->approved_at ?? now(),
            ]);

            $this->logAudit($locked, 'posted', $from, 'posted', 'Repacking order posted to inventory', $userId);

            return $locked->fresh(['sourceLines', 'outputLines', 'packagingLines']);
        });
    }

    protected function logAudit(
        RepackingOrder $order,
        string $action,
        ?string $fromStatus,
        ?string $toStatus,
        ?string $notes,
        ?int $userId,
        array $metadata = []
    ): void {
        RepackingAuditLog::create([
            'repacking_order_id' => $order->id,
            'business_id' => $order->business_id,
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
