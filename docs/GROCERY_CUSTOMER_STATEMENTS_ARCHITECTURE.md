# Grocery Customer Statements Architecture (G052)

- `CustomerStatementService` reuses `CustomerLedgerQueryService`, `CustomerAccountProjection`, `CustomerReceivableObligation`, `CustomerAdvanceCredit`, and `CustomerCreditPolicyResolver`.
- Supports `account_statement`, `outstanding_receivables`, `advance_statement`, and `due_aging` with `Asia/Dhaka` date boundaries, `bcmath` (scale 6) arithmetic, A4 print (`window.print()`), UTF-8 CSV, and XLSX exports (with formula-injection protection).
- Note: Server-side PDF binary generation requires installing a PDF package (e.g. `barryvdh/laravel-dompdf`); A4 browser print-to-PDF is supported out of the box.
