# Grocery Customer Groups Architecture (G047)

## 1. Dynamic Business-Scoped Groups
- `grocery_customer_groups` stores business-scoped groups (`CGR-000001` via `lockForUpdate()`), approved Lucide icons, theme-compatible colors, `pricing_preference` (`retail` | `wholesale` | `inherit`), `credit_preference` (`none` | `recommended`), `is_default`, `display_order`, and `status` (`active` | `inactive` | `archived`).
- One active default group is enforced per business; inactive/archived groups cannot be default.
- `grocery_customers.customer_group_id` stores the authoritative primary commercial group for deterministic pricing, while `grocery_customer_group_membership_history` records immutable assignment history.

## 2. Deterministic Pricing Resolution
- `CustomerGroupPricingService::resolvePrice()` resolves prices without mutating stock, acquisition costs, or financials:
  1. Explicit tier override (if provided)
  2. Walk-in protection (`retail` only)
  3. Customer-level explicit pricing preference override
  4. Active customer group `pricing_preference`
  5. Business default (`retail`)
  6. Active `ShopVariantPrice` for the resolved tier, falling back to `VariantPrice`
- Validates minimum quantity, active status, and effective dates; returns structured `price_not_configured` or `eligibility_failed` without inventing zero or silent retail fallbacks.

## 3. Credit & Inventory Separation
- Group `credit_preference` (`recommended`) is advisory only; actual credit limits and enforcement belong to `G049`.
- Group changes never alter historical acquisition costs, inventory valuations, or posted purchase/sale records.
