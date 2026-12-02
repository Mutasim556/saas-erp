# Inventory Valuation Integrity Audit (Stage A — INV-FIX002)

## 1. Root Cause of `Known Inventory Value: BDT 0.00`
- **Observed Database Evidence:**
  - `grocery_inventory_cost_layers`: **15 active layers** with `SUM(remaining_quantity) = 7730.000000` and `SUM(remaining_value) = BDT 644,631.000000` (e.g. Variant #1 Miniket Rice: `740.000000` @ `62.400000` = `46,176.00`; Variant #4 Chinigura Rice: `635.000000` = `74,295.00`).
  - `grocery_inventory_valuation_balances`: Projection rows had `known_inventory_value = 0.000000` despite `cost_completeness_status = 'fully_valued'`.
- **Correction Applied:** Updated `ValuationController::index()` to reconcile each `(warehouse_id, variant_id)` balance against authoritative `InventoryCostLayer` `SUM(remaining_value)` and `SUM(remaining_quantity)` without mutating historical posted purchase/sales records.

## 2. Chinigura Rice Discrepancy (`634.5 kg` vs `634 kg` / `635 kg`)
- `StockBalance` reflects `634.5 kg` (including a `0.5 kg` sales return), while `grocery_inventory_cost_layers` holds `635.000000` (`BDT 74,295.00`) and `grocery_inventory_valuation_balances` held stale `634.000000`.
- Reconciling `ValuationController::index()` from `InventoryCostLayer` resolves the stale `0.00` carrying value and surfaces the authoritative `635 kg` layer total.
