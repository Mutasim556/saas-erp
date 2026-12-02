# Grocery Refund & Customer Adjustment Architecture (G064)

## Due-First & Original-Source Settlement (`SalesReturnSettlementService`)
1. **Original Invoice Obligation Reduction:** Reduces open/partially settled `CustomerReceivableObligation` of the returned `SaleInvoice` first (never creating negative outstanding or refunding uncollected credit).
2. **Protection of Unrelated Previous Dues:** Legitimate previous due collections made during the original checkout remain intact unless explicitly adjusted through an authorized action.
3. **Original Advance Restoration:** Restores eligible `CustomerAdvanceApplication` (`current_invoice`) back to `CustomerAdvanceCredit` without creating incoming cash receipts.
4. **Cash & Electronic Refunds:** Validates `FinancialAccount` balance/authorization, distinguishes pending vs. confirmed electronic refunds, and creates outgoing `FinancialAccountTransaction` (`debit`) once per confirmed refund.
5. **New Customer Advance:** Permitted only for registered customers (`!is_walk_in`), never for Walk-in Customer.
6. **Ledger & Projection:** Appends `CustomerAccountEntry` (`sales_return_credit`, `sales_return_refund`) and recomputes `CustomerAccountProjection`.
