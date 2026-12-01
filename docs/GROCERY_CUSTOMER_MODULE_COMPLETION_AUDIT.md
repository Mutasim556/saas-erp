# Grocery Customer Module Completion Audit (Phase 05)

1. **Navigation:** `Customer List`, `New Customer`, `Customer Groups`, `Opening Balance`, `Credit Limits`, `Customer Ledger`, and `Customer Statements` are enabled and routed. `Due Collection` (G051) remains disabled (`Soon`) until implemented.
2. **Financial Integrity:** All balances derive from `CustomerAccountEntry`, `CustomerReceivableObligation`, `CustomerAdvanceCredit`, and `CustomerAccountProjection` using `bcmath` scale 6.
3. **Tenancy & Security:** All endpoints enforce `business_id` scoping and `CustomerPolicy` / `CustomerOpeningBalancePolicy` / `CustomerCreditPolicyPolicy`.
