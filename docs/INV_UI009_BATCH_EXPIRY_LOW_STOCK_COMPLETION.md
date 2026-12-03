# INV-UI009 — Batch Management, Expiry Management & Low Stock Alerts Completion

## Scope Completed
1. **Batch Management (`/grocery/batches`, `/grocery/batches/create`)**:
   - Upgraded `BatchController::index()` with server-side pagination (`10 | 25 | 50 | 100`), Bangla/English/SKU/lot search, warehouse & stock-availability filters, and 6-KPI aggregates (`Total`, `Active`, `With Stock`, `Near Expiry`, `Expired`, `Blocked`).
   - Upgraded `Batch/Index.tsx` with clickable colorful `MetricCard` KPIs, `ErpFilterBar` + Advanced Filters, shared `DataTable`, meaningful empty state, and **Batch Details** modal (`Overview`, `Warehouse Balances`, `Movements`).
   - Upgraded `Batch/Create.tsx` & `BatchForm.tsx` with searchable product selector (no auto-selected first item), product tracking policy strip, live shelf-life classification preview, date-order validation, and flush sticky bottom footer.
2. **Expiry Management (`/grocery/expiry`, `/grocery/expiry/settings`)**:
   - Upgraded `Expiry/Index.tsx` with 6 clickable `MetricCard` KPIs (`Monitored Locations`, `Safe`, `Early Warning`, `Near Expiry`, `Critical / Today`, `Expired`), shared `DataTable`, **Expiry Details** modal, contextual links to Batch/Current Stock/Ledger, and configuration-aware empty state.
   - Upgraded `Expiry/Settings.tsx` with colorful threshold cards (`Early Warning`, `Near Expiry`, `Critical Warning`), live classification timeline preview, Minimum Remaining Shelf Life & `FEFO — First Expired, First Out` explanations, Daily Check Schedule (`Asia/Dhaka`), and flush sticky bottom footer.
3. **Low Stock Alerts (`/grocery/low-stock`)**:
   - Upgraded `LowStock/Index.tsx` with 5 clickable `MetricCard` KPIs, configuration-first empty state (`Stock Monitoring Not Configured`), `Active Alerts` / `Stock Policies` / `Alert History` tabs with shared `DataTable`, **Create Stock Policy** modal, and **Alert Details** modal.

## Verification
- `php artisan test Modules/Grocery/tests/Feature/BatchManagementTest.php Modules/Grocery/tests/Feature/ExpiryTrackingTest.php Modules/Grocery/tests/Feature/LowStockTest.php`: **7 passed (60 assertions)**
- `npm.cmd run build`: **passed**
- Playwright browser verification (`storage/app/audits/INV_UI009/`): all 5 routes verified at HTTP `200`.
