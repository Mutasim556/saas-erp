# Grocery Sales Cost Allocation Architecture (G061)

## Authoritative Costing & Valuation
`Modules\Grocery\Services\SalesCostAllocationService` delegates directly to `InventoryValuationService::recordOutgoingDetailed()` inside the outer posting transaction:
- **Moving Weighted Average:** Computes unit cost at `scale 12` before multiplying by `base_quantity`, rounds `allocated_cost` half-up to 2 decimal places (`BDT`), preserves exact 6-decimal `allocated_cost_exact` + `rounding_residual`, and exhausts `known_inventory_value` cleanly on full stock depletion.
- **FIFO:** Consumes locked `InventoryCostLayer` rows in `(acquired_at, id)` order and links each `grocery_sale_invoice_cost_allocations` row to its exact `inventory_cost_layer_id` and `inventory_valuation_movement_id`.
- **Unknown Cost Protection:** Rejects posting if `unresolved_cost_quantity > 0` or valuation is uninitialized—never fabricating zero COGS or gross profit.

## Gross Profit & Confidentiality
- `gross_profit = net_sales_excluding_tax - allocated_cost` (excluding output VAT/tax and without treating customer advances or due collections as sales discounts/revenue).
- `SalesInvoiceController::show()` enforces server-side `Gate::allows('create', Product::class)` authorization before returning `cost_allocations`, `total_cogs`, `total_gross_profit`, or line-level `allocated_cost_total`/`gross_profit`. Ordinary cashiers never receive confidential cost data.
- `grocery_sale_invoice_cost_allocations` preserves immutable cost references for future **G064 Sales Returns**.
