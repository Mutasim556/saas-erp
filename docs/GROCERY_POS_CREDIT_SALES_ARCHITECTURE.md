# Grocery POS Credit Sales Architecture (G063)

## Credit Eligibility & Controls
Before posting any sale where `New Invoice Outstanding > 0` (`S - U - M > 0`):
1. **Walk-in Protection:** `Customer::is_walk_in === true` is unconditionally blocked from credit sales (`422`).
2. **Account Initialization Guard:** Registered customers must have `CustomerAccountProjection::is_initialized === true`.
3. **Authoritative Policy & Exposure Check:** Reuses `CustomerCreditValidationService::validate()` and `CustomerCreditPolicyResolver::resolve()`:
   - Checks `authorization_status === 'approved'` (blocks `suspended`, `revoked`, `rejected`, `not_requested`, `requested`, `pending_approval`).
   - Enforces `credit_limit` against projected gross exposure (`D - V - C + (S - U - M)`).
   - Enforces `overdue_policy` (`block`, `warn`, `allow`) with `grace_period_days`.
4. **Due Date Resolution:** Supports `custom_due_date` or `credit_term_days` (`0`, `7`, `15`, `30`), defaulting to the resolved policy's `credit_period_days`.

## Posted Credit Artifacts
- `SaleInvoice`: stores `paid_amount = M + U`, `due_amount = S - U - M`, `due_date`, `payment_status` (`paid` | `partially_paid` | `unpaid`), and `settlement_summary_json`.
- `CustomerReceivableObligation`: created with `source_type = SaleInvoice::class`, `source_id = invoice.id`, `original_amount = S`, `remaining_amount = S - U - M`, `status = open | partially_settled`.
