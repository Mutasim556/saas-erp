# Grocery POS Advance Application Architecture (G063)

## Existing Advance Consumption (`U + V`)
- Locks customer `CustomerAdvanceCredit` rows (`status in ['available', 'partially_used']`) in FIFO order (`orderBy('id')->lockForUpdate()`).
- Allocates `U` (`current_invoice`) first, then `V` (`previous_obligation`).
- Persists immutable `CustomerAdvanceApplication` audit records linking `customer_advance_credit_id` -> `sale_invoice_id` with `application_target`, `applied_amount`, `source_reference_snapshot`, `target_reference_snapshot`, `applied_at`, and `actor_id`.
- Updates each `CustomerAdvanceCredit::remaining_amount` and transitions `status` to `partially_used` or `exhausted`.
- Never creates cash/bank receipts (`FinancialAccountTransaction`) for `U` or `V`.

## New Advance Creation (`E`)
- Available only to registered customers (`!is_walk_in`) when `excess_resolution === 'create_advance'`.
- Creates a new `CustomerAdvanceCredit` (`status = available`) and a `SalePaymentAllocation` (`allocation_target = advance_credit`) plus a credit `CustomerAccountEntry` (`advance_credit_created`).
- Electronic overpayment without `create_advance` is rejected (`422`); walk-in cash excess returns physical cash change (`cash_change_amount`).
