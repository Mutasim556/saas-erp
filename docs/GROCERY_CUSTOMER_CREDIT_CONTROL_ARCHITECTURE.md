# Grocery Customer Credit Control Architecture (G049)

## 1. Policy Hierarchy & Authorization
- `CustomerCreditPolicyResolver` evaluates authorization (`not_requested`, `requested`, `pending_approval`, `approved`, `rejected`, `suspended`, `revoked`) independently of inherited numerical limits.
- Precedence: (1) individual `CustomerCreditPolicy`, (2) active `CustomerGroupCreditPolicy`, (3) `BusinessCreditSetting`, (4) safe deny when authorization or limit is missing/zero.
- Walk-in customers are permanently blocked from credit authorization.

## 2. Exposure & Validation Engine
- `CustomerCreditValidationService` (`bcmath` scale 6, `Asia/Dhaka` dates) computes current exposure from `CustomerReceivableObligation`, available advances from `CustomerAdvanceCredit`, unused limit, utilization %, overdue obligations/grace period, projected exposure, and effective due date (`sale_date + credit_period_days`).
- Read-only preview never mutates stock, receivables, or cash. Future POS checkout (G053–G066) must repeat authoritative validation under database locks.
