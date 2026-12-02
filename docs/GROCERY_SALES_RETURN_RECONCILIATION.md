# Grocery Sales Return Reconciliation (G064)

## Read-Only Reconciliation Audit (`SalesReturnReconciliationService`)
Verifies the following invariants for every `SalesReturn`:
1. Cumulative posted `return_quantity` across all posted returns per `SaleInvoiceLine` never exceeds original sold `quantity`.
2. Line `conditions` `base_quantity` sum equals line `base_quantity`.
3. Sum of settled/pending `SalesReturnRefund` rows equals `total_return_entitlement`.
4. `SalesReturnCostAllocation` `restored_cost_amount` and `impaired_cost_amount` reconcile exactly with header `restored_cost_total` and `impaired_cost_total`.
5. No orphan return lines or duplicate financial account movements exist.
