# AGENTS.md — Permanent Project Instructions

## Architecture Rules
1. **Modular Monolith:** Use `nwidart/laravel-modules` (`Modules/<Name>/`). Keep one centralized Laravel app, one Inertia.js + React + TypeScript + Vite + Tailwind CSS frontend.
2. **Dependency Direction:** Shared platform code (`app/`, `Modules/Core/`, `Modules/Business/`) must **never** depend on industry modules (`Grocery`, `Pharmacy`, etc.). Industry modules must **never** depend on each other.
3. **Tenancy & Subscriptions:** Module installation status is separate from tenant subscription entitlement. Never use global module enablement as a substitute for business-level subscription checks.
4. **Data Isolation:** Tenant-owned tables must scope by `business_id` (and `shop_id` where applicable). Never trust client-supplied `business_id` or `shop_id` without server-side authorization.
5. **Naming Conventions:**
   - Inertia pages in modules: `ModuleName::Folder/Page` -> `Modules/ModuleName/resources/js/pages/Folder/Page.tsx`
   - Module tables: `<module>_<table_name>` (e.g. `grocery_products`)
   - Module routes: `<module>.<resource>.<action>`
6. **Workflow:** Complete one roadmap task at a time, run tests and frontend build, and record progress in `docs/DEVELOPMENT_PROGRESS.md`. Never run `migrate:fresh` on an existing database or commit `.env`.

## Frontend Design Rules
7. **UI Consistency:** Reuse `resources/js/components/ui/*` and `lucide-react` icons. Never install duplicate UI component libraries.
8. **Design Tokens & Dark Mode:** Use semantic CSS variables in `resources/css/app.css` (e.g. `--grocery-primary`). Support both light and dark themes via `useAppearance`.
9. **Responsiveness & Accessibility:** Build mobile-first (`360px`+), avoid horizontal overflow, respect `prefers-reduced-motion` (`motion-reduce:transition-none`), and never invent fake dashboard metrics or broken links.
10. **Unified Workspace Shell:** All authenticated ERP workspace pages must use the shared application shell (`AppLayout` / `AppSidebarLayout`) with appropriate dynamic module context. Do not introduce duplicate sidebar or header layouts.
11. **Modal-Based Financial Actions Standard (G050.3):** All ERP financial dialogs must use `FinancialWorkspaceDialog` and render reusable content components (`mode="dialog"`) rather than entire standalone pages. Never render duplicate page headers, duplicate footer actions, or conflicting primary button styles inside dialogs. Support server-side pagination (`10 | 25 | 50 | 100`) and theme-aware active row highlighting (`customer.id` key, `3–4px` left border, preserved across modal close and pagination).

## Pricing & Costing Rules
11. **Dynamic Purchase-Based Pricing:** Purchase prices are transaction-specific and may change for every purchase. Never treat a single fixed product purchase price as the authoritative historical or inventory cost. Future selling prices must support configurable purchase-cost-based pricing, and historical transactions must retain their original price and cost snapshots.
12. **Compact Sidebar Submenu Spacing:** Sidebar submenus must use compact horizontal spacing and display complete single-line labels at the standard expanded sidebar width wherever possible. Avoid excessive nested padding, unnecessary indentation, and premature text truncation.
13. **Global Sidebar Scroll Preservation & Active Item Visibility (UI009):** The shared `AppSidebar` must preserve `SidebarContent` `scrollTop` across Inertia navigations and browser refreshes, and reveal out-of-view active leaf items using nearest-edge container scrolling on mount/route change without overriding manual user scrolling or scrolling the main workspace. `SidebarHeader` and `SidebarFooter` must remain `shrink-0` while `SidebarContent` is `flex-1 min-h-0 overflow-y-auto overflow-x-hidden`.
14. **Colorful Premium Animated KPI Cards (UI011):** All ERP KPI cards must use the shared `MetricCard` / `MetricCardGrid` (or `StatCard` alias) with colorful semantic diagonal gradients (`emerald`, `blue`, `indigo`, `violet`, `amber`, `rose`, `teal`, `slate`), compact dimensions (`min-h-[108px]`, `14px` radius), subtle decorative circles, staggered entrance & count-up animations (respecting `prefers-reduced-motion`), and interactive filter support where applicable. Do not replace colorful KPI cards with plain white cards.
15. **Reproducible Dependency Management (G066.4):** Every newly introduced external library must be installed in the active project (`D:\laragon\www\saas-erp`), declared in `package.json`, recorded in `package-lock.json`, and verified via `npm.cmd run build` and actual browser testing. Never import undeclared packages.
16. **Permanent Progress Tracking Standard (AUDIT001):** The original 125-task roadmap (`G001–G125`) is authoritative. Every implementation task must update `docs/ERP_MASTER_PROGRESS.md` and `docs/ERP_TASK_STATUS.json`; every completed phase must update `docs/ERP_PHASE_STATUS.md`; every newly discovered issue must update `docs/ERP_OUTSTANDING_ISSUES.md`. Corrective tasks remain linked to their original roadmap task and do not increase the 125-task denominator.

