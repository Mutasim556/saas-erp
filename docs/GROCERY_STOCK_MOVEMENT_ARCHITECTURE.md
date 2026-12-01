# Grocery Stock Movement Architecture (G024)

## 1. Perpetual & Immutable Inventory Ledger
- `grocery_stock_movements` is an append-only ledger (`CREATED_AT` only; `StockMovement` throws `LogicException` on `updating` or `deleting`).
- Every movement references an inventory-bearing `variant_id`, an authorized `warehouse_id`, `movement_type` (`StockMovementType` enum), `direction` (`in` | `out`), and a business-scoped unique `idempotency_key`.

## 2. Exact Quantity & Conversion Snapshots
- Stores `quantity`, `unit_id`, `conversion_numerator`, `conversion_denominator`, `base_unit_id`, and `base_quantity` using `DECIMAL(18,6)` / `DECIMAL(24,8)` so historical movements remain accurate even if unit configurations change later.
