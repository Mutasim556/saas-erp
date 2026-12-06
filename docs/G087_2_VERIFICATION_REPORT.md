# G087.2 — Dashboard Tab Isolation & Financial Integrity Verification

## Root Cause of `৳71.25` vs `৳142.50` Discrepancy
- `INV-000001` (`Chinigura Rice`, `SKU-000004`) had an original net sales revenue & gross profit of `৳142.50` (`unit_cost = 0.000000`).
- A subsequent posted sales return reduced net revenue by `৳71.25`, leaving consolidated `Net Sales Revenue = ৳71.25` and `Gross Profit = ৳71.25`, whereas `Top Products by Gross Profit` summed `SaleInvoiceLine::gross_profit` (`৳142.50`) before return revenue adjustments.

## UI & Tab Corrections
- Scoped the 6 Executive `MetricCard`s and Financial Completeness Strip exclusively to `activeTab === 'overview'` so `sales`, `inventory`, `finance`, `alerts`, and `settings` tabs no longer repeat the executive KPI grid.
- Hidden the financial reporting filter toolbar on `activeTab === 'settings'`.

## Verification
- `php -d memory_limit=1G artisan test Modules/Grocery/tests/Feature/ExecutiveDashboardTest.php`: **2 passed (12 assertions)**
- `npx.cmd tsc --noEmit` & `npm.cmd run build`: Passed
