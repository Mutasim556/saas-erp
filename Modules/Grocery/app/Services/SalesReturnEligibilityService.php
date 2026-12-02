<?php

namespace Modules\Grocery\Services;

use App\Support\PhoneNormalizer;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnLine;

class SalesReturnEligibilityService
{
    public const SCALE = 6;

    public function searchEligibleInvoices(
        int $businessId,
        ?string $search = null,
        ?Shop $shop = null,
        bool $allowCrossShop = false,
        int $perPage = 10,
    ): LengthAwarePaginator {
        $q = trim((string) $search);

        $query = SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->where('return_status', '!=', 'fully_returned')
            ->when($shop && ! $allowCrossShop, fn ($sub) => $sub->where('shop_id', $shop->id))
            ->with([
                'customer:id,name,name_bn,customer_code,primary_phone,alternative_phone,is_walk_in',
                'shop:id,name,code',
                'warehouse:id,name',
            ])
            ->orderByDesc('invoice_date')
            ->orderByDesc('id');

        if ($q !== '') {
            $normPhone = PhoneNormalizer::normalize($q);
            $query->where(function ($sub) use ($q, $normPhone) {
                $sub->where('invoice_number', 'like', "%{$q}%")
                    ->orWhere('invoice_barcode', 'like', "%{$q}%")
                    ->orWhereHas('customer', function ($cq) use ($q, $normPhone) {
                        $cq->where('name', 'like', "%{$q}%")
                            ->orWhere('name_bn', 'like', "%{$q}%")
                            ->orWhere('customer_code', 'like', "%{$q}%")
                            ->orWhere('primary_phone', 'like', "%{$q}%")
                            ->orWhere('alternative_phone', 'like', "%{$q}%");
                        if ($normPhone) {
                            $cq->orWhere('primary_phone', 'like', "%{$normPhone}%")
                                ->orWhere('alternative_phone', 'like', "%{$normPhone}%");
                        }
                    })
                    ->orWhereHas('lines', function ($lq) use ($q) {
                        $lq->where('product_name_snapshot', 'like', "%{$q}%")
                            ->orWhere('sku_snapshot', 'like', "%{$q}%");
                    })
                    ->orWhereHas('salePayments', function ($pq) use ($q) {
                        $pq->where('payment_reference', 'like', "%{$q}%");
                    });
            });
        }

        return $query->paginate($perPage);
    }

    public function assertInvoiceEligible(
        int $businessId,
        SaleInvoice $invoice,
        ?Shop $shop = null,
        bool $allowCrossShop = false,
    ): void {
        if ((int) $invoice->business_id !== $businessId) {
            throw ValidationException::withMessages(['sale_invoice_id' => 'Invoice does not belong to this business.']);
        }

        if ($invoice->document_status !== 'posted') {
            throw ValidationException::withMessages(['sale_invoice_id' => 'Only posted sales invoices are eligible for returns.']);
        }

        if ($shop && ! $allowCrossShop && $invoice->shop_id && (int) $invoice->shop_id !== (int) $shop->id) {
            throw ValidationException::withMessages(['sale_invoice_id' => 'Cross-shop sales returns require explicit authorization.']);
        }
    }

