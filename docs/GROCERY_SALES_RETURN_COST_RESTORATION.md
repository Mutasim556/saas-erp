# Grocery Sales Return Cost & Inventory Restoration (G064)

## Physical Disposition (`SalesReturnInventoryService`)
- **Saleable Condition:** Revalidates physical batch (`SaleInvoiceBatchAllocation`) & expiry (`ExpiryTrackingService`). Unexpired saleable goods post `StockMovementType::SalesReturn` (`InventoryService`) into the authorized receiving warehouse, increment `BatchStockBalance` where provenance exists, and restore original acquisition cost via `InventoryValuationService::recordIncoming()`.
- **Damaged / Expired / Quarantined / Inspection Required:** Never increments saleable `StockBalance`. Records segregated `RestrictedStockBalance` quantities and `impaired_cost_total`, preparing integration with G071–G073.
- **No Physical Return (Authorized):** Skips stock movement and cost restoration (`restored_cost_total = 0`, `impaired_cost_total = 0`).

## Acquisition Cost Fidelity
- Original unit cost is resolved exclusively from `SaleInvoiceCostAllocation` (`weighted_average` / `fifo`), never from latest purchase prices or fixed product costs.
- Historical `SaleInvoiceCostAllocation` and `SaleInvoiceLine` COGS/gross profit snapshots remain immutable.
