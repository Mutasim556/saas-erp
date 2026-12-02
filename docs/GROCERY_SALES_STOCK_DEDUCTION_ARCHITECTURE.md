# Grocery Sales Stock Deduction Architecture (G061)

## Overview
G061 integrates the Sales Invoice lifecycle (`G060`) with the authoritative Inventory Engine (`G026`), Expiry & Batch Management (`G028`), Valuation Engine (`G032`), and Negative Stock Prevention (`G033`).

## Authoritative Services
- `Modules\Grocery\Services\SalesInventoryService`: Validates business/shop/warehouse ownership, G056 base-unit conversions (`bcmath` scale 6), cumulative base demand per `(variant_id, warehouse_id)`, eligible non-expired batch stock, backdating chronology (`Asia/Dhaka`), and valuation completeness (`unresolved_cost_quantity == 0`).
- `Modules\Grocery\Services\SalesStockPostingService`: Orchestrates atomic inventory deduction, physical batch allocation, and COGS allocation inside a single `DB::transaction()` with:
  - Deterministic `(business_id, warehouse_id, variant_id)` lock ordering via `InventoryService::postMovementGroup()`.
  - Bounded deadlock retry (up to 3 attempts on SQLSTATE `40001` / `40P01`).
  - Unique `(business_id, idempotency_key)` protection on `grocery_sale_invoice_stock_allocations`.
  - Full rollback on any validation, batch, cost, or outer-transaction failure.
- `Modules\Grocery\Services\StockBalanceReconciliationService::reconcileSalesInvoice()`: Read-only reconciliation verifying invoice base demand equals stock allocations, cost allocations equal `total_cogs`, and zero negative stock balances exist.

## Operational Safety Boundary (G061)
- Draft creation, editing, validation, preview, and cancellation **never** deduct stock or allocate costs.
- Public `POST /grocery/sales-invoices/{id}/post` remains guarded (`422`) until mandatory payment & customer settlement (`G062–G063`) are completed.
