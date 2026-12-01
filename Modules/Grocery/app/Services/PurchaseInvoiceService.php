<?php

namespace Modules\Grocery\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Exceptions\Inventory\InvalidInventoryOperationException;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;

class PurchaseInvoiceService
{
    public function generateInvoiceNumber(int $businessId): string
    {
        $last = PurchaseInvoice::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('invoice_number');

        $nextNumber = 1;
        if (is_string($last) && preg_match('/PUR-(\d+)/', $last, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return 'PUR-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createDraft(int $businessId, int $actorId, array $data): PurchaseInvoice
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $supplier = Supplier::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->findOrFail((int) $data['supplier_id']);

            $warehouse = Warehouse::query()
                ->where('business_id', $businessId)
                ->findOrFail((int) $data['receiving_warehouse_id']);

            $shopId = ! empty($data['purchasing_shop_id'])
                ? Shop::query()->where('business_id', $businessId)->findOrFail((int) $data['purchasing_shop_id'])->id
                : null;

            $dueDate = $data['due_date'] ?? null;
            if (! $dueDate && $supplier->credit_period_days) {
                $dueDate = CarbonImmutable::parse((string) $data['invoice_date'])
                    ->addDays($supplier->credit_period_days)
                    ->toDateString();
            }

            return PurchaseInvoice::create([
                'business_id' => $businessId,
                'supplier_id' => $supplier->id,
                'invoice_number' => $this->generateInvoiceNumber($businessId),
                'supplier_invoice_number' => $data['supplier_invoice_number'] ?? null,
                'external_reference' => $data['external_reference'] ?? null,
                'purchasing_shop_id' => $shopId,
                'receiving_warehouse_id' => $warehouse->id,
                'invoice_date' => $data['invoice_date'],
                'expected_delivery_date' => $data['expected_delivery_date'] ?? null,
                'due_date' => $dueDate,
                'purchase_origin_type' => 'direct_purchase',
                'payment_arrangement' => $data['payment_arrangement'] ?? 'cash',
                'credit_period_days_snapshot' => $supplier->credit_period_days,
                'currency' => 'BDT',
                'document_status' => 'draft',
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
                'updated_by' => $actorId,
                'version' => 1,
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateDraft(PurchaseInvoice $invoice, int $actorId, array $data): PurchaseInvoice
    {
        if ($invoice->document_status !== 'draft') {
            throw new InvalidInventoryOperationException('Only draft purchase invoices can be edited.');
        }

        return DB::transaction(function () use ($invoice, $actorId, $data) {
            $locked = PurchaseInvoice::query()
                ->where('business_id', $invoice->business_id)
                ->lockForUpdate()
                ->findOrFail($invoice->id);

            if ($locked->document_status !== 'draft') {
                throw new InvalidInventoryOperationException('Only draft purchase invoices can be edited.');
            }

            $supplier = Supplier::query()
                ->where('business_id', $locked->business_id)
                ->findOrFail((int) $data['supplier_id']);

            $warehouse = Warehouse::query()
                ->where('business_id', $locked->business_id)
                ->findOrFail((int) $data['receiving_warehouse_id']);

            $shopId = ! empty($data['purchasing_shop_id'])
                ? Shop::query()->where('business_id', $locked->business_id)->findOrFail((int) $data['purchasing_shop_id'])->id
                : null;

            $locked->update([
                'supplier_id' => $supplier->id,
                'supplier_invoice_number' => $data['supplier_invoice_number'] ?? null,
                'external_reference' => $data['external_reference'] ?? null,
                'purchasing_shop_id' => $shopId,
                'receiving_warehouse_id' => $warehouse->id,
                'invoice_date' => $data['invoice_date'],
                'expected_delivery_date' => $data['expected_delivery_date'] ?? null,
                'due_date' => $data['due_date'] ?? null,
                'payment_arrangement' => $data['payment_arrangement'] ?? $locked->payment_arrangement,
                'notes' => $data['notes'] ?? null,
                'updated_by' => $actorId,
                'version' => $locked->version + 1,
            ]);

            return $locked;
        });
    }

    public function cancelDraft(PurchaseInvoice $invoice, int $actorId, string $reason): PurchaseInvoice
    {
        if ($invoice->document_status !== 'draft') {
            throw new InvalidInventoryOperationException('Only draft purchase invoices can be cancelled.');
        }

        $invoice->update([
            'document_status' => 'cancelled',
            'cancelled_by' => $actorId,
            'cancelled_at' => now(),
            'cancellation_reason' => $reason,
            'updated_by' => $actorId,
            'version' => $invoice->version + 1,
        ]);

        return $invoice;
    }
}
