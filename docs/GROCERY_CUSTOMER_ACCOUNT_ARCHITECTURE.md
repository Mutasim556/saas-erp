# Grocery Customer Account Architecture (G048)

- **Authoritative Service:** `CustomerAccountService` (`bcmath` scale 6).
- **Tables:** `grocery_customer_account_entries` (immutable ledger), `grocery_customer_receivable_obligations`, `grocery_customer_advance_credits`, `grocery_customer_account_projections`.
- **Integration:** Foundation for `G049` (Credit Limits), `G050` (Customer Ledger), `G051` (Due Collection), `G052` (Statements), and Phase 06 POS sales.