    /**
     * Load immutable original invoice context, previous posted returns, and remaining returnable quantities.
     *
     * @return array<string, mixed>
     */
    public function getInvoiceReturnContext(int $businessId, SaleInvoice $invoice): array
    {
        $invoice->load([
            'customer:id,name,name_bn,customer_code,primary_phone,is_walk_in',
            'shop:id,name,code',
            'warehouse:id,name',
            'cashier:id,name',
            'lines',
            'salePayments.tenders',
            'settlementSnapshot',
            'advanceApplications.advanceCredit:id,reference_number',
        ]);

        // Only completed/posted returns reduce remaining eligible quantities
        $postedLineTotals = SalesReturnLine::query()
            ->join('grocery_sales_returns as sr', 'sr.id', '=', 'grocery_sales_return_lines.sales_return_id')
            ->where('grocery_sales_return_lines.business_id', $businessId)
            ->where('sr.sale_invoice_id', $invoice->id)
            ->where('sr.document_status', 'posted')
            ->groupBy('grocery_sales_return_lines.sale_invoice_line_id')
            ->selectRaw('
                grocery_sales_return_lines.sale_invoice_line_id,
                SUM(grocery_sales_return_lines.return_quantity) as returned_qty,
                SUM(grocery_sales_return_lines.base_quantity) as returned_base_qty,
                SUM(grocery_sales_return_lines.gross_return_amount) as returned_gross,
                SUM(grocery_sales_return_lines.product_discount_reversed) as returned_prod_disc,
                SUM(grocery_sales_return_lines.invoice_discount_reversed) as returned_inv_disc,
                SUM(grocery_sales_return_lines.included_tax_reversed) as returned_inc_tax,
                SUM(grocery_sales_return_lines.additional_tax_reversed) as returned_add_tax,
                SUM(grocery_sales_return_lines.net_return_entitlement) as returned_net
            ')
            ->get()
            ->keyBy('sale_invoice_line_id');

        $lines = $invoice->lines->map(function (SaleInvoiceLine $line) use ($postedLineTotals) {
            $prev = $postedLineTotals->get($line->id);
            $returnedQty = $prev ? (string) $prev->returned_qty : '0.000000';
            $returnedBaseQty = $prev ? (string) $prev->returned_base_qty : '0.000000';
            $remainingQty = bcsub((string) $line->quantity, number_format((float) $returnedQty, self::SCALE, '.', ''), self::SCALE);
            $remainingBaseQty = bcsub((string) $line->base_quantity, number_format((float) $returnedBaseQty, self::SCALE, '.', ''), self::SCALE);

            return [
                'id' => $line->id,
                'product_id' => $line->product_id,
                'variant_id' => $line->variant_id,
                'variant_unit_id' => $line->variant_unit_id,
                'product_name_snapshot' => $line->product_name_snapshot,
                'product_name_bn_snapshot' => $line->product_name_bn_snapshot,
                'variant_name_snapshot' => $line->variant_name_snapshot,
                'sku_snapshot' => $line->sku_snapshot,
                'unit_name_snapshot' => $line->unit_name_snapshot,
                'base_unit_name_snapshot' => $line->base_unit_name_snapshot,
                'sold_quantity' => $line->quantity,
                'sold_base_quantity' => $line->base_quantity,
                'conversion_numerator' => $line->conversion_numerator,
                'conversion_denominator' => $line->conversion_denominator,
                'unit_price' => $line->unit_price,
                'pricing_tier' => $line->pricing_tier,
                'gross_line_amount' => $line->gross_line_amount,
                'line_discount_amount' => $line->line_discount_amount,
                'allocated_invoice_discount' => $line->allocated_invoice_discount,
                'final_line_amount' => $line->final_line_amount,
                'included_tax_amount' => $line->included_tax_amount,
                'additional_tax_amount' => $line->additional_tax_amount,
                'final_payable_amount' => $line->final_payable_amount,
                'returned_quantity' => number_format((float) $returnedQty, self::SCALE, '.', ''),
                'returned_base_quantity' => number_format((float) $returnedBaseQty, self::SCALE, '.', ''),
                'remaining_returnable_quantity' => bccomp($remainingQty, '0', self::SCALE) > 0 ? $remainingQty : '0.000000',
                'remaining_returnable_base_quantity' => bccomp($remainingBaseQty, '0', self::SCALE) > 0 ? $remainingBaseQty : '0.000000',
                'returned_net_amount' => number_format((float) ($prev?->returned_net ?? 0), 2, '.', ''),
            ];
        })->values();

        $previousReturns = SalesReturn::query()
            ->where('business_id', $businessId)
            ->where('sale_invoice_id', $invoice->id)
            ->with(['lines', 'refunds'])
            ->orderByDesc('id')
            ->get();

        $obligation = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('source_type', SaleInvoice::class)
            ->where('source_id', $invoice->id)
            ->first();

        return [
            'invoice' => $invoice,
            'lines' => $lines,
            'previous_returns' => $previousReturns,
            'invoice_obligation_remaining' => $obligation ? (string) $obligation->remaining_amount : '0.000000',
        ];
    }
}