## Phase 04 Permanent Completion Rules
1. A database migration does not prove a feature is complete.
2. A registered route does not prove a feature is complete.
3. A visible sidebar menu does not prove a feature is complete.
4. A placeholder page is not a completed interface.
5. Every original requirement must be checked against actual implementation.
6. Every user-facing feature must have a complete usable interface.
7. Every enabled button must work.
8. Every applicable form must support functional creation and editing.
9. Every completed management page must have a functional empty state.
10. All financial and inventory data must come from authoritative business services.
11. Demo data must be genuinely generated and verified in the browser.
12. Actual browser verification is mandatory before declaring completion.
13. Every major phase requires a full frontend, backend and integration audit.
14. Partially implemented functionality must be corrected before advancing to dependent tasks.
15. Unsupported or untested requirements must be explicitly documented.
16. Preserve existing working functionality, tenant security and historical records.
17. Do not falsely report completion.

## Navigation Structure Rule (UI012)
- All supplier master data, opening balances, supplier ledgers, and supplier payments belong under **Relationships → Suppliers** (`Supplier List`, `New Supplier`, `Opening Balance`, `Supplier Ledger`, `Supplier Payments`).
- Purchase invoices, orders, goods receiving, and purchase returns belong under **Business Operations → Purchases** (`Purchase List`, `New Purchase`, `Purchase Orders`, `Goods Receiving`, `Purchase Returns`).

## Create & Edit Form Consistency Rules (G045.8 Addendum)
1. Create and Edit interfaces must reuse shared form components wherever practical.
2. Every applicable editable field supported during creation must also be supported during editing unless a documented business rule prevents modification.
3. Create and Edit modes must share conditional field logic.
4. Existing values must be loaded accurately.
5. Saving an edited record must never silently erase unrelated fields.
6. Every applicable form requires actual create-save-edit-save-refresh verification.
7. Posted financial and inventory records remain immutable.
8. A beautiful form with missing functionality is not a completed form.
9. A successful build does not prove that editing functionality works.
10. These requirements apply permanently to every existing and future ERP module.

## Phase 06 — Grocery POS Permanent Rules (G053–G066)
1. **Roadmap Sequence:** Preserve the original 125-task roadmap (`G053`–`G066`) and implement one task at a time; never mark unimplemented future POS tasks as complete.
2. **Non-Posting Drafts vs. Atomic Posting:** Draft carts (`G053–G059`) and held invoices (`G066`) must never mutate stock, financial accounts, or customer ledgers. Live checkout (`G060`) must execute in one atomic transaction with idempotency keys and row locking (`lockForUpdate`).
3. **Authoritative Reuse:** Reuse G020 (`Barcode`), G021–G022 (`CustomerGroupPricingService`), G033 (`ExpiryTrackingService` / batch restrictions), G049 (`CustomerCreditValidationService`), G051 (`CustomerCollectionService`), and G051.2 receipt printing.
4. **Revenue & Balance Integrity:** Never count previous due collections or customer advance applications as new sales revenue, never create cash/bank receipts for advance applications, and always protect the generic Walk-in Customer from unauthorized credit sales.
5. **Immutable Historical Snapshots:** Posted POS invoices and reprints (`G065`) must preserve original prices, discounts, taxes, allocations, and customer balances at posting.
6. **Independent Scrolling & Permanent Checkout Footer (G060.1):** The POS workspace must fit `h-dvh` with `min-h-0 min-w-0 overflow-hidden` on grid/flex parents so catalog and cart rows scroll independently inside `.erp-scroll-region min-h-0 flex-1 overflow-y-auto`, and the `shrink-0` checkout footer + primary action buttons remain permanently visible inside the viewport from `0` to `100+` cart lines.

## Returned Inventory Cost and Disposal (G064.2)

- Physical returns must preserve the posted sale's historical cost allocation. Use the sales-return restriction ledger for return-origin custody and retain the posted condition and cost references.
- Recognize impairment separately from cash settlement. Authorize recovery and disposal against the specific source custody and recognize only its remaining carrying value. Preserve existing impairment and source references when reconciling historical records.
- Verify the persisted quantity, historical cost, source links and posted impairment independently. Aggregate totals alone can pass while individual restricted-stock records lose their cost provenance.
