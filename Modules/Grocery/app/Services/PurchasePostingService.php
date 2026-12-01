<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\StockMovement;

class PurchasePostingService
{
    public function __construct(
        protected PurchaseConversionService $conversionService,
        protected InventoryService $inventoryService,
        protected LowStockMonitoringService $lowStockService,
    ) {}

    /**
     * Advisory read-only validation for Purchase Details and Review Purchase UI.
     *
     * @param  array<string, mixed>  $options
     * @return array<string, mixed>
     */
    public function validateForPosting(PurchaseInvoice $invoice, array $options = []): array
    {
        $invoice->loadMissing(['supplier', 'receivingWarehouse', 'items.variant']);
        $errors = [];
        $warnings = [];

        if ($invoice->document_status !== 'draft') {
            $errors[] = "Purchase invoice must be in draft status (current: {$invoice->document_status}).";
        }

        if (! $invoice->supplier || $invoice->supplier->status !== 'active') {
            $errors[] = 'Supplier is missing or inactive.';
        }

        if (! $invoice->receivingWarehouse) {
            $errors[] = 'Receiving warehouse is required.';
        }

        if ($invoice->payment_arrangement !== 'credit') {
            $errors[] = "Payment arrangement '{$invoice->payment_arrangement}' is not yet supported for operational posting in G040; only full credit purchases are supported.";
        }

        if ($invoice->items->isEmpty()) {
            $errors[] = 'Purchase invoice must contain at least one item.';
        }

        $conversionSummary = $this->conversionService->getFinalizedConversionSummary($invoice);
        if ($conversionSummary['has_stale_conversions']) {
            $errors[] = 'One or more items have stale unit conversions that must be refreshed before posting.';
        }

        $totalAmount = '0.000000';
        foreach ($invoice->items as $item) {
            if (bccomp((string) $item->base_quantity, '0.000000', 6) <= 0) {
                $errors[] = "Line {$item->line_number}: Base quantity must be greater than zero.";
            }
            if ($item->unit_purchase_price === null || $item->gross_line_amount === null) {
                $errors[] = "Line {$item->line_number}: Acquisition price is required for posting.";
            } else {
                $totalAmount = bcadd($totalAmount, (string) $item->gross_line_amount, 6);
            }
        }

        if (array_key_exists('receipt_confirmed', $options) && ! $options['receipt_confirmed']) {
            $errors[] = 'Explicit physical receipt confirmation is required.';
        }

        return [
            'eligible' => count($errors) === 0,
            'errors' => $errors,
            'warnings' => $warnings,
            'summary' => [
                'invoice_number' => $invoice->invoice_number,
                'item_count' => $invoice->items->count(),
                'total_amount' => $totalAmount,
                'payment_arrangement' => $invoice->payment_arrangement,
                'receiving_warehouse_id' => $invoice->receiving_warehouse_id,
            ],
        ];
    }

    /**
     * Authoritative atomic purchase posting.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function post(PurchaseInvoice $invoice, int $actorId, array $payload = []): array
    {
        $idempotencyKey = (string) ($payload['idempotency_key'] ?? Str::uuid()->toString());

        return DB::transaction(function () use ($invoice, $actorId, $payload, $idempotencyKey) {
            $locked = PurchaseInvoice::query()
                ->where('business_id', $invoice->business_id)
                ->lockForUpdate()
                ->findOrFail($invoice->id);

            if ($locked->document_status === 'posted' && $locked->posting_idempotency_key === $idempotencyKey) {
                return [
                    'idempotent_replay' => true,
                    'purchase_invoice_id' => $locked->id,
                    'invoice_number' => $locked->invoice_number,
                    'posting_reference' => $locked->posting_reference,
                    'posted_at' => $locked->posted_at?->toIso8601String(),
                    'document_status' => $locked->document_status,
                ];
            }

            if (isset($payload['document_version']) && (int) $payload['document_version'] !== (int) $locked->document_version) {
                throw new InvalidInventoryOperationException('Purchase invoice version mismatch. Please refresh and try again.');
            }

            if (empty($payload['receipt_confirmed'])) {
                throw new InvalidInventoryOperationException('Explicit physical receipt confirmation is required.');
            }

            $validation = $this->validateForPosting($locked, ['receipt_confirmed' => true]);
            if (! $validation['eligible']) {
                throw new InvalidInventoryOperationException(implode(' ', $validation['errors']));
            }

            $locked->loadMissing('items.variant');
            $postingRef = 'PP-' . strtoupper(Str::random(8));
            $receivedAt = ! empty($payload['received_at']) ? $payload['received_at'] : now();

            $movementGroupId = 'PG-' . strtoupper(Str::random(10));
            $movementIds = [];
            foreach ($locked->items as $item) {
                $command = new StockMovementCommand(
                    businessId: (int) $locked->business_id,
                    actorId: $actorId,
                    variantId: (int) $item->variant_id,
                    warehouseId: (int) $locked->receiving_warehouse_id,
                    movementType: StockMovementType::from('purchase_receipt'),
                    quantity: (string) $item->base_quantity,
                    unitId: (int) $item->base_unit_id,
                    sourceType: 'purchase_invoice',
                    sourceId: (int) $locked->id,
                    idempotencyKey: "{$idempotencyKey}-line-{$item->id}",
                    sourceLineId: (int) $item->id,
                    movementGroupId: $movementGroupId,
                    occurredAt: $receivedAt instanceof \DateTimeInterface ? $receivedAt : new \DateTimeImmutable((string) $receivedAt),
                    notes: "Purchase Receipt {$locked->invoice_number} (Line {$item->line_number})",
                );
                $postedMovement = $this->inventoryService->postMovement($command);
                $movementIds[] = $postedMovement['movement_id'] ?? $postedMovement['id'] ?? null;
            }

            $locked->forceFill([
                'document_status' => 'posted',
                'posting_idempotency_key' => $idempotencyKey,
                'posting_reference' => $postingRef,
                'received_at' => $receivedAt,
                'posted_at' => now(),
                'posted_by' => $actorId,
                'updated_by' => $actorId,
            ])->save();

            $variantIds = $locked->items->pluck('variant_id')->unique()->values()->all();
            $businessId = $locked->business_id;
            $warehouseId = $locked->receiving_warehouse_id;

            DB::afterCommit(function () use ($businessId, $warehouseId, $variantIds) {
                foreach ($variantIds as $variantId) {
                    if (method_exists($this->lowStockService, 'evaluateVariantWarehouse')) {
                        $this->lowStockService->evaluateVariantWarehouse($businessId, $warehouseId, (int) $variantId);
                    }
                }
            });

            return [
                'idempotent_replay' => false,
                'purchase_invoice_id' => $locked->id,
                'invoice_number' => $locked->invoice_number,
                'posting_reference' => $postingRef,
                'posted_at' => $locked->posted_at?->toIso8601String(),
                'document_status' => 'posted',
                'movement_ids' => $movementIds,
                'total_amount' => $validation['summary']['total_amount'],
            ];
        });
    }
}
