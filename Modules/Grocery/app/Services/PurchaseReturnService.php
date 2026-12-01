<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Grocery\DataTransferObjects\StockMovementCommand;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\FinancialAccountTransaction;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseInvoiceItem;
use Modules\Grocery\Models\PurchaseReturn;
use Modules\Grocery\Models\PurchaseReturnItem;
use Modules\Grocery\Models\PurchaseReturnSettlement;
use Modules\Grocery\Models\SupplierPaymentAllocation;

class PurchaseReturnService
{
    public const SCALE = 6;

    public function __construct(
        protected InventoryService $inventoryService,
        protected SupplierPaymentService $paymentService,
    ) {}

    public function generateReturnNumber(int $businessId): string
    {
        $count = PurchaseReturn::query()->where('business_id', $businessId)->count() + 1;

        return 'PR-' . str_pad((string) $count, 6, '0', STR_PAD_LEFT);
    }

    public function getReturnableBaseQuantity(PurchaseInvoiceItem $invoiceItem): string
    {
        $alreadyReturned = PurchaseReturnItem::query()
            ->join('grocery_purchase_returns as pr', 'pr.id', '=', 'grocery_purchase_return_items.purchase_return_id')
            ->where('grocery_purchase_return_items.purchase_invoice_item_id', $invoiceItem->id)
            ->where('pr.dispatch_status', 'dispatched')
            ->sum('grocery_purchase_return_items.base_quantity');

        $remaining = bcsub(
            (string) $invoiceItem->base_quantity,
            number_format((float) $alreadyReturned, self::SCALE, '.', ''),
            self::SCALE
        );

        return bccomp($remaining, '0', self::SCALE) > 0 ? $remaining : '0.000000';
    }

