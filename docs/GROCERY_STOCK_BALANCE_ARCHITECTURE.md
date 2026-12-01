# Grocery Stock Balance Architecture (G025)

## 1. Purpose & Relationship to Movement Ledger
- `grocery_stock_balances` is a materialized projection of `grocery_stock_movements`, maintaining one row per `(business_id, variant_id, warehouse_id)` (`gsb_biz_var_wh_unique`).
- Quantities are stored in the variant's authoritative `base_unit_id` using `DECIMAL(18,6)`.

## 2. Lazy Initialization & Read-Only Services
- Balances are lazily initialized on the first posted movement (G026).
- `StockBalanceQueryService` provides read-only warehouse, shop, and business aggregations without double-counting.
- `StockBalanceReconciliationService` compares `SUM(in) - SUM(out)` from `grocery_stock_movements` against `quantity_on_hand` without mutating data.
