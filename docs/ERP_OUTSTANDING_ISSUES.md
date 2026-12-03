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

## 2026-12-03 — G064.2 and G071

- G064 new restricted return postings now persist impairment on the correct ledger. Legacy wrong-table condition references require source-by-source reconciliation before any repair.
- G064 details authorization must redact acquisition costs server-side. Multi-layer FIFO, batch provenance and return rounding remain open acceptance risks.
- G071 does not import return-origin restricted custody with a source reference and uses a direct balance mutation in its standalone quarantine path. Source-linked disposal, approval/reversal and carrying-value reconciliation remain pending.
- Full SQLite suite and production build passed. TypeScript and ESLint remain at their existing baselines. Review the diagnostic inventory before scheduling a separate corrective task.

- The authenticated 360px dark Sales Returns list showed KPI values without meaningful titles. The isolated valuation page also showed a Known Inventory Value KPI that differed from the sum of the visible carrying-value rows. Verify the report's aggregation and scope before treating those values as reconciled.

## G079–G080 cash custody checkpoint

Drawer attribution exists for matching POS cash receipts, customer collections and confirmed cash refunds. G079 still requires explicit cashier assignments. Cash expenses, supplier payments, custody transfers and reversals need source-linked drawer treatment. Review legacy account bindings and confirm MariaDB concurrency before financial sign-off. Variance approval requires a different active owner, which leaves single-owner businesses dependent on delegation policy.
