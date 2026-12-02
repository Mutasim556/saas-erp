# Grocery POS Discount Policy, Permissions & Approval Architecture (G058)

## 1. Policy & Rules (`SalesDiscountPolicyService`)
- **`grocery_sales_discount_policies`**: Shop-level policy overrides business-level policy, falling back to standard defaults (`max_cashier_product_pct = 5%`, `max_cashier_invoice_pct = 5%`, `max_combined_pct = 15%`, `minimum_price_enforcement = strict`).
- **`grocery_sales_discount_rules`**: Supports `product`, `variant`, `category`, and `customer_group` scopes with `is_excluded_from_product_discount`, `is_excluded_from_invoice_discount`, `max_discount_pct`, `max_discount_fixed`, `retail_allowed`, `wholesale_allowed`, and effective date windows.
- **`grocery_sales_discount_reasons`**: Configurable bilingual reasons (`label` / `label_bn`) with `requires_note` enforcement (e.g., `Other`).

## 2. Role Limits & Combined Discount Protection
- Ordinary cashiers (`BusinessRole::Member`) are bounded by `max_cashier_product_pct`, `max_cashier_invoice_pct`, and `max_combined_pct` (measuring total reduction from `original_unit_price × quantity` down to `final_line_amount`).
- `Owner` (`Gate::allows('create', Product::class)`) may exceed cashier limits and approve discount requests.

## 3. Authenticated Approval Binding (`grocery_pos_discount_approvals`)
- `POST /grocery/pos/discounts/approve` creates an authenticated `PosDiscountApproval` record bound to a SHA-256 `payload_hash` of the exact variant/quantity/price/customer/discount values.
- Any material change (e.g., quantity `5 -> 6`, unit price change, customer switch) automatically fails `hash_equals` and requires fresh approval.
- Final discounted amounts are also checked against `minimum_selling_price` without exposing confidential acquisition costs to cashiers.
