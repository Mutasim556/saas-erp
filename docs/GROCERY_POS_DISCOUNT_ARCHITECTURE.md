# Grocery POS Product-Level & Invoice-Level Discount Architecture (G058)

## 1. Canonical 10-Step Calculation Sequence
Executed authoritatively on the backend by `SalesDiscountService::evaluateCartDiscounts()` using `bcmath`:
1. Resolve authorized selling price (G057 retail, wholesale, shop override, unit price, or authorized manual override).
2. Calculate gross line subtotal (`quantity × resolved_price`, rounded half-up to 2 decimals).
3. Calculate individual product discount (`none` | `fixed` total-line BDT | `percentage`), rejecting negative values, >2 decimal fixed values, >line gross, or unauthorized `100%` discounts.
4. Calculate `net_before_invoice_discount = gross_line_amount - line_discount_amount`.
5. Sum `net_before_invoice_discount` across non-excluded lines to form `eligible_invoice_discount_base`.
6. Calculate additional invoice discount (`none` | `fixed` BDT | `percentage` of `eligible_invoice_discount_base`).
7. Allocate invoice discount proportionally across eligible lines via `InvoiceDiscountAllocationService`.
8. Calculate `final_line_amount = net_before_invoice_discount - allocated_invoice_discount`.
9. Expose `taxable_amount_base` for G059 tax calculation (no hardcoded tax applied in G058).
10. Sum `final_line_amount` across all lines as `final_before_tax`.

## 2. Retail & Wholesale Integration
- Wholesale selling prices are never double-counted as product discounts.
- Original unit price, manual price override, product discount, and allocated invoice discount remain separately identifiable on every `PosDraftItem` snapshot.

## 3. Customer & Operational Protection
- Previous customer dues and available customer advances are never modified, consumed, or netted by G058 sales discounts.
- All draft discount operations are strictly non-posting (zero stock deduction, invoice posting, or ledger entries).
