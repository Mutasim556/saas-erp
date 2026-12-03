# TECH001 — Diagnostic Resolution Log

- **Shared Root-Cause Pass 1 (`MetricCard`, `FinancialWorkspaceDialog`, `StockTransferForm`):** `264 -> 138`
- **Shared Root-Cause Pass 2 (`MetricCard` `variant` color alias, `DocumentPrintDialog` `held_sale`):** `138 -> 130`
- **Batch Pass 1 (`Warehouses/Index`, `BrandFormData`, `CategoryFormData`, `MetricCard` `label`/`sublabel`):** `130 -> 105`
- **Batch Pass 2 (`HeldSales/Index` `applyFilters`, `DataTable` `onRowClick` & `onPaginationChange`, `usePOSCart` `draft_line_id`):** `105 -> 72`
- **Batch Pass 3 (`Settings/Payments/Index`, `Valuation/Index` `tableId`):** `72 -> 59`
- **Batch Pass 4 (`StatusSwitch` `url`, `DataTable` `defaultColumnVisibility`):** `59 -> 43`
- **Batch Pass 5 (`DataTable` `tableId?: string`, `ServerPagination` `from`/`to`, `StockTransfers`):** `43 -> 27`
- **Batch Pass 6 (`DataTable` pagination props, `status-switch` `targetUrl`, `welcome.tsx` `multiply`):** `27 -> 21`
- **Batch Pass 7 (`CustomerCollectionModal`, `HeldSales`, `Pos/Index`, `Settings/Tax`):** `21 -> 17`
- **Batch Pass 8 (`auth/*`, `ProductFormData`, `UnitFormData`, `Subcategories/*`, `Expenses/Create`, `Customers/Show`):** `17 -> 0`
