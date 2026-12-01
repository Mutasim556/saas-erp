# Grocery Supplier Ledger & Financial Statement Architecture (G043)

## 1. Overview
G043 provides a read-only, auditable Supplier Ledger and Financial Statement system derived from authoritative posted supplier financial sources (G036 opening balances, G040/G041 posted purchase invoices, G042 posted supplier payments and reversals).

## 2. Permanent Ledger Rules
1. Supplier ledgers derive from immutable posted financial transactions.
2. Running balances must include all applicable preceding financial movements.
3. Filtering transactions must not silently distort complete account balances.
4. Original opening balance and statement balance brought forward remain distinct.
5. Gross outstanding obligations and net supplier account positions remain separate.
6. Advance application must not duplicate financial movements.
7. Draft transactions must not affect posted supplier statements.
8. Historical financial reports must use appropriate date and posting cutoff semantics.
9. Original transactions and compensating reversals remain traceable.
10. Uninitialized financial history must not be presented as confirmed zero.
11. Read-only financial reporting must not alter supplier accounts or inventory.
12. Future purchase return credits must derive from actual authorized financial settlements.
