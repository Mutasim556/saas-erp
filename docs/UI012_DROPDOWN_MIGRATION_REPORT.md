# UI012 — Dropdown Migration Report

- **Date:** 2026-12-03
- **Modules Scanned:** `Modules/Grocery`, `Modules/Business`, `Modules/Core`, `resources/js`
- **TSX Files with Native `<select>` Identified:** 86 files
- **Shared Component Created:** `resources/js/components/ui/searchable-select.tsx` (`SearchableSelect`)
- **Migrated Selectors:**
  - `Modules/Grocery/resources/js/pages/DamagedStock/Create.tsx` (Warehouse, Product/Variant)
  - `Modules/Grocery/resources/js/pages/ExpiryWriteOffs/Create.tsx` (Product/Variant)
  - `Modules/Grocery/resources/js/components/Inventory/BatchForm.tsx` (Unified searchable Product/Variant combobox)
- **Production Build:** `npm.cmd run build` succeeded.
