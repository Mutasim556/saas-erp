# Grocery Payment Confirmation & External Recovery (G062)

## Confirmation States
- `cash`: Immediately confirmed (`cash_immediate`).
- `mobile_banking` / `bank` / `card`: When `requires_confirmation` or `requires_clearance` is enabled, tenders require explicit `manual_verified` confirmation before counting toward `total_electronic_confirmed` or `net_total_retained`.
- Pending/unconfirmed tenders are rejected if submitted to `POST /grocery/pos/checkout`.

## External Payment Recovery
- When an electronic payment is already confirmed (`is_confirmed = true`) and `record_recovery_on_failure = true`, if local checkout fails (e.g., stock shortage), `PosCheckoutService` rolls back local invoice/stock mutations and records a `posting_status = 'recovery_needed'` `SalePayment` + `FinancialAccountTransaction` in an isolated transaction so the confirmed external receipt is preserved for retry/reconciliation without double-charging.
