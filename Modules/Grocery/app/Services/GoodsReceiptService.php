<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\GoodsReceipt;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseInvoiceReceiptMatch;
use Modules\Grocery\Models\PurchaseOrder;
use Modules\Grocery\Models\PurchaseOrderItem;

class GoodsReceiptService
{
    public const SCALE = 6;

    public function __construct(
        protected InventoryService $inventoryService
    ) {}

    public function generateReceiptNumber(int $businessId): string
    {
        $count = GoodsReceipt::query()->where('business_id', $businessId)->count() + 1;

        return 'GRN-' . str_pad((string) $count, 6, '0', STR_PAD_LEFT);
    }

    /**
     * Atomically post a Goods Received Note, updating warehouse stock and PO fulfillment.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function post(GoodsReceipt $receipt, int $actorId, array $payload = []): array
    {
        $idempotencyKey = (string) ($payload['idempotency_key'] ?? $receipt->idempotency_key ?? Str::uuid()->toString());

        return DB::transaction(function () use ($receipt, $actorId, $idempotencyKey) {
            $locked = GoodsReceipt::query()
                ->where('business_id', $receipt->business_id)
                ->lockForUpdate()
                ->findOrFail($receipt->id);

            if ($locked->status === 'posted' && $locked->idempotency_key === $idempotencyKey) {
                return [
                    'idempotent_replay' => true,
                    'goods_receipt_id' => $locked->id,
                    'receipt_number' => $locked->receipt_number,
                    'status' => $locked->status,
                ];
            }

            if ($locked->status !== 'draft') {
                throw new InvalidInventoryOperationException('Only draft goods receipts can be posted.');
            }

            $locked->load('items');
            if ($locked->items->isEmpty()) {
                throw new InvalidInventoryOperationException('Goods receipt must contain at least one item.');
            }

            $movementGroupId = 'GRNG-' . strtoupper(Str::random(10));

            foreach ($locked->items as $item) {
                $sumDisposition = bcadd(
                    bcadd((string) $item->accepted_quantity, (string) $item->rejected_quantity, self::SCALE),
                    (string) $item->pending_inspection_quantity,
                    self::SCALE
                );

                if (bccomp((string) $item->delivered_quantity, $sumDisposition, self::SCALE) !== 0) {
                    throw new InvalidInventoryOperationException('Delivered quantity must equal accepted + rejected + pending inspection quantities.');
                }

                if ($item->purchase_order_item_id) {
                    $poItem = PurchaseOrderItem::query()
                        ->where('business_id', $locked->business_id)
                        ->lockForUpdate()
                        ->findOrFail($item->purchase_order_item_id);

                    $remainingOpen = bcsub(
                        (string) $poItem->base_quantity,
                        bcadd((string) $poItem->accepted_base_quantity, (string) $poItem->cancelled_base_quantity, self::SCALE),
                        self::SCALE
                    );

                    if (bccomp((string) $item->accepted_base_quantity, $remainingOpen, self::SCALE) > 0) {
                        throw new InvalidInventoryOperationException("Accepted quantity ({$item->accepted_base_quantity}) exceeds remaining open order quantity ({$remainingOpen}).");
                    }

                    $poItem->forceFill([
                        'accepted_base_quantity' => bcadd((string) $poItem->accepted_base_quantity, (string) $item->accepted_base_quantity, self::SCALE),
                        'rejected_base_quantity' => bcadd((string) $poItem->rejected_base_quantity, (string) $item->rejected_quantity, self::SCALE),
                    ])->save();
                }

                if (bccomp((string) $item->accepted_base_quantity, '0', self::SCALE) > 0) {
                    $command = new StockMovementCommand(
                        businessId: (int) $locked->business_id,
                        actorId: $actorId,
                        variantId: (int) $item->variant_id,
                        warehouseId: (int) $locked->receiving_warehouse_id,
                        movementType: StockMovementType::from('purchase_receipt'),
                        quantity: (string) $item->accepted_base_quantity,
                        unitId: (int) $item->unit_id,
                        sourceType: 'goods_receipt',
                        sourceId: (int) $locked->id,
                        idempotencyKey: "{$idempotencyKey}-line-{$item->id}",
                        sourceLineId: (int) $item->id,
                        movementGroupId: $movementGroupId,
                        occurredAt: now(),
                        notes: "Goods Receipt {$locked->receipt_number}",
                    );
                    $this->inventoryService->postMovement($command);
                }
            }

            if ($locked->purchase_order_id) {
                $po = PurchaseOrder::query()
                    ->where('business_id', $locked->business_id)
                    ->lockForUpdate()
                    ->with('items')
                    ->findOrFail($locked->purchase_order_id);

                $allFulfilled = $po->items->every(function (PurchaseOrderItem $pi) {
                    $done = bcadd((string) $pi->accepted_base_quantity, (string) $pi->cancelled_base_quantity, self::SCALE);

                    return bccomp($done, (string) $pi->base_quantity, self::SCALE) >= 0;
                });

                $po->forceFill([
                    'receiving_status' => $allFulfilled ? 'fully_received' : 'partially_received',
                ])->save();
            }

            $locked->forceFill([
                'status' => 'posted',
                'idempotency_key' => $idempotencyKey,
                'posted_by' => $actorId,
                'posted_at' => now(),
            ])->save();

            return [
                'idempotent_replay' => false,
                'goods_receipt_id' => $locked->id,
                'receipt_number' => $locked->receipt_number,
                'status' => 'posted',
            ];
        });
    }

    /**
     * Three-way match between Purchase Order, Goods Receipt, and Purchase Invoice.
     */
    public function matchInvoiceToReceipt(PurchaseInvoice $invoice, GoodsReceipt $receipt, int $actorId): PurchaseInvoiceReceiptMatch
    {
        return DB::transaction(function () use ($invoice, $receipt, $actorId) {
            if ($receipt->status !== 'posted') {
                throw new InvalidInventoryOperationException('Only posted goods receipts can be matched.');
            }

            $exists = PurchaseInvoiceReceiptMatch::query()
                ->where('purchase_invoice_id', $invoice->id)
                ->where('goods_receipt_id', $receipt->id)
                ->exists();

            if ($exists) {
                throw new InvalidInventoryOperationException('This invoice and goods receipt are already matched.');
            }

            $receipt->load('items.purchaseOrderItem');
            $invoice->load('items');

            $matchedQty = '0.000000';
            $priceVariance = '0.000000';
            $hasDiscrepancy = false;

            foreach ($receipt->items as $rItem) {
                $matchedQty = bcadd($matchedQty, (string) $rItem->accepted_base_quantity, self::SCALE);
                $invItem = $invoice->items->firstWhere('variant_id', $rItem->variant_id);

                if ($invItem && $rItem->purchaseOrderItem) {
                    $poRate = (string) $rItem->purchaseOrderItem->estimated_unit_price;
                    $invRate = (string) ($invItem->unit_purchase_price ?? '0');
                    $diff = bcsub($invRate, $poRate, self::SCALE);
                    if (bccomp($diff, '0', self::SCALE) !== 0) {
                        $hasDiscrepancy = true;
                        $priceVariance = bcadd(
                            $priceVariance,
                            bcmul($diff, (string) $rItem->accepted_base_quantity, self::SCALE),
                            self::SCALE
                        );
                    }
                }
            }

            return PurchaseInvoiceReceiptMatch::create([
                'business_id' => $invoice->business_id,
                'purchase_invoice_id' => $invoice->id,
                'goods_receipt_id' => $receipt->id,
                'purchase_order_id' => $receipt->purchase_order_id,
                'matched_quantity' => $matchedQty,
                'price_variance_amount' => $priceVariance,
                'has_discrepancy' => $hasDiscrepancy,
                'created_by' => $actorId,
            ]);
        });
    }
}
