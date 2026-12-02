<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\PosDraft;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceAuditLog;
use Modules\Grocery\Models\SalePayment;

class PosCheckoutService
{
    public function __construct(
        protected SalesInvoiceService $invoiceService,
        protected SalesInvoiceNumberingService $numberingService,
        protected SalesStockPostingService $stockPostingService,
        protected SalesPaymentService $paymentService,
        protected POSSettlementPreviewService $settlementPreviewService,
        protected POSCustomerSettlementService $customerSettlementService,
    ) {}

    /**
     * Atomically validate and post a fully paid POS sale (G060 + G061 + G062).
     *
     * @return array{
     *     status: string,
     *     idempotent_replay: bool,
     *     invoice: SaleInvoice,
     *     payment: SalePayment
     * }
     */
    public function checkout(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        User $actor,
        array $payload,
        bool $allowTierOverride = true,
        bool $allowPriceOverride = false,
    ): array {
        $idempotencyKey = trim((string) ($payload['idempotency_key'] ?? ''));
        if ($idempotencyKey === '') {
            throw ValidationException::withMessages(['idempotency_key' => 'Checkout idempotency key is required.']);
        }

        // Idempotent replay check
        $existingPosted = SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('idempotency_key', $idempotencyKey)
            ->where('document_status', 'posted')
            ->with(['lines', 'stockAllocations', 'batchAllocations', 'salePayments.tenders', 'salePayments.allocations'])
            ->first();

        if ($existingPosted) {
            return [
                'status' => 'posted',
                'idempotent_replay' => true,
                'invoice' => $existingPosted,
                'payment' => $existingPosted->salePayments->first(),
            ];
        }

        if (! $warehouse) {
            throw ValidationException::withMessages(['warehouse' => 'A valid selling warehouse is required to complete checkout.']);
        }

        $rawTenders = is_array($payload['tenders'] ?? null) ? $payload['tenders'] : [];
        $validatedPaymentForRecovery = null;

        if (! empty($payload['record_recovery_on_failure']) && ! empty($rawTenders)) {
            try {
                $validatedPaymentForRecovery = $this->paymentService->validateAndCalculate(
                    $businessId,
                    $shop,
                    '0.00',
                    $rawTenders,
                    $actor,
                );
            } catch (\Throwable) {
                // Ignore pre-recovery preparation error; main transaction will surface real validation error
            }
        }

        try {
            return DB::transaction(function () use (
                $businessId,
                $shop,
                $warehouse,
                $actor,
                $payload,
                $allowTierOverride,
                $allowPriceOverride,
                $idempotencyKey,
                $rawTenders,
                &$validatedPaymentForRecovery,
            ) {
                // 1. Create or update draft invoice & revalidate lines, prices, discounts, tax
                if (! empty($payload['sale_invoice_id'])) {
                    $existingInv = SaleInvoice::query()
                        ->where('business_id', $businessId)
                        ->lockForUpdate()
                        ->findOrFail((int) $payload['sale_invoice_id']);

                    if ($existingInv->document_status === 'posted') {
                        if ($existingInv->idempotency_key === $idempotencyKey) {
                            return [
                                'status' => 'posted',
                                'idempotent_replay' => true,
                                'invoice' => $existingInv->fresh(['lines', 'stockAllocations', 'batchAllocations', 'salePayments.tenders', 'salePayments.allocations']),
                                'payment' => $existingInv->salePayments()->with(['tenders', 'allocations'])->first(),
                            ];
                        }
                        throw ValidationException::withMessages(['invoice' => 'This invoice has already been posted.']);
                    }

                    $updateRes = $this->invoiceService->updateDraft(
                        $existingInv,
                        $shop,
                        $warehouse,
                        $actor,
                        $payload,
                        $allowTierOverride,
                        $allowPriceOverride,
                    );
                    if (! empty($updateRes['conflict'])) {
                        throw ValidationException::withMessages(['version' => $updateRes['message'] ?? 'Draft version conflict.']);
                    }
                    /** @var SaleInvoice $invoice */
                    $invoice = $updateRes['invoice'];
                } else {
                    $invoice = $this->invoiceService->createDraftFromPos(
                        $businessId,
                        $shop,
                        $warehouse,
                        $actor,
                        array_merge($payload, ['idempotency_key' => "draft-{$idempotencyKey}"]),
                        $allowTierOverride,
                        $allowPriceOverride,
                    );
                }

                // 2. Enforce zero draft validation errors
                $invoice = $this->invoiceService->validateDraft($invoice, $actor);

                // 3. Resolve customer & validate payment + customer settlement (G062 + G063)
                $customer = ! empty($invoice->customer_id)
                    ? Customer::query()
                        ->where('business_id', $businessId)
                        ->with('customerGroup')
                        ->findOrFail($invoice->customer_id)
                    : app(CustomerService::class)->ensureWalkInCustomer($businessId, $actor->id);
                if (! $invoice->customer_id) {
                    $invoice->update(['customer_id' => $customer->id]);
                }
                $settlementInput = is_array($payload['settlement'] ?? null) ? $payload['settlement'] : [];
                $allowCreditOverride = (bool) ($payload['allow_credit_override'] ?? $allowTierOverride);

                $preparedPaymentForSettlement = null;
                $tenderInputsForPreview = [];
                if (! empty($rawTenders)) {
                    $preparedPaymentForSettlement = $this->paymentService->validateAndCalculate(
                        $businessId,
                        $shop,
                        (string) $invoice->final_total,
                        $rawTenders,
                        $actor,
                    );
                    $validatedPaymentForRecovery = $preparedPaymentForSettlement;
                    foreach ($preparedPaymentForSettlement['prepared_tenders'] as $pt) {
                        $tenderInputsForPreview[] = [
                            'tender_key' => $pt['tender_key'],
                            'method_type' => (string) $pt['method']->method_type,
                            'tendered_amount' => $pt['tendered_amount'],
                            'is_confirmed' => $pt['is_confirmed'],
                        ];
                    }
                }

                $preview = $this->settlementPreviewService->preview(
                    $businessId,
                    $shop,
                    $customer,
                    (string) $invoice->final_total,
                    $settlementInput,
                    $tenderInputsForPreview,
                    $allowCreditOverride,
                );

                if (! $preview['approved']) {
                    throw ValidationException::withMessages([
                        'settlement' => $preview['errors'][0] ?? 'Settlement validation failed.',
                    ]);
                }

                // 4. Assign official final invoice number
                $finalNumber = $this->numberingService->nextFinalInvoiceNumber($businessId, $shop);
                $invoice->update([
                    'invoice_number' => $finalNumber,
                    'invoice_barcode' => $finalNumber,
                ]);

                // 5. Deduct stock, batches & COGS (G061)
                $this->stockPostingService->postInvoiceInventory(
                    $invoice,
                    $actor,
                    "chk-stk-{$idempotencyKey}",
                );

                // 6. Post confirmed payment if incoming money > 0 (G062)
                $payment = null;
                if (! empty($rawTenders) && bccomp((string) $preview['amounts']['net_money_retained'], '0.00', 2) > 0) {
                    $finalValidatedPayment = $this->paymentService->validateAndCalculate(
                        $businessId,
                        $shop,
                        (string) $preview['amounts']['net_money_retained'],
                        $rawTenders,
                        $actor,
                    );
                    // Override allocated_to_invoice_amount to M (C and E are allocated in step 7)
                    $finalValidatedPayment['calculation']['allocated_to_invoice_amount'] = $preview['amounts']['payment_allocated_to_invoice'];
                    $finalValidatedPayment['calculation']['remaining_unpaid_amount'] = $preview['amounts']['new_invoice_outstanding'];
                    $finalValidatedPayment['calculation']['electronic_excess_amount'] = '0.00';

                    $payment = $this->paymentService->postConfirmedPaymentForInvoice(
                        $invoice,
                        $finalValidatedPayment,
                        $actor,
                        "chk-pay-{$idempotencyKey}",
                        $payload['payment_notes'] ?? null,
                    );
                }

                // 7. Execute customer account settlement, obligations, collections, advances & snapshot (G063)
                $settlementRes = $this->customerSettlementService->settleForCheckout(
                    $invoice,
                    $customer,
                    $shop,
                    $payment,
                    $settlementInput,
                    $tenderInputsForPreview,
                    $actor,
                    $idempotencyKey,
                    $allowCreditOverride,
                );

                // 8. Mark invoice posted & derive payment_status
                $now = now();
                $invoice->update([
                    'document_status' => 'posted',
                    'payment_status' => $settlementRes['payment_status'],
                    'paid_amount' => $settlementRes['paid_amount'],
                    'due_amount' => $settlementRes['due_amount'],
                    'due_date' => $settlementRes['due_date'],
                    'settlement_summary_json' => $preview['amounts'],
                    'posted_by' => $actor->id,
                    'posted_at' => $now,
                    'idempotency_key' => $idempotencyKey,
                    'updated_by' => $actor->id,
                ]);

                SaleInvoiceAuditLog::create([
                    'business_id' => $businessId,
                    'sale_invoice_id' => $invoice->id,
                    'event' => 'invoice_posted',
                    'previous_status' => 'validated_draft',
                    'new_status' => 'posted',
                    'payload_json' => [
                        'invoice_number' => $finalNumber,
                        'payment_reference' => $payment?->payment_reference,
                        'payment_status' => $settlementRes['payment_status'],
                        'paid_amount' => $settlementRes['paid_amount'],
                        'due_amount' => $settlementRes['due_amount'],
                    ],
                    'actor_id' => $actor->id,
                    'created_at' => $now,
                ]);

                // 8. Clear POS session draft if workspace_key provided
                if (! empty($payload['workspace_key'])) {
                    PosDraft::query()
                        ->where('business_id', $businessId)
                        ->where('workspace_key', (string) $payload['workspace_key'])
                        ->delete();
                }

                return [
                    'status' => 'posted',
                    'idempotent_replay' => false,
                    'invoice' => $invoice->fresh(['lines', 'stockAllocations', 'batchAllocations', 'salePayments.tenders', 'salePayments.allocations']),
                    'payment' => $payment,
                ];
            });
        } catch (\Throwable $e) {
            if (! empty($payload['record_recovery_on_failure']) && $validatedPaymentForRecovery !== null) {
                $this->paymentService->recordExternalRecoveryPayment(
                    $businessId,
                    $shop,
                    null,
                    ! empty($payload['customer_id']) ? (int) $payload['customer_id'] : null,
                    $actor,
                    $validatedPaymentForRecovery,
                    $idempotencyKey,
                    $e->getMessage(),
                );
            }
            throw $e;
        }
    }
}
