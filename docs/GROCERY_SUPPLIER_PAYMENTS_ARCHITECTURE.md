# Grocery Supplier Payments, Advance Payments & Due Settlement Architecture (G042)

## 1. Overview
G042 implements complete supplier payment management, invoice-wise & multi-invoice settlement, advance payments, advance application, configurable payment methods, mixed tenders, financial account balance protection, atomic posting, idempotency, and authorized reversals.

## 2. Permanent Financial Rules
1. Supplier payment amounts must derive from actual authorized financial transactions.
2. Supplier obligations and payment allocations remain independently traceable.
3. Payment methods and source financial accounts remain distinct.
4. Gross obligations, unapplied advances, and net supplier positions remain separate.
5. Advance application must not duplicate cash movements or supplier account deductions.
6. Posted supplier payments remain immutable.
7. Mandatory financial effects must commit atomically.
8. Duplicate payment posting must never duplicate money movements.
9. Unknown financial account balances must not be represented as available funds.
10. Payment arrangement does not prove payment completion.
11. Supplier settlement must not alter historical acquisition costs.
12. Actual supplier payments and refunds must remain distinguishable from bookkeeping corrections.
