<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\CustomerAccountEntry;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SalesReturn;

class SalesReturnExchangeService
{
    public const SCALE = 6;

    public function __construct(
        protected SalesReturnService $salesReturnService,
        protected SalesInvoiceService $invoiceService,
        protected PosCheckoutService $checkoutService,
    ) {}

    /**
     * Atomically execute a Product Exchange:
     * 1. Post Sales Return (resolving original invoice due first if any, reserving remaining credit as exchange_credit).
     * 2. Post Replacement SaleInvoice via PosCheckoutService (applying exchange credit cleanly).
     *
     * @param  array<string, mixed>  $returnPayload
     * @param  array<string, mixed>  $replacementPayload
     * @return array<string, mixed>
     */
    public function processExchange(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        User $actor,
        array $returnPayload,
        array $replacementPayload,
        bool $allowCrossShop = false,
        bool $allowTierOverride = false,
        bool $allowPriceOverride = false,
    ): array {
        $idempotencyKey = trim((string) ($returnPayload['idempotency_key'] ?? '')) ?: Str::uuid()->toString();

        return DB::transaction(function () use (
            $businessId,
            $shop,
            $warehouse,
            $actor,
            $returnPayload,
            $replacementPayload,
            $allowCrossShop,
            $allowTierOverride,
            $allowPriceOverride,
            $idempotencyKey,
        ) {
            // 1. Preview / compute return entitlement first
            $origInvoice = SaleInvoice::query()
                ->where('business_id', $businessId)
                ->lockForUpdate()
                ->findOrFail((int) $returnPayload['sale_invoice_id']);

            $calcService = app(SalesReturnCalculationService::class);
            $calc = $calcService->calculate($origInvoice, $returnPayload['lines'] ?? [], false);
            $entitlement = (string) $calc['totals']['total_return_entitlement'];

            // Resolve original invoice obligation before determining exchange credit
            $origObligation = CustomerReceivableObligation::query()
                ->where('business_id', $businessId)
                ->where('source_type', SaleInvoice::class)
                ->where('source_id', $origInvoice->id)
                ->first();
            $origDue = $origObligation ? number_format((float) $origObligation->remaining_amount, 2, '.', '') : '0.00';
            $dueReduction = bccomp($entitlement, $origDue, 2) >= 0 ? $origDue : $entitlement;
            $availableExchangeCredit = bcsub($entitlement, $dueReduction, 2);

            // 2. Price & validate replacement draft invoice first (no stock mutation yet)
            $repDraft = $this->invoiceService->createDraftFromPos(
                $businessId,
                $shop,
                $warehouse,
                $actor,
                array_merge($replacementPayload, [
                    'customer_id' => $origInvoice->customer_id,
                    'idempotency_key' => "exch-draft-{$idempotencyKey}",
                ]),
                $allowTierOverride,
                $allowPriceOverride,
            );
            $repDraft = $this->invoiceService->validateDraft($repDraft, $actor);
            $repTotal = number_format((float) $repDraft->final_total, 2, '.', '');

            // Determine exchange credit applied vs remaining credit
            $exchangeCreditApplied = bccomp($availableExchangeCredit, $repTotal, 2) >= 0
                ? $repTotal
                : $availableExchangeCredit;
            $remainingCreditAfterExchange = bcsub($availableExchangeCredit, $exchangeCreditApplied, 2);
            $additionalRequired = bccomp($repTotal, $exchangeCreditApplied, 2) > 0
                ? bcsub($repTotal, $exchangeCreditApplied, 2)
                : '0.00';

            // 3. Post SalesReturn reserving $exchangeCreditApplied as exchange_credit and any leftover via settlement/refunds
            $retSettlement = is_array($returnPayload['settlement'] ?? null) ? $returnPayload['settlement'] : [];
            $retSettlement['exchange_credit_amount'] = $exchangeCreditApplied;

            if (bccomp($remainingCreditAfterExchange, '0.00', 2) > 0 && empty($retSettlement['refunds']) && empty($retSettlement['new_advance_amount'])) {
                if (! $origInvoice->customer->is_walk_in) {
                    $retSettlement['new_advance_amount'] = $remainingCreditAfterExchange;
                } else {
                    throw ValidationException::withMessages([
                        'settlement' => "Remaining exchange credit of BDT {$remainingCreditAfterExchange} must be refunded to Walk-in Customer.",
                    ]);
                }
            }

            $returnResult = $this->salesReturnService->postReturn(
                $businessId,
                $shop,
                $warehouse,
                $actor,
                array_merge($returnPayload, [
                    'idempotency_key' => "exch-ret-{$idempotencyKey}",
                    'settlement' => $retSettlement,
                ]),
                $allowCrossShop,
                false,
            );

            /** @var SalesReturn $salesReturn */
            $salesReturn = $returnResult['sales_return'];

            // 4. Create temporary CustomerAdvanceCredit for $exchangeCreditApplied if registered, OR apply directly via settlement
            // We pass replacement checkout with `sale_invoice_id = $repDraft->id` and deduct $exchangeCreditApplied from required tenders:
            $repPayload = array_merge($replacementPayload, [
                'idempotency_key' => "exch-sale-{$idempotencyKey}",
                'sale_invoice_id' => $repDraft->id,
                'expected_version' => $repDraft->version,
                'customer_id' => $origInvoice->customer_id,
            ]);

            $repSettlement = is_array($replacementPayload['settlement'] ?? null) ? $replacementPayload['settlement'] : [];
            $repSettlement['exchange_credit_applied'] = $exchangeCreditApplied;

            $repPayload = array_merge($replacementPayload, [
                'idempotency_key' => "exch-sale-{$idempotencyKey}",
                'sale_invoice_id' => $repDraft->id,
                'expected_version' => $repDraft->version,
                'customer_id' => $origInvoice->customer_id,
                'settlement' => $repSettlement,
            ]);

            $checkoutResult = $this->checkoutService->checkout(
                $businessId,
                $shop,
                $warehouse,
                $actor,
                $repPayload,
                $allowTierOverride,
                $allowPriceOverride,
            );

            /** @var SaleInvoice $replacementInvoice */
            $replacementInvoice = $checkoutResult['invoice'];
            $salesReturn->update(['exchange_sale_invoice_id' => $replacementInvoice->id]);

            return [
                'status' => 'posted',
                'sales_return' => $salesReturn->fresh(['lines', 'refunds', 'exchangeSaleInvoice']),
                'replacement_invoice' => $replacementInvoice,
                'exchange_credit_applied' => $exchangeCreditApplied,
                'remaining_credit_after_exchange' => $remainingCreditAfterExchange,
                'additional_payment_required' => $additionalRequired,
            ];
        });
    }
}
