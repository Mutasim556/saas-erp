<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnAuditLog;
use Modules\Grocery\Models\SalesReturnLine;
use Modules\Grocery\Models\SalesReturnLineCondition;

class SalesReturnService
{
    public const SCALE = 6;

    public function __construct(
        protected SalesReturnNumberingService $numberingService,
        protected SalesReturnEligibilityService $eligibilityService,
        protected SalesReturnCalculationService $calculationService,
        protected SalesReturnInventoryService $inventoryService,
        protected SalesReturnSettlementService $settlementService,
    ) {}

    /**
     * Save or update a strictly non-posting draft Sales Return.
     *
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $receivingWarehouse,
        User $actor,
        array $payload,
        bool $allowCrossShop = false,
    ): SalesReturn {
        return DB::transaction(function () use ($businessId, $shop, $receivingWarehouse, $actor, $payload, $allowCrossShop) {
            $invoice = SaleInvoice::query()
                ->where('business_id', $businessId)
                ->findOrFail((int) $payload['sale_invoice_id']);

            $this->eligibilityService->assertInvoiceEligible($businessId, $invoice, $shop, $allowCrossShop);

            $isWithoutPhysical = (bool) ($payload['is_without_physical_return'] ?? false);
            $calc = $this->calculationService->calculate($invoice, $payload['lines'] ?? [], $isWithoutPhysical);

            $existing = ! empty($payload['sales_return_id'])
                ? SalesReturn::query()->where('business_id', $businessId)->lockForUpdate()->findOrFail((int) $payload['sales_return_id'])
                : null;

            if ($existing && ! in_array($existing->document_status, ['draft', 'pending_approval', 'approved'], true)) {
                throw ValidationException::withMessages(['sales_return_id' => 'Posted or cancelled returns cannot be edited.']);
            }

            $totals = $calc['totals'];
            $draftRef = $existing?->draft_reference ?? $this->numberingService->nextDraftReference($businessId);

            $attrs = [
                'business_id' => $businessId,
                'shop_id' => $shop?->id ?? $invoice->shop_id,
                'receiving_warehouse_id' => $receivingWarehouse?->id ?? $invoice->warehouse_id,
                'sale_invoice_id' => $invoice->id,
                'customer_id' => $invoice->customer_id,
                'draft_reference' => $draftRef,
                'return_date' => $payload['return_date'] ?? now('Asia/Dhaka')->toDateString(),
                'document_status' => 'draft',
                'physical_status' => $isWithoutPhysical ? 'no_physical_return' : 'pending',
                'reason_code' => (string) ($payload['reason_code'] ?? 'customer_changed_mind'),
                'reason_notes' => $payload['reason_notes'] ?? null,
                'is_without_physical_return' => $isWithoutPhysical,
                'gross_return_amount' => $totals['gross_return_amount'],
                'product_discount_reversed' => $totals['product_discount_reversed'],
                'invoice_discount_reversed' => $totals['invoice_discount_reversed'],
                'net_before_tax_reversed' => $totals['net_before_tax_reversed'],
                'included_tax_reversed' => $totals['included_tax_reversed'],
                'additional_tax_reversed' => $totals['additional_tax_reversed'],
                'total_tax_reversed' => $totals['total_tax_reversed'],
                'total_return_entitlement' => $totals['total_return_entitlement'],
                'updated_by' => $actor->id,
            ];

            if ($existing) {
                $existing->update($attrs);
                $existing->lines()->delete();
                $salesReturn = $existing->fresh();
            } else {
                $attrs['created_by'] = $actor->id;
                $salesReturn = SalesReturn::create($attrs);
            }

            foreach ($calc['lines'] as $lineData) {
                $retLine = SalesReturnLine::create([
                    'business_id' => $businessId,
                    'sales_return_id' => $salesReturn->id,
                    'sale_invoice_line_id' => $lineData['sale_invoice_line_id'],
                    'product_id' => $lineData['product_id'],
                    'variant_id' => $lineData['variant_id'],
                    'variant_unit_id' => $lineData['variant_unit_id'],
                    'return_quantity' => $lineData['return_quantity'],
                    'conversion_numerator' => $lineData['conversion_numerator'],
                    'conversion_denominator' => $lineData['conversion_denominator'],
                    'base_quantity' => $lineData['base_quantity'],
                    'original_unit_price' => $lineData['original_unit_price'],
                    'gross_return_amount' => $lineData['gross_return_amount'],
                    'product_discount_reversed' => $lineData['product_discount_reversed'],
                    'invoice_discount_reversed' => $lineData['invoice_discount_reversed'],
                    'net_before_tax_reversed' => $lineData['net_before_tax_reversed'],
                    'included_tax_reversed' => $lineData['included_tax_reversed'],
                    'additional_tax_reversed' => $lineData['additional_tax_reversed'],
                    'total_tax_reversed' => $lineData['total_tax_reversed'],
                    'net_return_entitlement' => $lineData['net_return_entitlement'],
                    'reason_code' => $lineData['reason_code'],
                    'notes' => $lineData['notes'],
                    'line_snapshot_json' => $lineData['line_snapshot_json'],
                ]);

                foreach ($lineData['conditions'] as $cond) {
                    SalesReturnLineCondition::create([
                        'business_id' => $businessId,
                        'sales_return_id' => $salesReturn->id,
                        'sales_return_line_id' => $retLine->id,
                        'condition_type' => $cond['condition_type'],
                        'base_quantity' => $cond['base_quantity'],
                        'batch_id' => $cond['batch_id'],
                        'notes' => $cond['notes'],
                    ]);
                }
            }

            SalesReturnAuditLog::create([
                'business_id' => $businessId,
                'sales_return_id' => $salesReturn->id,
                'event' => $existing ? 'draft_updated' : 'draft_created',
                'new_status' => 'draft',
                'payload_json' => ['total_return_entitlement' => $totals['total_return_entitlement']],
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return $salesReturn->fresh(['lines.conditions', 'saleInvoice']);
        });
    }

    /**
     * Atomically post a Sales Return (inventory restoration, original cost restoration,
     * customer settlement, return numbering, invoice return status, and audit logs).
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function postReturn(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $receivingWarehouse,
        User $actor,
        array $payload,
        bool $allowCrossShop = false,
        bool $allowWithoutPhysical = false,
    ): array {
        $idempotencyKey = trim((string) ($payload['idempotency_key'] ?? '')) ?: Str::uuid()->toString();

        return DB::transaction(function () use (
            $businessId,
            $shop,
            $receivingWarehouse,
            $actor,
            $payload,
            $allowCrossShop,
            $allowWithoutPhysical,
            $idempotencyKey,
        ) {
            // 1. Idempotency replay check
            $existingIdem = SalesReturn::query()
                ->where('business_id', $businessId)
                ->where('idempotency_key', $idempotencyKey)
                ->with(['lines.conditions', 'refunds', 'costAllocations', 'saleInvoice'])
                ->first();

            if ($existingIdem && $existingIdem->document_status === 'posted') {
                return [
                    'status' => 'posted',
                    'idempotent_replay' => true,
                    'sales_return' => $existingIdem,
                ];
            }

            // 2. Lock original invoice + lines to prevent concurrent over-returns
            $invoice = SaleInvoice::query()
                ->where('business_id', $businessId)
                ->lockForUpdate()
                ->findOrFail((int) $payload['sale_invoice_id']);

            $this->eligibilityService->assertInvoiceEligible($businessId, $invoice, $shop, $allowCrossShop);

            $isWithoutPhysical = (bool) ($payload['is_without_physical_return'] ?? false);
            if ($isWithoutPhysical && ! $allowWithoutPhysical) {
                throw ValidationException::withMessages(['is_without_physical_return' => 'You are not authorized to issue refunds without physical return.']);
            }

            $warehouse = $receivingWarehouse
                ?? ($invoice->warehouse_id ? Warehouse::query()->where('business_id', $businessId)->find($invoice->warehouse_id) : null);
            if (! $warehouse && ! $isWithoutPhysical) {
                throw ValidationException::withMessages(['receiving_warehouse_id' => 'An authorized receiving warehouse is required.']);
            }

            // 3. Save/revalidate draft lines under invoice lock
            $salesReturn = $this->saveDraft(
                $businessId,
                $shop,
                $warehouse,
                $actor,
                $payload,
                $allowCrossShop,
            );

            $returnNumber = $this->numberingService->nextReturnNumber($businessId, $shop ?? $invoice->shop);
            $salesReturn->update([
                'return_number' => $returnNumber,
                'idempotency_key' => $idempotencyKey,
            ]);

            // 4. Physical inventory & original acquisition cost restoration
            $invResult = $warehouse
                ? $this->inventoryService->restoreForReturn($salesReturn, $warehouse, $actor, $idempotencyKey)
                : ['restored_cost_total' => '0.000000', 'impaired_cost_total' => '0.000000', 'physical_status' => 'no_physical_return'];

            // 5. Customer settlement, refunds, obligation reduction & advance restoration
            $customer = Customer::query()->where('business_id', $businessId)->findOrFail($invoice->customer_id);
            $settlementInput = is_array($payload['settlement'] ?? null) ? $payload['settlement'] : $payload;
            $settleResult = $this->settlementService->settle(
                $salesReturn,
                $invoice,
                $customer,
                $settlementInput,
                $actor,
                $idempotencyKey,
            );

            // 6. Finalize posted SalesReturn
            $now = now();
            $salesReturn->update([
                'document_status' => 'posted',
                'physical_status' => $invResult['physical_status'],
                'refund_status' => $settleResult['refund_status'],
                'due_reduction_amount' => $settleResult['due_reduction_amount'],
                'cash_refund_amount' => $settleResult['cash_refund_amount'],
                'electronic_refund_amount' => $settleResult['electronic_refund_amount'],
                'advance_restored_amount' => $settleResult['advance_restored_amount'],
                'new_advance_created_amount' => $settleResult['new_advance_created_amount'],
                'other_obligation_adjusted_amount' => $settleResult['other_obligation_adjusted_amount'],
                'exchange_credit_applied_amount' => $settleResult['exchange_credit_applied_amount'],
                'restored_cost_total' => $invResult['restored_cost_total'],
                'impaired_cost_total' => $invResult['impaired_cost_total'],
                'return_snapshot_json' => [
                    'invoice_number' => $invoice->invoice_number,
                    'invoice_date' => $invoice->invoice_date?->toDateTimeString(),
                    'customer_name' => $customer->name,
                    'customer_code' => $customer->customer_code,
                    'shop_name' => $shop?->name ?? $invoice->shop?->name,
                    'warehouse_name' => $warehouse?->name,
                    'operator_name' => $actor->name,
                ],
                'posted_by' => $actor->id,
                'posted_at' => $now,
                'updated_by' => $actor->id,
            ]);

            // 7. Recompute derived return_status on original SaleInvoice (without altering original invoice totals!)
            $this->refreshInvoiceReturnStatus($invoice);

            SalesReturnAuditLog::create([
                'business_id' => $businessId,
                'sales_return_id' => $salesReturn->id,
                'event' => 'return_posted',
                'previous_status' => 'draft',
                'new_status' => 'posted',
                'payload_json' => [
                    'return_number' => $returnNumber,
                    'total_return_entitlement' => $salesReturn->total_return_entitlement,
                    'restored_cost_total' => $invResult['restored_cost_total'],
                    'impaired_cost_total' => $invResult['impaired_cost_total'],
                ],
                'actor_id' => $actor->id,
                'created_at' => $now,
            ]);

            return [
                'status' => 'posted',
                'idempotent_replay' => false,
                'sales_return' => $salesReturn->fresh(['lines.conditions', 'refunds', 'costAllocations', 'saleInvoice', 'customer']),
            ];
        });
    }

    public function refreshInvoiceReturnStatus(SaleInvoice $invoice): void
    {
        $invoice->load('lines');
        $postedLineTotals = SalesReturnLine::query()
            ->join('grocery_sales_returns as sr', 'sr.id', '=', 'grocery_sales_return_lines.sales_return_id')
            ->where('grocery_sales_return_lines.business_id', $invoice->business_id)
            ->where('sr.sale_invoice_id', $invoice->id)
            ->where('sr.document_status', 'posted')
            ->groupBy('grocery_sales_return_lines.sale_invoice_line_id')
            ->selectRaw('grocery_sales_return_lines.sale_invoice_line_id, SUM(grocery_sales_return_lines.return_quantity) as qty')
            ->pluck('qty', 'sale_invoice_line_id');

        $anyReturned = false;
        $allReturned = $invoice->lines->isNotEmpty();

        /** @var SaleInvoiceLine $line */
        foreach ($invoice->lines as $line) {
            $retQty = number_format((float) ($postedLineTotals->get($line->id) ?? 0), self::SCALE, '.', '');
            if (bccomp($retQty, '0', self::SCALE) > 0) {
                $anyReturned = true;
            }
            if (bccomp($retQty, (string) $line->quantity, self::SCALE) < 0) {
                $allReturned = false;
            }
        }

        $returnedTotal = SalesReturn::query()
            ->where('business_id', $invoice->business_id)
            ->where('sale_invoice_id', $invoice->id)
            ->where('document_status', 'posted')
            ->sum('total_return_entitlement');

        $invoice->update([
            'return_status' => $allReturned ? 'fully_returned' : ($anyReturned ? 'partially_returned' : 'none'),
            'returned_total_amount' => number_format((float) $returnedTotal, 2, '.', ''),
        ]);
    }
}
