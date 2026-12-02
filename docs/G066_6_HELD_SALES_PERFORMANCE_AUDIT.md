# G066.6 — Held Sales Performance Optimization & Preview Repair

## 1. Root Causes Identified
1. **Broken KPI Cards (`Modules/Grocery/resources/js/pages/HeldSales/Index.tsx`)**:
   - Passed `label` and `variant` instead of `title`, `color`, and `subtitle` to `<MetricCard>`, causing all 6 cards to render green with missing titles and generic `"Overview"` subtitles.
2. **Missing Preview Action (`HeldSales/Index.tsx` & `HeldSaleController.php`)**:
   - No `Preview` button or printable document endpoint existed on the Held Sales management page.
3. **Query Overhead (`HeldSaleController::manage()`)**:
   - Executed 6 separate `COUNT`/`SUM` queries for KPIs and selected `*` (including `cart_snapshot_json`) on every paginated list row.

## 2. Optimizations & Fixes
- **`HeldSaleController::manage()`**: Consolidated the 6 KPI queries into a single conditional aggregate query (`SUM(CASE WHEN ...)`), and restricted the list query to summary columns (excluding `cart_snapshot_json`).
- **`HeldSaleController::printable()`**: Added `GET /grocery/pos/held-sales/{heldSale}/printable` returning the held sale printable document adapter (`HELD SALE — NOT A VALID SALES INVOICE` / `CANCELLED` watermark).
- **`HeldSalePreviewDialog.tsx` + `HeldSales/Index.tsx`**: Lazy-loaded `HeldSalePreviewDialog` (`React.lazy` + `Suspense`), fixed all 6 `MetricCard`s (`title`, `color`, `subtitle`, `index`, interactive `onClick`), and added the **Preview** row action.
