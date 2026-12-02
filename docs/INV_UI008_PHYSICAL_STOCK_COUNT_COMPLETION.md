# INV-UI008 — Physical Stock Counting Completion Summary

## Scope Completed (G070)
- **Dashboard (`/grocery/stock-counts`)**:
  - 6 clickable colorful `MetricCard` KPIs (`Total Counts`, `In Progress`, `Pending Review`, `Recount Required`, `Completed`, `Count Accuracy` — displays `Not Available` when no completed count exists).
  - Lifecycle status tabs (`All Counts`, `Drafts`, `In Progress`, `Pending Review`, `Recount Required`, `Completed`).
  - Search & collapsible Advanced Filters (`Warehouse`, `Counting Method`, `Blind Policy`, `Scheduled From/To`).
  - Shared `DataTable` with counting progress bars, discrepancy counts, active row highlighting, server-side pagination (`10 | 25 | 50 | 100`), and **Stock Count Details** modal (`Overview`, `Count Lines`, `History`).
- **Configuration Workspace (`/grocery/stock-counts/create`)**:
  - Two-column desktop layout with sticky **Count Summary** panel and flush sticky bottom action footer.
  - Warehouse scope card displaying associated shop, `Stocked Variants`, and `Active Batches` via `BatchStockBalance`.
  - Selectable Counting Method cards (`Full Warehouse`, `Cycle Count`, `Category-wise`, `Brand-wise`, `Selected Products`, `Batch-wise`) with conditional category, brand, and searchable product/variant selectors.
  - Movement policy (`Movement-Aware Counting` vs `Controlled Stock Freeze`) and Blind Counting policy toggle.
- **Counting & Review Workspace (`/grocery/stock-counts/{id}`)**:
  - Progress KPIs, SKU/barcode scan-to-increment input, line status filters (`all`, `uncounted`, `counted`, `recount`, `discrepancy`), explicit `Uncounted` vs `Explicit Zero` badges, recount request action, G069 adjustment generation, and A4 PDF count sheet.
  - Backend blind-count protection hides `expected_quantity_snapshot` and `discrepancy_quantity` during `draft`, `scheduled`, and `in_progress`.

## Verification
- `php artisan test Modules/Grocery/tests/Feature/StockCountTest.php`: **1 passed (25 assertions)**
- `npm.cmd run build`: **passed**
- Playwright browser verification (`storage/app/audits/INV_UI008/`): HTTP `200` on `/grocery/stock-counts` and `/grocery/stock-counts/create`, `overflow: false` on desktop & mobile (`390x844`), zero page errors or 500s.
