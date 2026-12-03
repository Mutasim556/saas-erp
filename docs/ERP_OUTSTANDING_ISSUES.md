# ERP Outstanding Issues Report (AUDIT001)

**Audit Date:** 2026-12-02

## Critical
1. **Missing `mpdf/mpdf` in `vendor/` (`HeldSaleTest` & `G065` PDF endpoints failing)**
   - **Affected Tasks:** `G065` (Invoice/Receipt PDF), `G066` (Held Sale PDF watermark)
   - **Evidence:** `php artisan test Modules/Grocery/tests/Feature` failed 4 tests with `Class "Mpdf\Config\ConfigVariables" not found` at `HeldSaleTest.php:99`.
   - **Cause:** `composer require mpdf/mpdf` failed earlier on Windows with `Permission denied` writing `vendor/composer/tmp-*.zip`.
   - **Action:** Clear `vendor/composer/tmp-*` locks (pause antivirus/file watcher) and run `composer require mpdf/mpdf`, then re-run `HeldSaleTest` and `DocumentPrintingTest`.

## High
2. **Browser Verification Pending for G066.5–G066.8 & G051.2**
   - **Affected Tasks:** `G066`, `G051`
   - **Evidence:** Code and `npm.cmd run build` are complete, but end-to-end browser verification of `G066.7` (Inertia Resume + `Ctrl+R` refresh) and `G066.8` (Delete, Trash, Restore) has not yet been recorded in a live browser session.

## Medium
3. **Pre-existing TypeScript Strictness Errors in Older Pages**
   - **Affected Files:** `Modules/Grocery/resources/js/pages/Attributes/Index.tsx`, `Barcodes/Index.tsx`, `Brands/Create.tsx`, `Products/Create.tsx`, `resources/js/pages/auth/login.tsx`.
   - **Evidence:** `.\node_modules\.bin\tsc.cmd --noEmit` reports `StatusSwitch` `url` prop and `FormDataType` index-signature warnings (does not block `vite build`).
