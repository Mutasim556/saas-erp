# Grocery Sales Batch Allocation Architecture (G061)

## Physical Selection vs. Accounting Valuation
- Physical batch selection (`SalesStockAllocationService::allocateAndDeductBatches()`) uses **FEFO** (`expiry_date ASC NULLS LAST, batch_id ASC`) or FIFO (`batch_id ASC`), strictly separated from accounting cost valuation (`InventoryValuationService`).
- Excludes expired (`expiry_date < businessToday` in `Asia/Dhaka`), blocked, or quarantined batches.
- Locks `grocery_batch_stock_balances` rows via `lockForUpdate()`, decrements `quantity_on_hand`, and records both `grocery_stock_movement_batch_allocations` and `grocery_sale_invoice_batch_allocations` with immutable `expiry_date_snapshot`, `batch_code_snapshot`, and `manufacturer_lot_snapshot`.
