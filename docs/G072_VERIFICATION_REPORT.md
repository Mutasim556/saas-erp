# G072 — Expired Stock Write-off Verification Report

- **Date:** 2026-12-03
- **Status:** Completed

## Implemented Components
- **Migration:** `2026_12_03_000002_create_grocery_expiry_write_offs_tables.php` (`grocery_expiry_write_offs`, `grocery_expiry_write_off_lines`, `grocery_expiry_write_off_audit_logs`).
- **Models & Service:** `ExpiryWriteOff`, `ExpiryWriteOffLine`, `ExpiryWriteOffAuditLog`, and `ExpiryWriteOffService` (`restrictExpired`, `createDraft`, `approve`, `reject`, `returnToSupplier`, `postWriteOff`).
- **Controller & Routes:** `ExpiryWriteOffController` (`/grocery/expiry-write-offs/*`), activated **Expired Stock Write-off** in `navigation.ts`.
- **Frontend:** `ExpiryWriteOffs/Index.tsx` (UI011 `MetricCardGrid`, tabs, UI010 `DataTable`), `ExpiryWriteOffs/Create.tsx`, and `ExpiryWriteOffDetailsDialog.tsx`.

## Verification
- `ExpiryWriteOffTest`: **1 passed (13 assertions)** — verified 100 → 20 expired (80 saleable / 20 restricted) → supplier return 5 (80/15) → post write-off 10 (80/5, loss ৳200.00) → post write-off 5 (80/0, total loss ৳300.00).
- `npm.cmd run build`: **Succeeded**.
