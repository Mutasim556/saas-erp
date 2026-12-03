# G072.1 — Expired Stock & Write-off Functional Completion

- **Date:** 2026-12-03
- **Status:** Completed

## Root Cause & Corrections
- **KPI Cards (`ExpiryWriteOffs/Index.tsx` & `ExpiryWriteOffDetailsDialog.tsx`):** Fixed `MetricCard` props from `label`/`variant` to `title`, `description`, and distinct `color` (`indigo`, `blue`, `amber`, `emerald`, `violet`, `rose`) with clickable KPI filters.
- **UI012 `SearchableSelect` (`ExpiryWriteOffs/Create.tsx`):** Replaced native Warehouse `<select>` with `SearchableSelect` (alongside `SearchableSelect` for Product/Variant).
- **Verification:** `ExpiryWriteOffTest` (**1 passed, 13 assertions**); `npm.cmd run build` succeeded.
