# Grocery Central Inventory Service Architecture (G026)

## 1. Sole Authorized Writer
- `InventoryService` is the sole application-level writer of `grocery_stock_movements` and `grocery_stock_balances`.
- Accepts typed `StockMovementCommand` DTOs and derives movement direction from `StockMovementType`.

## 2. Atomicity, Locking & Idempotency
- Every posting runs inside `DB::transaction()` with `lockForUpdate()` on `grocery_stock_balances` (and deterministic `(business_id, warehouse_id, variant_id)` lock ordering for `postMovementGroup()`).
- Enforces mandatory negative stock protection (`InsufficientStockException`) and payload-fingerprinted idempotency (`InventoryIdempotencyConflictException`).
- `reverseMovement()` creates compensating movements (`reversal_of_id`) without mutating the original ledger row.
