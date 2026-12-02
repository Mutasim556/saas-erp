# Grocery POS Cart Architecture (G055)

## 1. Authoritative State & Shared Components
- [usePOSCart.ts](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/usePOSCart.ts): Single authoritative draft cart hook managing line identities, merge policy, cumulative variant base-unit demand, quantity/precision validation, undo-remove buffer, customer-switch price review, and debounced draft persistence.
- [PosCartPanel.tsx](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/PosCartPanel.tsx): Active row highlighting (`border-l-4 border-l-emerald-500`), direct quantity input, inline sales unit switcher, line notes, draft invoice notes, Clear Cart confirmation dialog, and UI011 gradient **Draft Advisory Subtotal** footer.
- [POSCustomerFinancialModal.tsx](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/POSCustomerFinancialModal.tsx): Reuses `FinancialWorkspaceDialog` to display Open Dues, Collections, Ledger, and Profile inside POS without losing cart state.

## 2. Line Identity & Merge Policy
- Every draft line has a unique `draft_line_id` and retains `product_id`, `variant_id`, `variant_unit_id`, `numerator`, `denominator`, `unit_conversion_factor`, `base_quantity`, `resolved_price`, `pricing_tier`, `notes`, and `validation_status`.
- Lines merge **only** when `!is_price_overridden`, `(line_discount_type ?? 'none') === 'none'`, `variant_id`, `variant_unit_id`, `conversion_factor`, `resolved_price`, `pricing_tier`, and `validation_status !== 'price_changed'` match.

## 3. Quantity Precision, Cumulative Stock & Pricing Rules
- Packaged products (`product_type = packaged`) and integer units (`allow_decimal = false`) reject fractional quantities (`invalid_quantity`). Loose products respect `Unit::$decimal_precision`.
- Base inventory demand is summed across **all** cart lines sharing the same `variant_id` in the active selling warehouse and validated against `StockBalance::quantity_on_hand - restricted BatchStockBalance` (`ExpiryTrackingService` G033).
- Customer switching preserves cart lines and flags `price_changed` for explicit cashier review (`Apply`) rather than silently overwriting prices.
- Zero `StockMovement`, `SaleInvoice`, or `CustomerAccountEntry` records are created during G055.
