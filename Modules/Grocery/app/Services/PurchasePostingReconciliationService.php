<?php

namespace Modules\Grocery\Services;

use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\StockMovement;

class PurchasePostingReconciliationService
{
    /**
     * Reconcile a posted purchase invoice against its stock movements.
     *
     * @return array<string, mixed>
     */
    public function reconcile(PurchaseInvoice $invoice): array
    {
        $invoice->loadMissing('items');
        $movements = StockMovement::query()
            ->where('business_id', $invoice->business_id)
            ->where('source_type', 'purchase_invoice')
            ->where('source_id', $invoice->id)
            ->get();

        $expectedBaseQty = '0.000000';
        foreach ($invoice->items as $item) {
            $expectedBaseQty = bcadd($expectedBaseQty, (string) $item->base_quantity, 6);
        }

        $actualBaseQty = '0.000000';
        foreach ($movements as $m) {
            $actualBaseQty = bcadd($actualBaseQty, (string) $m->quantity, 6);
        }

        $isBalanced = $invoice->document_status === 'posted'
            && bccomp($expectedBaseQty, $actualBaseQty, 6) === 0
            && $movements->count() === $invoice->items->count();

        return [
            'purchase_invoice_id' => $invoice->id,
            'document_status' => $invoice->document_status,
            'expected_item_count' => $invoice->items->count(),
            'actual_movement_count' => $movements->count(),
            'expected_base_quantity' => $expectedBaseQty,
            'actual_base_quantity' => $actualBaseQty,
            'is_balanced' => $isBalanced,
        ];
    }
}
