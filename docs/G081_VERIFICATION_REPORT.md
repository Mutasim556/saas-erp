# G081 — Cost of Goods Sold, Dynamic Acquisition Costing, Historical Cost Snapshots & Cost Reconciliation

## Summary
Implemented the G081 Cost of Goods Sold & Historical Product Cost Management workspace on top of the existing G032 `InventoryValuationService`, `InventoryCostLayer`, `SaleInvoiceCostAllocation`, and `SalesReturnCostAllocation` models without creating a duplicate valuation engine.

## Implemented Components
- **Backend Service:** `Modules/Grocery/app/Services/CogsReportingService.php` (`dashboard`, `ledger`, `productCostHistory`, `costLayers`, `returnAdjustments`, `resolveValuationMethod`)
- **Controller:** `Modules/Grocery/app/Http/Controllers/CogsController.php` (`workspace`, `export`, `pdf`)
- **Routes:** `Modules/Grocery/routes/web.php` (`/grocery/cogs`, `/grocery/cogs/ledger`, `/grocery/cogs/product-cost-history`, `/grocery/cogs/cost-layers`, `/grocery/cogs/landed-costs`, `/grocery/cogs/returns`, `/grocery/cogs/reconciliation`, `/grocery/cogs/reports`, `/grocery/cogs/settings`, `/grocery/cogs/export`, `/grocery/cogs/pdf`)
- **Navigation:** `Modules/Grocery/resources/js/config/navigation.ts` (`Cost of Goods Sold` under Financial Management)
- **PDF Statement:** `Modules/Grocery/resources/views/receipts/cogs-statement.blade.php`
- **Frontend Workspace:** `Modules/Grocery/resources/js/pages/Cogs/Index.tsx` (6 `MetricCard` KPIs, sub-navigation tabs, `ErpFilterBar`, `DataTable`s, Sales Cost Details modal)
- **Feature Tests:** `Modules/Grocery/tests/Feature/CogsReportingTest.php`

## Verification Results
- `npx.cmd tsc --noEmit`: 0 diagnostics
- `npm.cmd run build`: Passed (`✓ built in 9.75s`)
- `php -d memory_limit=1G artisan test Modules/Grocery/tests/Feature/CogsReportingTest.php`: **2 passed (14 assertions)**
