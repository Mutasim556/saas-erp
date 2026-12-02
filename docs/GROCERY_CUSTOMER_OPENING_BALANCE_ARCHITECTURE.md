# Grocery Customer Opening Balance Architecture (G048)

## 1. Signed Financial Convention
- **Positive `net_position`:** Customer owes the business (receivable).
- **Negative `net_position`:** Business owes the customer / holds customer advance credit.
- **Zero `net_position`:** No net balance.
- `is_initialized = false` in `grocery_customer_account_projections` distinguishes uninitialized accounts from `confirmed_zero`.

## 2. Opening Balance Lifecycle & Recognition Boundaries
- `COB-000001` concurrency-safe numbering (`lockForUpdate()`).
- Lifecycle: `draft` -> `posted` | `cancelled`, and `posted` -> `reversed` (via compensating entry only when unconsumed).
- Opening balances represent historical migration only: they never create stock movements, sales revenue, COGS, or current-period cash/bank transactions.
- Walk-in customers are blocked from opening balances.
