# Grocery POS Settlement Reconciliation (G063)

## Cross-Subsystem Invariants
1. **Invoice Balance Invariant:** `paid_amount + due_amount === final_total`, where `paid_amount = M + U` and `due_amount = S - U - M`.
2. **Customer Account Projection Invariant:**
   - `gross_receivables === sum(remaining_amount)` across open/partially settled `CustomerReceivableObligation` rows.
   - `available_advances === sum(remaining_amount)` across available/partially used `CustomerAdvanceCredit` rows.
   - `net_position === gross_receivables - available_advances`.
3. **Ledger Reconciliation Invariant:**
   - `invoice_sale` (`+S`), `invoice_payment` (`-M`), `due_collection` (`-C`), and `advance_credit_created` (`-E`) entries are recorded with unique idempotency keys (`entry-inv-*`, `entry-pay-inv-*`, `entry-col-*`, `entry-adv-*`).
   - Advance consumption (`U`, `V`) reclassifies existing advance credit against obligations without inflating cash revenue or creating duplicate cash receipts.
4. **Revenue Integrity:** Previous due collections (`C`, `V`) and advance applications (`U`) never count as new sales revenue; `SaleInvoice::final_total` remains strictly `S`.
5. **Immutable Auditability:** `SaleInvoiceSettlementSnapshot` and `CustomerAdvanceApplication` preserve exact pre/post balances and references at posting time.