    /**
     * Atomically dispatch physical return goods and deduct warehouse stock.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function dispatch(PurchaseReturn $return, int $actorId, array $payload = []): array
    {
        $idempotencyKey = (string) ($payload['idempotency_key'] ?? $return->idempotency_key ?? Str::uuid()->toString());

        return DB::transaction(function () use ($return, $actorId, $idempotencyKey) {
            $locked = PurchaseReturn::query()
                ->where('business_id', $return->business_id)
                ->lockForUpdate()
                ->findOrFail($return->id);

            if ($locked->dispatch_status === 'dispatched' && $locked->idempotency_key === $idempotencyKey) {
                return [
                    'idempotent_replay' => true,
                    'purchase_return_id' => $locked->id,
                    'return_number' => $locked->return_number,
                    'dispatch_status' => $locked->dispatch_status,
                ];
            }

            if ($locked->dispatch_status !== 'not_dispatched') {
                throw new InvalidInventoryOperationException('Purchase return has already been dispatched.');
            }

            $invoice = PurchaseInvoice::query()
                ->where('business_id', $locked->business_id)
                ->findOrFail($locked->purchase_invoice_id);

            if ($invoice->document_status !== 'posted') {
                throw new InvalidInventoryOperationException('Only posted purchase invoices can be returned.');
            }

            $locked->load('items.purchaseInvoiceItem');
            if ($locked->items->isEmpty()) {
                throw new InvalidInventoryOperationException('Purchase return must contain at least one item.');
            }

            $movementGroupId = 'PRG-' . strtoupper(Str::random(10));
            $expectedCreditTotal = '0.000000';

            foreach ($locked->items as $item) {
                $invItem = $item->purchaseInvoiceItem;
                if (! $invItem) {
                    throw new InvalidInventoryOperationException('Original purchase invoice item not found.');
                }

                $returnable = $this->getReturnableBaseQuantity($invItem);
                if (bccomp((string) $item->base_quantity, $returnable, self::SCALE) > 0) {
                    throw new InvalidInventoryOperationException("Return quantity exceeds returnable quantity ({$returnable}).");
                }

                $command = new StockMovementCommand(
                    businessId: (int) $locked->business_id,
                    actorId: $actorId,
                    variantId: (int) $item->variant_id,
                    warehouseId: (int) $locked->return_warehouse_id,
                    movementType: StockMovementType::from('purchase_return'),
                    quantity: (string) $item->base_quantity,
                    unitId: (int) $item->unit_id,
                    sourceType: 'purchase_return',
                    sourceId: (int) $locked->id,
                    idempotencyKey: "{$idempotencyKey}-line-{$item->id}",
                    sourceLineId: (int) $item->id,
                    movementGroupId: $movementGroupId,
                    occurredAt: now(),
                    notes: "Purchase Return {$locked->return_number}",
                );
                $this->inventoryService->postMovement($command);

                $expectedCreditTotal = bcadd($expectedCreditTotal, (string) $item->expected_credit_amount, self::SCALE);
            }

            $locked->forceFill([
                'document_status' => 'approved',
                'dispatch_status' => 'dispatched',
                'expected_credit_amount' => $expectedCreditTotal,
                'idempotency_key' => $idempotencyKey,
                'dispatched_by' => $actorId,
                'dispatched_at' => now(),
                'version' => $locked->version + 1,
            ])->save();

            return [
                'idempotent_replay' => false,
                'purchase_return_id' => $locked->id,
                'return_number' => $locked->return_number,
                'dispatch_status' => 'dispatched',
                'expected_credit_amount' => $expectedCreditTotal,
            ];
        });
    }

    public function recordCreditNote(PurchaseReturn $return, string $creditAmount, string $creditNoteNumber, int $actorId): PurchaseReturn
    {
        return DB::transaction(function () use ($return, $creditAmount, $creditNoteNumber, $actorId) {
            $locked = PurchaseReturn::query()
                ->where('business_id', $return->business_id)
                ->lockForUpdate()
                ->findOrFail($return->id);

            if ($locked->dispatch_status !== 'dispatched') {
                throw new InvalidInventoryOperationException('Return must be dispatched before recording supplier credit.');
            }

            PurchaseReturnSettlement::create([
                'business_id' => $locked->business_id,
                'purchase_return_id' => $locked->id,
                'supplier_id' => $locked->supplier_id,
                'settlement_type' => 'credit_note',
                'amount' => $creditAmount,
                'credit_note_number' => $creditNoteNumber,
                'effective_date' => now()->toDateString(),
                'created_by' => $actorId,
            ]);

            $locked->forceFill([
                'supplier_acceptance_status' => 'accepted',
                'confirmed_credit_amount' => $creditAmount,
            ])->save();

            return $locked->fresh();
        });
    }

    public function applyCreditToInvoice(PurchaseReturn $return, int $targetInvoiceId, string $amount, int $actorId): SupplierPaymentAllocation
    {
        return DB::transaction(function () use ($return, $targetInvoiceId, $amount, $actorId) {
            $locked = PurchaseReturn::query()
                ->where('business_id', $return->business_id)
                ->lockForUpdate()
                ->findOrFail($return->id);

            $availableCredit = bcsub(
                (string) $locked->confirmed_credit_amount,
                bcadd((string) $locked->settled_amount, (string) $locked->refunded_amount, self::SCALE),
                self::SCALE
            );

            if (bccomp($amount, $availableCredit, 2) > 0) {
                throw new InvalidInventoryOperationException('Requested amount exceeds available return credit.');
            }

            $invoice = PurchaseInvoice::query()
                ->where('business_id', $locked->business_id)
                ->where('supplier_id', $locked->supplier_id)
                ->lockForUpdate()
                ->findOrFail($targetInvoiceId);

            $remainingDue = $this->paymentService->getInvoiceRemainingDue($invoice);
            if (bccomp($amount, $remainingDue, 2) > 0) {
                throw new InvalidInventoryOperationException('Requested amount exceeds invoice remaining due.');
            }

            $alloc = SupplierPaymentAllocation::create([
                'business_id' => $locked->business_id,
                'supplier_id' => $locked->supplier_id,
                'supplier_payment_id' => null,
                'source_type' => 'purchase_return_credit',
                'source_id' => $locked->id,
                'target_type' => 'purchase_invoice',
                'target_id' => $invoice->id,
                'allocated_amount' => $amount,
                'effective_date' => now()->toDateString(),
                'status' => 'active',
                'created_by' => $actorId,
            ]);

            $newSettled = bcadd((string) $locked->settled_amount, $amount, self::SCALE);
            $totalConsumed = bcadd($newSettled, (string) $locked->refunded_amount, self::SCALE);
            $status = bccomp($totalConsumed, (string) $locked->confirmed_credit_amount, 2) >= 0 ? 'settled' : 'partially_settled';

            $locked->forceFill([
                'settled_amount' => $newSettled,
                'settlement_status' => $status,
            ])->save();

            return $alloc;
        });
    }

    public function recordRefund(PurchaseReturn $return, int $financialAccountId, string $amount, int $actorId): PurchaseReturnSettlement
    {
        return DB::transaction(function () use ($return, $financialAccountId, $amount, $actorId) {
            $locked = PurchaseReturn::query()
                ->where('business_id', $return->business_id)
                ->lockForUpdate()
                ->findOrFail($return->id);

            $availableCredit = bcsub(
                (string) $locked->confirmed_credit_amount,
                bcadd((string) $locked->settled_amount, (string) $locked->refunded_amount, self::SCALE),
                self::SCALE
            );

            if (bccomp($amount, $availableCredit, 2) > 0) {
                throw new InvalidInventoryOperationException('Refund amount exceeds available return credit.');
            }

            $account = FinancialAccount::query()
                ->where('business_id', $locked->business_id)
                ->lockForUpdate()
                ->findOrFail($financialAccountId);

            $newBalance = bcadd((string) $account->current_balance, $amount, self::SCALE);
            $account->forceFill(['current_balance' => $newBalance])->save();

            FinancialAccountTransaction::create([
                'business_id' => $locked->business_id,
                'financial_account_id' => $account->id,
                'transaction_type' => 'supplier_refund',
                'signed_amount' => $amount,
                'balance_after' => $newBalance,
                'source_type' => 'purchase_return',
                'source_id' => $locked->id,
                'effective_date' => now()->toDateString(),
                'notes' => "Supplier Refund for {$locked->return_number}",
                'created_by' => $actorId,
            ]);

            $settlement = PurchaseReturnSettlement::create([
                'business_id' => $locked->business_id,
                'purchase_return_id' => $locked->id,
                'supplier_id' => $locked->supplier_id,
                'settlement_type' => 'monetary_refund',
                'amount' => $amount,
                'financial_account_id' => $account->id,
                'effective_date' => now()->toDateString(),
                'created_by' => $actorId,
            ]);

            $newRefunded = bcadd((string) $locked->refunded_amount, $amount, self::SCALE);
            $totalConsumed = bcadd((string) $locked->settled_amount, $newRefunded, self::SCALE);
            $status = bccomp($totalConsumed, (string) $locked->confirmed_credit_amount, 2) >= 0 ? 'settled' : 'partially_settled';

            $locked->forceFill([
                'refunded_amount' => $newRefunded,
                'settlement_status' => $status,
            ])->save();

            return $settlement;
        });
    }

    public function receiveReplacement(PurchaseReturnItem $returnItem, string $receivedQty, int $actorId): PurchaseReturnItem
    {
        return DB::transaction(function () use ($returnItem, $receivedQty, $actorId) {
            $item = PurchaseReturnItem::query()->lockForUpdate()->findOrFail($returnItem->id);
            $return = PurchaseReturn::query()->lockForUpdate()->findOrFail($item->purchase_return_id);

            $outstanding = bcsub((string) $item->promised_replacement_qty, (string) $item->received_replacement_qty, self::SCALE);
            if (bccomp($receivedQty, $outstanding, self::SCALE) > 0) {
                throw new InvalidInventoryOperationException('Replacement receipt exceeds promised outstanding quantity.');
            }

            $command = new StockMovementCommand(
                businessId: (int) $return->business_id,
                actorId: $actorId,
                variantId: (int) $item->variant_id,
                warehouseId: (int) $return->return_warehouse_id,
                movementType: StockMovementType::from('purchase_receipt'),
                quantity: $receivedQty,
                unitId: (int) $item->unit_id,
                sourceType: 'purchase_return_replacement',
                sourceId: (int) $return->id,
                idempotencyKey: 'rep-' . $item->id . '-' . Str::uuid()->toString(),
                sourceLineId: (int) $item->id,
                occurredAt: now(),
                notes: "Replacement Receipt for {$return->return_number}",
            );
            $this->inventoryService->postMovement($command);

            $newReceived = bcadd((string) $item->received_replacement_qty, $receivedQty, self::SCALE);
            $item->forceFill(['received_replacement_qty' => $newReceived])->save();

            $repStatus = bccomp($newReceived, (string) $item->promised_replacement_qty, self::SCALE) >= 0
                ? 'fully_replaced'
                : 'partially_replaced';
            $return->forceFill(['replacement_status' => $repStatus])->save();

            return $item->fresh();
        });
    }
}
