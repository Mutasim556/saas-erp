# G071 — Damaged Stock Management Verification Report

- **Date:** 2026-12-03
- **Status:** Completed

## Implemented Components
- **Migration:** `2026_12_03_000001_create_grocery_damaged_stock_tables.php` (`grocery_damage_reasons`, `grocery_damage_reports`, `grocery_damage_report_lines`, `grocery_damage_report_attachments`, `grocery_damage_report_audit_logs`).
- **Models & Service:** `DamageReason`, `DamageReport`, `DamageReportLine`, `DamageReportAttachment`, `DamageReportAuditLog`, and `DamagedStockService` (non-posting drafts, atomic `quarantine`, `inspect`, `approve`, `recover`, `returnToSupplier`, `writeOff`).
- **Controller & Routes:** `DamagedStockController` (`/grocery/damaged-stock/*`), activated **Damaged Stock** in `navigation.ts`.
- **Frontend:** `DamagedStock/Index.tsx` (UI011 `MetricCardGrid`, lifecycle tabs, UI010 `DataTable`), `DamagedStock/Create.tsx` (multi-line report + `Save Draft` / `Report & Quarantine`), and `DamagedStockDetailsDialog.tsx`.

## Verification
- `DamagedStockTest`: **1 passed (21 assertions)** — verified 100 → 90 saleable / 10 restricted → recover 4 (94/6) → supplier return 3 (94/3) → write-off 3 (94/0, loss ৳60.00).
- `npm.cmd run build`: **Succeeded** (`2375 modules transformed`, `10.23s`).
