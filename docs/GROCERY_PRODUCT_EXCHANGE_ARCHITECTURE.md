# Grocery Product Exchange Architecture (G064)

## Linked Return + Replacement Sale (`SalesReturnExchangeService`)
Executes inside one `DB::transaction()`:
1. Calculates return entitlement and resolves original invoice receivable due first (`dueReduction`).
2. Creates and validates the replacement `SaleInvoice` draft using current authorized selling prices (`SalesInvoiceService`).
3. Computes `exchangeCreditApplied = min(availableExchangeCredit, replacementTotal)`:
   - Credit < Replacement: customer pays the remaining difference or uses G063 credit-checked due.
   - Credit > Replacement: leftover credit is refunded or credited as customer advance.
   - Credit === Replacement: `0.00` additional money required.
4. Posts `SalesReturn` reserving `exchange_credit_applied_amount`, then posts replacement `SaleInvoice` via `PosCheckoutService` (passing `exchange_credit_applied` in `POSSettlementPreviewService`) and links `exchange_sale_invoice_id`.
