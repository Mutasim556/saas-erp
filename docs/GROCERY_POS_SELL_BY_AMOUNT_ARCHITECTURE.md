# Grocery POS Sell-by-Amount Architecture (G056)

## 1. Eligibility Rules
- Enabled **only** for active `loose` products whose selected sales unit allows decimal quantities (`allow_decimal = true`) and has an active positive selling price (`resolved_price > 0`).
- Permanently disabled for `packaged` products, integer/count-only units, and unpriced items.

## 2. Downward Rounding & Half-Up Paisa Policy
Handled server-side in `PosSalesUnitService::calculateByAmount()` (`POST /grocery/pos/units/calculate-by-amount`):
1. `calculated_quantity = requested_amount / resolved_price` (`bcmath` scale 12).
2. `rounded_quantity` is rounded **down** to the unit's permitted `decimal_precision` increment (e.g., `0.001 kg = 1 gram`), ensuring the pre-discount line total never exceeds the customer's requested budget.
3. `actual_amount = round(rounded_quantity * resolved_price, 2, PHP_ROUND_HALF_UP)`.
4. `rounding_difference = requested_amount - actual_amount`.

- *Verified Example:* `BDT 100` of rice at `BDT 75/kg` (`precision = 3`) → `1.333 kg`, `actual_amount = BDT 99.98`, `rounding_difference = BDT 0.02`.
- Cashiers can edit the resulting quantity in [POSSalesUnitDialog.tsx](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/POSSalesUnitDialog.tsx) to match actual scale weight before adding to the draft cart.
