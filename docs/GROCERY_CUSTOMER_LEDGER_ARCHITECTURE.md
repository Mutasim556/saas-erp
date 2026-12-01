# Grocery Customer Ledger Architecture (G050)

## 1. Authoritative Ledger Query
- `CustomerLedgerQueryService` derives directly from G048 `CustomerAccountEntry`, `CustomerReceivableObligation`, `CustomerAdvanceCredit`, and `CustomerAccountProjection`.
- Deterministic ordering (`effective_date ASC, id ASC`) with `Asia/Dhaka` date boundaries.
- Balance brought forward is computed from all posted entries strictly before `start_date`; running balances are computed across the full period before display filters or pagination are applied.

## 2. Due Aging & Reconciliation
- `calculateDueAging()` buckets unpaid `CustomerReceivableObligation` records into `not_due`, `due_today`, `overdue_1_7`, `overdue_8_30`, `overdue_31_60`, `overdue_61_90`, `overdue_91_plus`, and `unknown_due_date`.
- `CustomerAccountReconciliationService::reconcile()` performs read-only verification across `CustomerAccountEntry`, `CustomerAccountProjection`, `CustomerReceivableObligation`, and `CustomerAdvanceCredit`.
