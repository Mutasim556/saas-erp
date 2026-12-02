# Grocery Customer Due Collection Architecture (G051)

- `CustomerCollectionService` (`bcmath` scale 6, `CDC-000001` via `lockForUpdate()`) atomically posts `FinancialAccountTransaction` inflows, settles `CustomerReceivableObligation`s (manual or oldest-first), consumes/creates `CustomerAdvanceCredit`, records `CustomerAccountEntry`, and updates `CustomerAccountProjection`.
- Advance applications do not create cash/bank movements.
- Credit-suspended customers can still settle dues without automatically reinstating credit.
