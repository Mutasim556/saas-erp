<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceAuditLog;

class SalesInvoiceService
{
    public function __construct(
        protected PosDraftService $posDraftService,
        protected SalesInvoiceNumberingService $numberingService,
    ) {}

    public function createDraftFromPos(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        User $actor,
        array $payload,
        bool $allowTierOverride = true,
        bool $allowPriceOverride = false,
    ): SaleInvoice {
        $idempotencyKey = ! empty($payload['idempotency_key']) ? trim((string) $payload['idempotency_key']) : null;

        if ($idempotencyKey !== null) {
            $existing = SaleInvoice::query()
                ->where('business_id', $businessId)
                ->where('idempotency_key', $idempotencyKey)
                ->with('lines')
                ->first();

            if ($existing) {
                return $existing;
            }
        }

        return DB::transaction(function () use ($businessId, $shop, $warehouse, $actor, $payload, $allowTierOverride, $allowPriceOverride, $idempotencyKey) {
            $customer = ! empty($payload['customer_id'])
                ? Customer::query()->where('business_id', $businessId)->with('customerGroup')->find((int) $payload['customer_id'])
                : Customer::query()->where('business_id', $businessId)->where('is_walk_in', true)->first();

            $pricingMode = in_array($payload['pricing_mode'] ?? null, ['automatic', 'retail', 'wholesale'], true)
                ? (string) $payload['pricing_mode']
                : 'automatic';

            $rawItems = is_array($payload['items'] ?? null) ? $payload['items'] : [];
            if (empty($rawItems)) {
                throw ValidationException::withMessages(['items' => 'At least one product line is required to create a draft invoice.']);
            }

            $validated = $this->posDraftService->validateLines(
                $businessId,
                $shop,
                $warehouse,
                $customer,
                $rawItems,
                $pricingMode,
                $allowTierOverride,
                $allowPriceOverride,
                [
                    'invoice_discount_type' => $payload['invoice_discount_type'] ?? 'none',
                    'invoice_discount_input' => $payload['invoice_discount_input'] ?? '0',
                    'invoice_discount_reason' => $payload['invoice_discount_reason'] ?? null,
                    'discount_approval_id' => $payload['discount_approval_id'] ?? null,
                ],
                $actor,
            );

            $draftRef = $this->numberingService->nextDraftReference($businessId, $shop);

            $invoice = SaleInvoice::create([
                'business_id' => $businessId,
                'shop_id' => $shop?->id,
                'warehouse_id' => $warehouse?->id,
                'customer_id' => $customer?->id,
                'cashier_user_id' => $actor->id,
                'pos_draft_id' => ! empty($payload['pos_draft_id']) ? (int) $payload['pos_draft_id'] : null,
                'draft_reference' => $draftRef,
                'invoice_barcode' => 'SINV-' . $draftRef,
                'invoice_date' => now(),
                'pricing_mode' => $pricingMode,
                'currency' => 'BDT',
                'gross_subtotal' => $validated['gross_subtotal'],
                'product_discount_total' => $validated['total_product_discounts'],
                'invoice_discount_type' => $validated['invoice_discount_type'],
                'invoice_discount_input' => $validated['invoice_discount_input'],
                'invoice_discount_amount' => $validated['invoice_discount_amount'],
                'invoice_discount_reason' => $payload['invoice_discount_reason'] ?? null,
                'discounted_subtotal' => $validated['final_before_tax'],
                'net_sales_excluding_tax' => $validated['net_sales_excluding_tax'],
                'included_tax_total' => $validated['included_tax_total'],
                'additional_tax_total' => $validated['additional_tax_total'],
                'total_tax' => $validated['total_tax'],
                'final_total' => $validated['final_payable_total'],
                'document_status' => 'draft',
                'payment_status' => 'not_applicable',
                'return_status' => 'none',
                'customer_snapshot_json' => $this->buildCustomerSnapshot($customer),
                'tax_summary_json' => $validated['tax_summary_json'],
                'validation_errors_json' => $this->extractValidationErrors($validated),
                'notes' => $payload['notes'] ?? null,
                'idempotency_key' => $idempotencyKey,
                'version' => 1,
                'created_by' => $actor->id,
                'updated_by' => $actor->id,
            ]);

            $this->syncInvoiceLines($invoice, $validated['items']);

            SaleInvoiceAuditLog::create([
                'business_id' => $businessId,
                'sale_invoice_id' => $invoice->id,
                'event' => 'draft_created',
                'previous_status' => null,
                'new_status' => 'draft',
                'metadata' => ['draft_reference' => $draftRef, 'line_count' => count($validated['items']), 'final_total' => $validated['final_payable_total']],
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return $invoice->load(['lines', 'shop', 'warehouse', 'customer', 'cashier', 'auditLogs.actor']);
        });
    }

    public function updateDraft(
        SaleInvoice $invoice,
        ?Shop $shop,
        ?Warehouse $warehouse,
        User $actor,
        array $payload,
        bool $allowTierOverride = true,
        bool $allowPriceOverride = false,
    ): array {
        return DB::transaction(function () use ($invoice, $shop, $warehouse, $actor, $payload, $allowTierOverride, $allowPriceOverride) {
            $locked = SaleInvoice::query()->whereKey($invoice->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->document_status, ['draft', 'validated_draft'], true)) {
                throw ValidationException::withMessages(['status' => 'Only active draft or validated draft invoices can be edited.']);
            }

            $expectedVersion = isset($payload['expected_version']) ? (int) $payload['expected_version'] : null;
            if ($expectedVersion !== null && $expectedVersion > 0 && $locked->version !== $expectedVersion) {
                return [
                    'conflict' => true,
                    'message' => 'This draft invoice was modified in another session. Reload before saving.',
                    'invoice' => $locked->load(['lines', 'shop', 'warehouse', 'customer', 'cashier']),
                ];
            }

            $customer = ! empty($payload['customer_id'])
                ? Customer::query()->where('business_id', $locked->business_id)->with('customerGroup')->find((int) $payload['customer_id'])
                : $locked->customer;

            $pricingMode = in_array($payload['pricing_mode'] ?? $locked->pricing_mode, ['automatic', 'retail', 'wholesale'], true)
                ? (string) ($payload['pricing_mode'] ?? $locked->pricing_mode)
                : 'automatic';

            $rawItems = is_array($payload['items'] ?? null) ? $payload['items'] : [];
            if (empty($rawItems)) {
                throw ValidationException::withMessages(['items' => 'Draft invoice must contain at least one product line.']);
            }

            $validated = $this->posDraftService->validateLines(
                $locked->business_id,
                $shop ?? $locked->shop,
                $warehouse ?? $locked->warehouse,
                $customer,
                $rawItems,
                $pricingMode,
                $allowTierOverride,
                $allowPriceOverride,
                [
                    'invoice_discount_type' => $payload['invoice_discount_type'] ?? 'none',
                    'invoice_discount_input' => $payload['invoice_discount_input'] ?? '0',
                    'invoice_discount_reason' => $payload['invoice_discount_reason'] ?? null,
                    'discount_approval_id' => $payload['discount_approval_id'] ?? null,
                ],
                $actor,
            );

            $prevStatus = $locked->document_status;

            $locked->update([
                'shop_id' => $shop?->id ?? $locked->shop_id,
                'warehouse_id' => $warehouse?->id ?? $locked->warehouse_id,
                'customer_id' => $customer?->id,
                'pricing_mode' => $pricingMode,
                'gross_subtotal' => $validated['gross_subtotal'],
                'product_discount_total' => $validated['total_product_discounts'],
                'invoice_discount_type' => $validated['invoice_discount_type'],
                'invoice_discount_input' => $validated['invoice_discount_input'],
                'invoice_discount_amount' => $validated['invoice_discount_amount'],
                'invoice_discount_reason' => $payload['invoice_discount_reason'] ?? null,
                'discounted_subtotal' => $validated['final_before_tax'],
                'net_sales_excluding_tax' => $validated['net_sales_excluding_tax'],
                'included_tax_total' => $validated['included_tax_total'],
                'additional_tax_total' => $validated['additional_tax_total'],
                'total_tax' => $validated['total_tax'],
                'final_total' => $validated['final_payable_total'],
                'document_status' => 'draft', // Material edits invalidate prior advisory validation
                'validated_at' => null,
                'customer_snapshot_json' => $this->buildCustomerSnapshot($customer),
                'tax_summary_json' => $validated['tax_summary_json'],
                'validation_errors_json' => $this->extractValidationErrors($validated),
                'notes' => array_key_exists('notes', $payload) ? $payload['notes'] : $locked->notes,
                'version' => $locked->version + 1,
                'updated_by' => $actor->id,
            ]);

            $this->syncInvoiceLines($locked, $validated['items']);

            SaleInvoiceAuditLog::create([
                'business_id' => $locked->business_id,
                'sale_invoice_id' => $locked->id,
                'event' => 'draft_edited',
                'previous_status' => $prevStatus,
                'new_status' => 'draft',
                'metadata' => ['version' => $locked->version, 'final_total' => $validated['final_payable_total']],
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return [
                'conflict' => false,
                'invoice' => $locked->fresh(['lines', 'shop', 'warehouse', 'customer', 'cashier', 'auditLogs.actor']),
            ];
        });
    }

    public function validateDraft(SaleInvoice $invoice, User $actor): SaleInvoice
    {
        return DB::transaction(function () use ($invoice, $actor) {
            $locked = SaleInvoice::query()->with(['lines', 'shop', 'warehouse', 'customer'])->whereKey($invoice->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->document_status, ['draft', 'validated_draft'], true)) {
                throw ValidationException::withMessages(['status' => 'Only draft invoices can be validated.']);
            }

            $itemsPayload = $locked->lines->map(fn ($l) => [
                'draft_line_id' => $l->draft_line_id,
                'variant_id' => $l->variant_id,
                'variant_unit_id' => $l->variant_unit_id,
                'barcode' => $l->barcode,
                'quantity' => $l->quantity,
                'numerator' => $l->conversion_numerator,
                'denominator' => $l->conversion_denominator,
                'unit_price' => $l->unit_price,
                'original_unit_price' => $l->original_unit_price,
                'is_price_overridden' => (bool) $l->is_price_overridden,
                'override_reason' => $l->override_reason,
                'pricing_tier' => $l->pricing_tier,
                'line_discount_type' => $l->line_discount_type,
                'line_discount_input' => $l->line_discount_input,
                'line_discount_reason' => $l->line_discount_reason,
                'discount_approval_id' => $l->discount_approval_id,
                'previous_tax_rate_version_id' => $l->tax_rate_version_id,
                'notes' => $l->notes,
            ])->all();

            $validated = $this->posDraftService->validateLines(
                $locked->business_id,
                $locked->shop,
                $locked->warehouse,
                $locked->customer,
                $itemsPayload,
                $locked->pricing_mode,
                true,
                true,
                [
                    'invoice_discount_type' => $locked->invoice_discount_type,
                    'invoice_discount_input' => $locked->invoice_discount_input,
                    'invoice_discount_reason' => $locked->invoice_discount_reason,
                ],
                $actor,
            );

            $errors = $this->extractValidationErrors($validated);
            if ($validated['has_errors']) {
                $locked->update([
                    'document_status' => 'draft',
                    'validated_at' => null,
                    'validation_errors_json' => $errors,
                    'updated_by' => $actor->id,
                ]);

                throw ValidationException::withMessages([
                    'validation' => $errors[0] ?? 'Draft invoice failed inventory, pricing, discount, or tax validation.',
                ]);
            }

            $prevStatus = $locked->document_status;
            $locked->update([
                'gross_subtotal' => $validated['gross_subtotal'],
                'product_discount_total' => $validated['total_product_discounts'],
                'invoice_discount_amount' => $validated['invoice_discount_amount'],
                'discounted_subtotal' => $validated['final_before_tax'],
                'net_sales_excluding_tax' => $validated['net_sales_excluding_tax'],
                'included_tax_total' => $validated['included_tax_total'],
                'additional_tax_total' => $validated['additional_tax_total'],
                'total_tax' => $validated['total_tax'],
                'final_total' => $validated['final_payable_total'],
                'tax_summary_json' => $validated['tax_summary_json'],
                'validation_errors_json' => [],
                'document_status' => 'validated_draft',
                'validated_at' => now(),
                'updated_by' => $actor->id,
            ]);

            $this->syncInvoiceLines($locked, $validated['items']);

            SaleInvoiceAuditLog::create([
                'business_id' => $locked->business_id,
                'sale_invoice_id' => $locked->id,
                'event' => 'draft_validated',
                'previous_status' => $prevStatus,
                'new_status' => 'validated_draft',
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return $locked->fresh(['lines', 'shop', 'warehouse', 'customer', 'cashier', 'auditLogs.actor']);
        });
    }

    public function cancelDraft(SaleInvoice $invoice, User $actor, string $reason): SaleInvoice
    {
        return DB::transaction(function () use ($invoice, $actor, $reason) {
            $locked = SaleInvoice::query()->whereKey($invoice->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->document_status, ['draft', 'validated_draft'], true)) {
                throw ValidationException::withMessages(['status' => 'Only draft or validated draft invoices can be cancelled.']);
            }

            $prevStatus = $locked->document_status;
            $locked->update([
                'document_status' => 'cancelled_draft',
                'cancellation_reason' => trim($reason),
                'cancelled_by' => $actor->id,
                'cancelled_at' => now(),
                'updated_by' => $actor->id,
            ]);

            SaleInvoiceAuditLog::create([
                'business_id' => $locked->business_id,
                'sale_invoice_id' => $locked->id,
                'event' => 'draft_cancelled',
                'previous_status' => $prevStatus,
                'new_status' => 'cancelled_draft',
                'reason' => trim($reason),
                'actor_id' => $actor->id,
                'created_at' => now(),
            ]);

            return $locked->fresh(['lines', 'shop', 'warehouse', 'customer', 'cashier', 'auditLogs.actor']);
        });
    }

    /**
     * G060 Safety Boundary: Final atomic posting is reserved for G061–G063.
     */
    public function attemptFinalPosting(SaleInvoice $invoice, User $actor): never
    {
        throw ValidationException::withMessages([
            'posting' => 'Final invoice posting requires G061 inventory deduction, G062 payment processing, and G063 customer settlement integrations.',
        ]);
    }

    private function syncInvoiceLines(SaleInvoice $invoice, array $validatedItems): void
    {
        $invoice->lines()->delete();

        foreach ($validatedItems as $idx => $item) {
            $invoice->lines()->create([
                'business_id' => $invoice->business_id,
                'draft_line_id' => $item['draft_line_id'],
                'product_id' => $item['product_id'],
                'variant_id' => $item['variant_id'],
                'variant_unit_id' => $item['variant_unit_id'],
                'product_name_snapshot' => $item['name'],
                'product_name_bn_snapshot' => $item['name_bn'] ?? null,
                'variant_name_snapshot' => $item['variant_name'] ?? null,
                'sku_snapshot' => $item['sku'] ?? null,
                'barcode' => $item['barcode'] ?? null,
                'unit_name_snapshot' => $item['unit_short_name'] ?? 'pcs',
                'base_unit_name_snapshot' => $item['base_unit_short_name'] ?? 'pcs',
                'quantity' => $item['quantity'],
                'conversion_numerator' => $item['numerator'] ?? '1',
                'conversion_denominator' => $item['denominator'] ?? '1',
                'base_quantity' => $item['base_quantity'],
                'unit_price' => $item['resolved_price'] ?? '0',
                'original_unit_price' => $item['original_unit_price'] ?? $item['resolved_price'] ?? '0',
                'is_price_overridden' => (bool) ($item['is_price_overridden'] ?? false),
                'override_reason' => $item['override_reason'] ?? null,
                'pricing_tier' => $item['pricing_tier'] ?? 'retail',
                'price_source' => $item['price_source'] ?? 'catalog',
                'pricing_policy_id' => $item['pricing_policy_id'] ?? null,
                'gross_line_amount' => $item['gross_line_amount'] ?? '0',
                'line_discount_type' => $item['line_discount_type'] ?? 'none',
                'line_discount_input' => $item['line_discount_input'] ?? '0',
                'line_discount_amount' => $item['line_discount_amount'] ?? '0',
                'allocated_invoice_discount' => $item['allocated_invoice_discount'] ?? '0',
                'net_before_invoice_discount' => $item['net_before_invoice_discount'] ?? '0',
                'final_line_amount' => $item['final_line_amount'] ?? '0',
                'line_discount_reason' => $item['line_discount_reason'] ?? null,
                'discount_approval_id' => $item['discount_approval_id'] ?? null,
                'tax_profile_id' => $item['tax_profile_id'] ?? null,
                'tax_rate_version_id' => $item['tax_rate_version_id'] ?? null,
                'tax_classification' => $item['tax_classification'] ?? null,
                'tax_inclusion_mode' => $item['tax_inclusion_mode'] ?? null,
                'tax_rate' => $item['tax_rate'] ?? null,
                'taxable_base' => $item['taxable_base'] ?? '0',
                'included_tax_amount' => $item['included_tax_amount'] ?? '0',
                'additional_tax_amount' => $item['additional_tax_amount'] ?? '0',
                'net_sales_amount' => $item['net_sales_amount'] ?? '0',
                'final_payable_amount' => $item['final_payable_amount'] ?? '0',
                'tax_snapshot_json' => $item['tax_snapshot_json'] ?? null,
                'notes' => $item['notes'] ?? null,
                'sort_order' => $idx,
            ]);
        }
    }

    private function buildCustomerSnapshot(?Customer $customer): array
    {
        if (! $customer) {
            return ['name' => 'Walk-in Customer', 'is_walk_in' => true];
        }

        return [
            'id' => $customer->id,
            'customer_code' => $customer->customer_code,
            'name' => $customer->name,
            'name_bn' => $customer->name_bn,
            'primary_phone' => $customer->primary_phone,
            'is_walk_in' => (bool) $customer->is_walk_in,
            'pricing_preference' => $customer->pricing_preference,
            'group_name' => $customer->customerGroup?->name,
        ];
    }

    private function extractValidationErrors(array $validated): array
    {
        $errors = [];
        if (! empty($validated['invoice_discount_error'])) {
            $errors[] = $validated['invoice_discount_error'];
        }
        foreach ($validated['items'] ?? [] as $item) {
            if (($item['validation_status'] ?? 'valid') !== 'valid' && ! empty($item['validation_message'])) {
                $errors[] = "{$item['name']}: {$item['validation_message']}";
            }
        }

        return $errors;
    }
}
