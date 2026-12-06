# G083 — Net Profit, Profit & Loss Statement, Operating Profitability & Business Financial Performance

## Summary
Implemented the G083 Profit & Loss workspace integrating G081 historical COGS, G082 gross profit, G077/G078 recognized operating expenses, and G064.2 inventory impairment losses.

## Implemented Components
- **Backend Service:** `Modules/Grocery/app/Services/ProfitLossReportingService.php` (`dashboard`, `expenses`, `inventoryLosses`)
- **Controller:** `Modules/Grocery/app/Http/Controllers/ProfitLossController.php` (`workspace`, `export`, `pdf`)
- **Routes:** `Modules/Grocery/routes/web.php` (`/grocery/profit-loss/*`: `index`, `statement`, `expenses`, `other-income-expenses`, `inventory-losses`, `shops`, `comparison`, `reports`, `reconciliation`, `settings`, `export`, `pdf`)
- **Navigation:** `Modules/Grocery/resources/js/config/navigation.ts` (`Profit & Loss` under Financial Management)
- **PDF Statement:** `Modules/Grocery/resources/views/receipts/profit-loss-statement.blade.php`
- **Frontend Workspace:** `Modules/Grocery/resources/js/pages/ProfitLoss/Index.tsx` (6 `MetricCard` KPIs, Financial Completeness strip, hierarchical P&L Statement, Operating Expenses `DataTable`, Inventory Losses `DataTable`, Break-even & Profitability Simulator)
- **Feature Tests:** `Modules/Grocery/tests/Feature/ProfitLossReportingTest.php`

## Verification Results
- `npx.cmd tsc --noEmit`: 0 diagnostics
- `npm.cmd run build`: Passed (`✓ built in 11.46s`)
- `php -d memory_limit=1G artisan test Modules/Grocery/tests/Feature/ProfitLossReportingTest.php`: **2 passed (18 assertions)**
