<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\HeldSale;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SalePayment;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnRefund;

class PrintableDocumentResolver
{
    public function __construct(
        protected PrintSettingsService $settingsService,
    ) {}

    /**
     * Resolve canonical printable payload for any supported ERP document.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    public function resolve(
        Business $business,
        string $documentType,
        ?int $documentId = null,
        ?User $user = null,
        array $overrides = [],
    ): array {
        return match ($documentType) {
            'sales_invoice' => $this->resolveSalesInvoice($business, (int) $documentId, $user, $overrides),
            'sales_payment' => $this->resolveSalesPayment($business, (int) $documentId, $user, $overrides),
            'sales_return' => $this->resolveSalesReturn($business, (int) $documentId, $user, $overrides),
            'sales_return_refund' => $this->resolveSalesReturnRefund($business, (int) $documentId, $user, $overrides),
            'customer_collection' => $this->resolveCustomerCollection($business, (int) $documentId, $user, $overrides),
            'held_sale' => $this->resolveHeldSale($business, (int) $documentId, $user, $overrides),
            'test_print' => $this->resolveTestPrint($business, $user, $overrides),
            default => abort(404, 'Unsupported printable document type.'),
        };
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function resolveSalesInvoice(Business $business, int $id, ?User $user, array $overrides): array
    {
        $invoice = SaleInvoice::query()
            ->where('business_id', $business->id)
            ->with([
                'shop:id,name,code,address,phone',
                'cashier:id,name',
                'customer:id,name,name_bn,customer_code,primary_phone,is_walk_in',
                'lines.variant.product:id,name,name_bn,sku,barcode',
                'salePayments.tenders.paymentMethod:id,name,code',
                'salePayments.tenders.financialAccount:id,name',
                'settlementSnapshot',
            ])
            ->findOrFail($id);

        $settings = $this->settingsService->resolveEffectiveSettings($business, $invoice->shop, $user, $overrides);
        $isDraft = $invoice->document_status !== 'posted';
        $isCancelled = $invoice->document_status === 'cancelled';
        $reference = $invoice->invoice_number ?: $invoice->draft_reference;

        $tenders = [];
        foreach ($invoice->salePayments as $payment) {
            if ($payment->status === 'reversed') {
                continue;
            }
            foreach ($payment->tenders as $t) {
                $tenders[] = [
                    'method' => $t->paymentMethod?->name ?? 'Payment',
                    'code' => $t->paymentMethod?->code ?? '',
                    'amount' => $this->fmt2($t->tendered_amount),
                    'status' => $t->confirmation_status ?? 'confirmed',
                    'reference' => $this->maskReference($t->external_reference),
                ];
            }
        }

        $snap = $invoice->settlementSnapshot;
        $isWalkIn = (bool) ($invoice->customer?->is_walk_in ?? ($invoice->customer_snapshot_json['is_walk_in'] ?? true));

        $settlement = $snap ? [
            'previous_gross_outstanding' => $this->fmt2($snap->previous_gross_outstanding),
            'previous_available_advance' => $this->fmt2($snap->previous_available_advance),
            'advance_applied_to_current_invoice' => $this->fmt2($snap->advance_applied_to_current_invoice),
            'advance_applied_to_previous_dues' => $this->fmt2($snap->advance_applied_to_previous_dues),
            'previous_due_collected' => $this->fmt2($snap->previous_due_collected),
            'total_actual_money_received' => $this->fmt2($snap->total_actual_money_received),
            'actual_money_allocated_to_current_invoice' => $this->fmt2($snap->actual_money_allocated_to_current_invoice),
            'cash_change' => $this->fmt2($snap->cash_change),
            'new_customer_advance' => $this->fmt2($snap->new_customer_advance_created),
            'new_invoice_due' => $this->fmt2($snap->new_invoice_due),
            'remaining_previous_outstanding' => $this->fmt2($snap->remaining_previous_outstanding),
            'final_gross_outstanding' => $this->fmt2($snap->final_gross_outstanding_at_posting),
            'remaining_advance' => $this->fmt2($snap->remaining_advance_at_posting),
            'due_date' => $invoice->due_date?->toDateString(),
        ] : null;

        return [
            'document_type' => 'sales_invoice',
            'document_id' => $invoice->id,
            'reference' => $reference,
            'title_en' => $isDraft ? 'Draft Sales Invoice' : 'Sales Invoice',
            'title_bn' => $isDraft ? 'খসড়া বিক্রয় চালান' : 'বিক্রয় চালান',
            'is_draft' => $isDraft,
            'is_cancelled' => $isCancelled,
            'watermark' => $isCancelled ? 'CANCELLED DRAFT' : ($isDraft ? 'DRAFT — NOT A VALID SALES INVOICE' : null),
            'document_date' => $invoice->invoice_date?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'posted_at' => $invoice->posted_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'status' => $invoice->document_status,
            'payment_status' => $invoice->payment_status,
            'return_status' => $invoice->return_status,
            'cashier_name' => $invoice->cashier?->name ?? 'System',
            'shop_name' => $invoice->shop?->name ?? 'Main Shop',
            'is_walk_in' => $isWalkIn,
            'customer' => [
                'name' => $invoice->customer_snapshot_json['name'] ?? $invoice->customer?->name ?? 'Walk-in Customer',
                'name_bn' => $invoice->customer?->name_bn,
                'code' => $invoice->customer_snapshot_json['customer_code'] ?? $invoice->customer?->customer_code,
                'phone' => $isWalkIn ? null : ($invoice->customer_snapshot_json['primary_phone'] ?? $invoice->customer?->primary_phone),
            ],
            'lines' => $invoice->lines->map(fn ($l, $idx) => [
                'serial' => $idx + 1,
                'name_en' => $l->product_name_snapshot ?: ($l->variant?->product?->name ?? 'Item'),
                'name_bn' => $l->variant?->product?->name_bn,
                'sku' => $l->sku_snapshot ?: $l->variant?->product?->sku,
                'barcode' => $l->barcode_snapshot ?: $l->variant?->product?->barcode,
                'quantity' => rtrim(rtrim(number_format((float) $l->quantity, 3, '.', ''), '0'), '.'),
                'unit' => $l->unit_name_snapshot ?: $l->unit_code_snapshot ?: '',
                'unit_price' => $this->fmt2($l->unit_price),
                'discount' => $this->fmt2((float) $l->line_discount_amount + (float) $l->allocated_invoice_discount),
                'tax' => $this->fmt2((float) $l->included_tax_amount + (float) $l->additional_tax_amount),
                'line_total' => $this->fmt2($l->final_payable_amount),
            ])->values()->all(),
            'summary' => [
                'gross_subtotal' => $this->fmt2($invoice->gross_subtotal),
                'product_discount_total' => $this->fmt2($invoice->product_discount_total),
                'invoice_discount_amount' => $this->fmt2($invoice->invoice_discount_amount),
                'total_discount' => $this->fmt2((float) $invoice->product_discount_total + (float) $invoice->invoice_discount_amount),
                'net_sales_excl_tax' => $this->fmt2($invoice->net_before_tax ?? ((float) $invoice->final_total - (float) $invoice->total_tax)),
                'included_tax' => $this->fmt2($invoice->included_tax_total),
                'additional_tax' => $this->fmt2($invoice->additional_tax_total),
                'total_tax' => $this->fmt2($invoice->total_tax),
                'final_total' => $this->fmt2($invoice->final_total),
                'paid_amount' => $this->fmt2($invoice->paid_amount),
                'due_amount' => $this->fmt2($invoice->due_amount),
            ],
            'tenders' => $tenders,
            'settlement' => $settlement,
            'barcode_value' => $reference,
            'qr_value' => $reference,
            'settings' => $settings,
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function resolveSalesPayment(Business $business, int $id, ?User $user, array $overrides): array
    {
        $payment = SalePayment::query()
            ->where('business_id', $business->id)
            ->with(['shop', 'saleInvoice', 'customer', 'cashier:id,name', 'tenders.paymentMethod:id,name,code'])
            ->findOrFail($id);

        $settings = $this->settingsService->resolveEffectiveSettings($business, $payment->shop, $user, $overrides);

        return [
            'document_type' => 'sales_payment',
            'document_id' => $payment->id,
            'reference' => $payment->payment_number,
            'title_en' => 'Sales Payment Receipt',
            'title_bn' => 'বিক্রয় পেমেন্ট রসিদ',
            'is_draft' => false,
            'is_cancelled' => $payment->status === 'reversed',
            'watermark' => $payment->status === 'reversed' ? 'REVERSED' : null,
            'document_date' => $payment->payment_date?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'posted_at' => $payment->created_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'status' => $payment->status,
            'cashier_name' => $payment->cashier?->name ?? 'System',
            'shop_name' => $payment->shop?->name ?? 'Main Shop',
            'is_walk_in' => (bool) ($payment->customer?->is_walk_in ?? true),
            'customer' => [
                'name' => $payment->customer?->name ?? 'Walk-in Customer',
                'name_bn' => $payment->customer?->name_bn,
                'code' => $payment->customer?->customer_code,
                'phone' => $payment->customer?->is_walk_in ? null : $payment->customer?->primary_phone,
            ],
            'related_reference' => $payment->saleInvoice?->invoice_number,
            'tenders' => $payment->tenders->map(fn ($t) => [
                'method' => $t->paymentMethod?->name ?? 'Payment',
                'amount' => $this->fmt2($t->tendered_amount),
                'status' => $t->confirmation_status ?? 'confirmed',
                'reference' => $this->maskReference($t->external_reference),
            ])->values()->all(),
            'summary' => [
                'total_tendered' => $this->fmt2($payment->total_tendered),
                'change_amount' => $this->fmt2($payment->change_amount),
                'net_received' => $this->fmt2($payment->net_received),
                'final_total' => $this->fmt2($payment->net_received),
            ],
            'barcode_value' => $payment->payment_number,
            'qr_value' => $payment->payment_number,
            'settings' => $settings,
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function resolveSalesReturn(Business $business, int $id, ?User $user, array $overrides): array
    {
        $ret = SalesReturn::query()
            ->where('business_id', $business->id)
            ->with([
                'shop',
                'receivingWarehouse:id,name',
                'saleInvoice:id,invoice_number,final_total',
                'exchangeSaleInvoice:id,invoice_number,final_total',
                'customer',
                'operator:id,name',
                'lines.conditions',
                'refunds.paymentMethod:id,name',
            ])
            ->findOrFail($id);

        $settings = $this->settingsService->resolveEffectiveSettings($business, $ret->shop, $user, $overrides);
        $reference = $ret->return_number ?: $ret->draft_reference;
        $isDraft = $ret->document_status !== 'posted';

        return [
            'document_type' => 'sales_return',
            'document_id' => $ret->id,
            'reference' => $reference,
            'title_en' => 'Sales Return Receipt',
            'title_bn' => 'বিক্রয় ফেরত রসিদ',
            'is_draft' => $isDraft,
            'is_cancelled' => $ret->document_status === 'cancelled',
            'watermark' => $isDraft ? 'DRAFT RETURN' : null,
            'document_date' => $ret->return_date?->toDateString(),
            'posted_at' => $ret->posted_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'status' => $ret->document_status,
            'refund_status' => $ret->refund_status,
            'cashier_name' => $ret->operator?->name ?? 'System',
            'shop_name' => $ret->shop?->name ?? 'Main Shop',
            'warehouse_name' => $ret->receivingWarehouse?->name,
            'related_reference' => $ret->saleInvoice?->invoice_number,
            'exchange_reference' => $ret->exchangeSaleInvoice?->invoice_number,
            'reason_code' => str_replace('_', ' ', (string) $ret->reason_code),
            'is_walk_in' => (bool) ($ret->customer?->is_walk_in ?? true),
            'customer' => [
                'name' => $ret->customer?->name ?? 'Walk-in Customer',
                'name_bn' => $ret->customer?->name_bn,
                'code' => $ret->customer?->customer_code,
                'phone' => $ret->customer?->is_walk_in ? null : $ret->customer?->primary_phone,
            ],
            'lines' => $ret->lines->map(fn ($l, $idx) => [
                'serial' => $idx + 1,
                'name_en' => $l->line_snapshot_json['product_name'] ?? "Item #{$l->variant_id}",
                'name_bn' => $l->line_snapshot_json['product_name_bn'] ?? null,
                'sku' => $l->line_snapshot_json['sku'] ?? null,
                'quantity' => rtrim(rtrim(number_format((float) $l->return_quantity, 3, '.', ''), '0'), '.'),
                'unit' => $l->line_snapshot_json['unit_name'] ?? '',
                'unit_price' => $this->fmt2($l->original_unit_price),
                'discount' => $this->fmt2((float) $l->product_discount_reversed + (float) $l->invoice_discount_reversed),
                'tax' => $this->fmt2((float) $l->included_tax_reversed + (float) $l->additional_tax_reversed),
                'line_total' => $this->fmt2($l->net_return_entitlement),
                'conditions' => $l->conditions->map(fn ($c) => str_replace('_', ' ', $c->condition_type))->implode(', '),
            ])->values()->all(),
            'summary' => [
                'gross_subtotal' => $this->fmt2($ret->gross_return_amount),
                'total_discount' => $this->fmt2((float) $ret->product_discount_reversed + (float) $ret->invoice_discount_reversed),
                'total_tax' => $this->fmt2((float) $ret->included_tax_reversed + (float) $ret->additional_tax_reversed),
                'final_total' => $this->fmt2($ret->total_return_entitlement),
                'cash_refund' => $this->fmt2($ret->cash_refund_amount),
                'electronic_refund' => $this->fmt2($ret->electronic_refund_amount),
                'due_reduction' => $this->fmt2($ret->due_reduction_amount),
                'advance_restored' => $this->fmt2($ret->advance_restored_amount),
                'new_advance_created' => $this->fmt2($ret->new_advance_created_amount),
                'exchange_credit' => $this->fmt2($ret->exchange_credit_applied_amount),
            ],
            'tenders' => $ret->refunds->map(fn ($rf) => [
                'method' => ucwords(str_replace('_', ' ', (string) $rf->settlement_type)) . ($rf->paymentMethod ? " ({$rf->paymentMethod->name})" : ''),
                'amount' => $this->fmt2($rf->amount),
                'status' => $rf->refund_status,
                'reference' => $this->maskReference($rf->external_reference),
            ])->values()->all(),
            'barcode_value' => $reference,
            'qr_value' => $reference,
            'settings' => $settings,
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function resolveSalesReturnRefund(Business $business, int $id, ?User $user, array $overrides): array
    {
        $refund = SalesReturnRefund::query()
            ->whereHas('salesReturn', fn ($q) => $q->where('business_id', $business->id))
            ->with(['salesReturn.shop', 'salesReturn.saleInvoice', 'salesReturn.customer', 'salesReturn.operator:id,name', 'paymentMethod:id,name'])
            ->findOrFail($id);

        $ret = $refund->salesReturn;
        $settings = $this->settingsService->resolveEffectiveSettings($business, $ret->shop, $user, $overrides);
        $reference = 'RF-' . str_pad((string) $refund->id, 6, '0', STR_PAD_LEFT);

        return [
            'document_type' => 'sales_return_refund',
            'document_id' => $refund->id,
            'reference' => $reference,
            'title_en' => $refund->refund_status === 'pending' ? 'Pending Refund Advice' : 'Refund Receipt',
            'title_bn' => $refund->refund_status === 'pending' ? 'অপেক্ষমাণ ফেরত রসিদ' : 'ফেরত রসিদ',
            'is_draft' => $refund->refund_status === 'pending',
            'is_cancelled' => false,
            'watermark' => $refund->refund_status === 'pending' ? 'PENDING REFUND — NOT YET DISBURSED' : null,
            'document_date' => $refund->created_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'status' => $refund->refund_status,
            'cashier_name' => $ret->operator?->name ?? 'System',
            'shop_name' => $ret->shop?->name ?? 'Main Shop',
            'related_reference' => $ret->return_number ?: $ret->draft_reference,
            'invoice_reference' => $ret->saleInvoice?->invoice_number,
            'is_walk_in' => (bool) ($ret->customer?->is_walk_in ?? true),
            'customer' => [
                'name' => $ret->customer?->name ?? 'Walk-in Customer',
                'name_bn' => $ret->customer?->name_bn,
                'code' => $ret->customer?->customer_code,
                'phone' => $ret->customer?->is_walk_in ? null : $ret->customer?->primary_phone,
            ],
            'tenders' => [[
                'method' => $refund->paymentMethod?->name ?? ucwords(str_replace('_', ' ', (string) $refund->settlement_type)),
                'amount' => $this->fmt2($refund->amount),
                'status' => $refund->refund_status,
                'reference' => $this->maskReference($refund->external_reference),
            ]],
            'summary' => [
                'final_total' => $this->fmt2($refund->amount),
            ],
            'barcode_value' => $reference,
            'qr_value' => $reference,
            'settings' => $settings,
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function resolveCustomerCollection(Business $business, int $id, ?User $user, array $overrides): array
    {
        $col = CustomerCollection::query()
            ->where('business_id', $business->id)
            ->with(['shop', 'customer', 'paymentMethod:id,name', 'receivedBy:id,name'])
            ->findOrFail($id);

        $settings = $this->settingsService->resolveEffectiveSettings($business, $col->shop, $user, $overrides);

        return [
            'document_type' => 'customer_collection',
            'document_id' => $col->id,
            'reference' => $col->collection_number,
            'title_en' => 'Customer Collection Receipt',
            'title_bn' => 'গ্রাহক বকেয়া আদায় রসিদ',
            'is_draft' => $col->status !== 'posted',
            'is_cancelled' => $col->status === 'reversed',
            'watermark' => $col->status === 'reversed' ? 'REVERSED' : null,
            'document_date' => $col->collection_date?->toDateString(),
            'status' => $col->status,
            'cashier_name' => $col->receivedBy?->name ?? 'System',
            'shop_name' => $col->shop?->name ?? 'Main Shop',
            'is_walk_in' => false,
            'customer' => [
                'name' => $col->customer?->name ?? 'Customer',
                'name_bn' => $col->customer?->name_bn,
                'code' => $col->customer?->customer_code,
                'phone' => $col->customer?->primary_phone,
            ],
            'tenders' => [[
                'method' => $col->paymentMethod?->name ?? 'Cash',
                'amount' => $this->fmt2($col->amount),
                'status' => 'confirmed',
                'reference' => $this->maskReference($col->reference_number),
            ]],
            'summary' => [
                'final_total' => $this->fmt2($col->amount),
            ],
            'barcode_value' => $col->collection_number,
            'qr_value' => $col->collection_number,
            'settings' => $settings,
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function resolveHeldSale(Business $business, int $id, ?User $user, array $overrides): array
    {
        $held = HeldSale::query()
            ->where('business_id', $business->id)
            ->with(['shop', 'heldBy:id,name'])
            ->findOrFail($id);

        $settings = $this->settingsService->resolveEffectiveSettings($business, $held->shop, $user, $overrides);
        $items = $held->cart_snapshot_json['items'] ?? [];

        return [
            'document_type' => 'held_sale',
            'document_id' => $held->id,
            'reference' => $held->hold_number,
            'title_en' => 'Held Sale Draft',
            'title_bn' => 'স্থগিত বিক্রয় খসড়া',
            'is_draft' => true,
            'is_cancelled' => $held->status === 'cancelled',
            'watermark' => 'HELD SALE — NOT A VALID SALES INVOICE',
            'document_date' => $held->held_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i'),
            'status' => $held->status,
            'cashier_name' => $held->heldBy?->name ?? 'System',
            'shop_name' => $held->shop?->name ?? 'Main Shop',
            'is_walk_in' => empty($held->customer_id),
            'customer' => [
                'name' => $held->customer_name ?? 'Walk-in Customer',
                'phone' => $held->customer_phone,
            ],
            'lines' => collect($items)->values()->map(fn ($it, $idx) => [
                'serial' => $idx + 1,
                'name_en' => $it['product_name'] ?? $it['name'] ?? "Item #" . ($idx + 1),
                'quantity' => (string) ($it['quantity'] ?? 1),
                'unit' => (string) ($it['unit_name'] ?? ''),
                'unit_price' => $this->fmt2($it['unit_price'] ?? 0),
                'discount' => $this->fmt2($it['line_discount_amount'] ?? 0),
                'tax' => '0.00',
                'line_total' => $this->fmt2(($it['quantity'] ?? 1) * ($it['unit_price'] ?? 0)),
            ])->all(),
            'summary' => [
                'final_total' => $this->fmt2($held->estimated_total),
            ],
            'barcode_value' => $held->hold_number,
            'qr_value' => $held->hold_number,
            'settings' => $settings,
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function resolveTestPrint(Business $business, ?User $user, array $overrides): array
    {
        $shop = isset($overrides['shop_id']) ? Shop::query()->where('business_id', $business->id)->find((int) $overrides['shop_id']) : null;
        $settings = $this->settingsService->resolveEffectiveSettings($business, $shop, $user, $overrides);

        return [
            'document_type' => 'test_print',
            'document_id' => 0,
            'reference' => 'TEST-PRINT-001',
            'title_en' => 'Printer Calibration & Test Print',
            'title_bn' => 'প্রিন্টার ক্যালিব্রেশন ও টেস্ট প্রিন্ট',
            'is_draft' => true,
            'is_cancelled' => false,
            'watermark' => 'TEST PRINT — NON-FINANCIAL DOCUMENT',
            'document_date' => now('Asia/Dhaka')->format('Y-m-d H:i'),
            'status' => 'test',
            'cashier_name' => $user?->name ?? 'Admin',
            'shop_name' => $shop?->name ?? 'Main Shop',
            'is_walk_in' => true,
            'customer' => [
                'name' => 'Test Customer / পরীক্ষামূলক গ্রাহক',
                'name_bn' => 'পরীক্ষামূলক গ্রাহক',
                'code' => 'TEST-001',
                'phone' => null,
            ],
            'lines' => [
                [
                    'serial' => 1,
                    'name_en' => 'Miniket Rice Premium 5kg',
                    'name_bn' => 'মিনিকেট চাল প্রিমিয়াম ৫ কেজি',
                    'sku' => 'RICE-001',
                    'quantity' => '2',
                    'unit' => 'Pack',
                    'unit_price' => '450.00',
                    'discount' => '20.00',
                    'tax' => '0.00',
                    'line_total' => '880.00',
                ],
            ],
            'summary' => [
                'gross_subtotal' => '900.00',
                'total_discount' => '20.00',
                'total_tax' => '0.00',
                'final_total' => '880.00',
                'paid_amount' => '880.00',
                'due_amount' => '0.00',
            ],
            'tenders' => [[
                'method' => 'Cash',
                'amount' => '880.00',
                'status' => 'confirmed',
                'reference' => null,
            ]],
            'barcode_value' => 'TEST-PRINT-001',
            'qr_value' => 'TEST-PRINT-001',
            'settings' => $settings,
        ];
    }

    protected function fmt2(mixed $value): string
    {
        return number_format((float) ($value ?? 0), 2, '.', '');
    }

    protected function maskReference(?string $ref): ?string
    {
        if (! $ref || strlen($ref) <= 4) {
            return $ref;
        }

        return str_repeat('*', max(0, strlen($ref) - 4)) . substr($ref, -4);
    }
}
