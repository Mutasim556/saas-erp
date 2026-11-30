# Warehouse Architecture

## 1. Overview
Warehouse and stock location management lives inside `Modules/Business` (`Warehouse`, `WarehouseType`, `WarehouseStatus`, `CreateWarehouseAction`, `WarehouseContextService`, `WarehousePolicy`, `WarehouseController`).

## 2. Ownership & Types
- **Shop Warehouse:** `business_id` + `shop_id` (same business).
- **Independent Warehouse:** `business_id` + `shop_id = null` (central godown, cold storage, etc.).
- **Sellability:** `quarantine` and `damaged_stock` are automatically non-sellable (`is_sellable = false`) and cannot be shop defaults.

## 3. Default Warehouse & Future Inventory Rules
- First active, sellable shop warehouse becomes `is_default = true` automatically.
- Product catalog is business-level; inventory quantities will be warehouse-level (no quantity columns on `warehouses`).
- `CreateWarehouseAction` provides the central integration point for future subscription warehouse quotas.
