# Grocery POS Atomic Checkout Architecture (G063)

## Single-Transaction Orchestration (`PosCheckoutService`)
Inside one `DB::transaction()` with deterministic row locking and `idempotency_key` replay protection:
1. **Idempotency & Draft Validation:** Replays existing posted `SaleInvoice` if `idempotency_key` already succeeded; locks `PosDraft` / `SaleInvoice` and validates items, units, pricing, discounts, and taxes.
2. **Server-Authoritative Settlement Preview:** Computes canonical `(S, D, A, U, V, C, M, E)` and validates credit policy, advance availability, and manual obligation allocations.
3. **Payment Posting (`SalesPaymentService`):** If tenders > 0, validates accounts/references/confirmations, computes cash change, and posts `SalePayment`, `SalePaymentTender`, `SalePaymentAllocation`, and `FinancialAccountTransaction` (once for total `M + C + E`). Allows 0-tender checkout when `U === S` or authorized credit sale (`S - U > 0`).
4. **Stock & Cost Allocation (`SalesStockService`):** Deducts stock and allocates physical batches & acquisition cost layers (`FIFO`/`FEFO`/Weighted Average).
5. **Customer Settlement (`POSCustomerSettlementService`):** Locks `CustomerAccountProjection`, consumes advances (`U + V`), creates linked `CustomerCollection` + `CustomerCollectionAllocation` (`C + V`), creates `CustomerReceivableObligation` (`S - U - M`), creates new `CustomerAdvanceCredit` (`E`), appends `CustomerAccountEntry` rows, updates `CustomerAccountProjection`, and saves immutable `SaleInvoiceSettlementSnapshot`.
6. **Invoice Finalization & Cleanup:** Marks `SaleInvoice` `posted` with `paid_amount`, `due_amount`, `due_date`, `settlement_summary_json`, writes `SaleInvoiceAuditLog`, and clears active `PosDraft`.
