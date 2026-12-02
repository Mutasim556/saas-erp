# Grocery POS Checkout Architecture (G059–G064)

## 1. Non-Posting Drafts vs. Atomic Posting
- **Drafts (`G059`):** Stored with `document_status = draft`, unique sequential reference (`SAL-XXXXXX`), and snapshot-ready line attributes (`variant_id`, `variant_unit_id`, `quantity`, `base_quantity`, `unit_price`, `line_discount_*`, `tax_*`). Zero inventory or ledger effect.
- **Atomic Checkout (`G060`):** Executed inside a single `DB::transaction()` with:
  1. **Idempotency Guard:** Unique `idempotency_key` per checkout attempt to prevent duplicate double-posting on retries or concurrent clicks.
  2. **Pessimistic Locking (`lockForUpdate`):** Lock target `StockBalance`, `BatchStockBalance` (FEFO), `CustomerAccountProjection`, `CustomerReceivableObligation`, `CustomerAdvanceCredit`, and `FinancialAccount` rows.
  3. **Authoritative Revalidation:**
     - Recompute line prices (`CustomerGroupPricingService`), unit conversions (`UnitConversionService`), line discounts, deterministic invoice-discount allocation, and taxes (`bcmath` scale 6).
     - Verify eligible warehouse stock (`on_hand - blocked/expired batches >= requested_base_qty`) — enforcing G033 stock protection.
     - Verify G049 credit capacity for any `new_invoice_due > 0`, blocking unauthorized credit and Walk-in credit sales.
     - Verify `advance_applied <= available_advance`.
  4. **Linked Domain Writes:**
     - Persist finalized `SaleInvoice` & `SaleInvoiceLine` snapshots (including `cost_of_goods_sold` from FIFO/weighted cost layers).
     - Deduct `StockBalance` & `BatchStockBalance` and append immutable `StockMovement` + `InventoryValuationMovement` entries.
     - Record confirmed incoming `FinancialAccountTransaction`s **once** per actual tender.
     - Create `CustomerReceivableObligation` if `new_invoice_due > 0`.
     - If `previous_due_collection > 0` or `advance_applied_to_previous > 0`, invoke `CustomerCollectionService` to create a linked `CustomerCollection` and `CustomerCollectionAllocation`s.
     - If `advance_applied_to_current > 0`, consume `CustomerAdvanceCredit` without creating cash/bank movement.
     - Update `CustomerAccountProjection` and audit logs.
  5. **Full Rollback on Failure:** Any stock, credit, advance, or financial validation failure rolls back the entire transaction cleanly.

## 2. Deterministic Invoice Discount & Tax Allocation (`G058`)
- Product-level discounts apply first (`gross_line - line_discount = after_line_discount`).
- Invoice-level discount is allocated proportionally across eligible lines by `after_line_discount` weight, adjusting the final eligible line by any remainder cent/paisa so `sum(allocated_invoice_discounts) === invoice_discount` exactly.
- Allocated net line amounts are preserved permanently on posted invoice lines for `G064` Sales Returns and margin reporting.

## 3. Sales Invoice Document Foundation (`G060`)
- `grocery_sale_invoices`, `grocery_sale_invoice_lines`, `grocery_sale_invoice_number_settings`, `grocery_sale_invoice_sequences`, and `grocery_sale_invoice_audit_logs` are implemented with `DFT-XXXXXX` draft references, configurable `INV-...` final sequence rules, optimistic `version` locking, and immutable line snapshots.
- `SalesInvoiceService::attemptFinalPosting()` enforces the G060 safety boundary (`422`) until atomic posting (`G061–G063`) is implemented.

## 4. Atomic Sales Stock, Batch & Cost Allocation (`G061`)
- `SalesInventoryService`, `SalesStockAllocationService`, `SalesCostAllocationService`, and `SalesStockPostingService` execute warehouse-specific stock deduction, FEFO/FIFO physical batch allocation (`grocery_sale_invoice_batch_allocations`), and MWA/FIFO COGS allocation (`grocery_sale_invoice_cost_allocations`) inside the outer checkout `DB::transaction()` with deterministic lock ordering, bounded deadlock retry, idempotency, and full rollback.

## 5. Atomic Fully-Paid POS Checkout (`G062`)
- `PosCheckoutService::checkout()` coordinates `SalesInvoiceService` (`G060`), `SalesInvoiceNumberingService` (`INV-XXXXXX`), `SalesStockPostingService` (`G061`), and `SalesPaymentService` (`G062` `PAY-XXXXXX`, `FinancialAccountTransaction`s, `SalePaymentAllocation`) inside a single `DB::transaction()` with idempotency replay and external recovery support. Due sales and advance adjustments remain deferred to `G063`.
