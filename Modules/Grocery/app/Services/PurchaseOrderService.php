<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\PurchaseOrder;

class PurchaseOrderService
{
    public const SCALE = 6;

    public function generateOrderNumber(int $businessId): string
    {
        $count = PurchaseOrder::query()->where('business_id', $businessId)->count() + 1;

        return 'PO-' . str_pad((string) $count, 6, '0', STR_PAD_LEFT);
    }

    public function approve(PurchaseOrder $order, int $actorId): PurchaseOrder
    {
        return DB::transaction(function () use ($order, $actorId) {
            $locked = PurchaseOrder::query()
                ->where('business_id', $order->business_id)
                ->lockForUpdate()
                ->findOrFail($order->id);

            if (! in_array($locked->document_status, ['draft', 'pending_approval'], true)) {
                throw new InvalidInventoryOperationException("Purchase order cannot be approved from status '{$locked->document_status}'.");
            }

            $locked->forceFill([
                'document_status' => 'approved',
                'approved_by' => $actorId,
                'approved_at' => now(),
                'version' => $locked->version + 1,
            ])->save();

            return $locked->fresh();
        });
    }

    public function closeOutstanding(PurchaseOrder $order, int $actorId, string $reason): PurchaseOrder
    {
        return DB::transaction(function () use ($order, $actorId, $reason) {
            $locked = PurchaseOrder::query()
                ->where('business_id', $order->business_id)
                ->lockForUpdate()
                ->findOrFail($order->id);

            $locked->load('items');
            foreach ($locked->items as $item) {
                $open = bcsub(
                    (string) $item->base_quantity,
                    bcadd((string) $item->accepted_base_quantity, (string) $item->cancelled_base_quantity, self::SCALE),
                    self::SCALE
                );
                if (bccomp($open, '0', self::SCALE) > 0) {
                    $item->forceFill([
                        'cancelled_base_quantity' => bcadd((string) $item->cancelled_base_quantity, $open, self::SCALE),
                    ])->save();
                }
            }

            $locked->forceFill([
                'document_status' => 'closed',
                'closed_by' => $actorId,
                'closed_at' => now(),
                'closure_reason' => $reason,
                'version' => $locked->version + 1,
            ])->save();

            return $locked->fresh();
        });
    }
}
