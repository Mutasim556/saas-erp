# CODEX001 — Project handover audit

**Audit date:** 2026-12-03 (Asia/Dhaka)
**Checkout:** `E:\xampp\htdocs\saas-erp`, `master` at `a0a5956`

## Roadmap position

The working tree reaches **Phase 08 — Cash and Financial Management**. **Phase 07 — Advanced Inventory** is the earliest phase with open acceptance checks among recent work. The original roadmap defines **G079 Registers**, **G080 Cash sessions** and **G081 Cashbook**. The handover brief uses G080 as an umbrella label for cashbook work. This audit preserves the original task IDs and uses the phase boundaries in [GROCERY_ROADMAP.txt](GROCERY_ROADMAP.txt).

The December 2 [master progress](ERP_MASTER_PROGRESS.md), [phase status](ERP_PHASE_STATUS.md) and [JSON status](ERP_TASK_STATUS.json) record 70/125 and phases 01–06 complete. They stop at G070, use different phase boundaries from the roadmap and conflict with more recent entries in [Development Progress](DEVELOPMENT_PROGRESS.md). Phase 05's report lists G051 as complete in its table and remaining in its notes. Retain phases 01–06 as historically reported complete, with the exceptions and verification gaps below. A current phase-wide sign-off requires coverage of those gaps.

**Recommended next task:** obtain approval for a corrective **G064 Sales returns** task. Restore impaired-cost reconciliation for damaged returns, then resume Phase 07 verification at **G071 Damage**. The earlier G033 real-database concurrency gate also needs evidence. Continue in roadmap order through G080 before approving G081.

## Repository and architecture

- The brief's `D:\laragon\www\saas-erp` path is absent on this host. The active checkout uses XAMPP PHP. The local branch was one commit ahead of and one behind its locally recorded `origin/master`. The initial working tree had three tracked edits and fifteen untracked entries around expense extensions, cash registers and cashbook. Preserve them when reconciling history.
- Laravel 13 and Nwidart 12 host the enabled **Business** and **Grocery** modules. Business owns memberships, shops, warehouses and server-side context through `BusinessContextService`, `ShopContextService` and `WarehouseContextService`. Business policies and middleware protect location management. Grocery houses catalog, inventory, suppliers, purchases, customer credit, POS, reporting and printing. Authentication and Inertia middleware live under `app/`. Core and Pharmacy are absent as installed modules. Business subscription entitlement remains a separate roadmap requirement from global module installation.
- [Module architecture](MODULE_ARCHITECTURE.md), [tenancy](TENANCY_ARCHITECTURE.md), [shared layout](SHARED_LAYOUT_ARCHITECTURE.md), [inventory](GROCERY_INVENTORY_SERVICE_ARCHITECTURE.md) and [POS checkout](GROCERY_POS_ATOMIC_CHECKOUT_ARCHITECTURE.md) describe the boundaries. Routes, controllers, model relationships, migrations, policies, shared components and feature tests were inspected in representative domains, with closer review of expenses, registers and cash sessions. README currently contains only the project title. No separately named Complete Module Delivery Standard was found in Markdown or text; the repository's AGENTS.md contains the permanent completion and form checks.
- Inertia resolves `Grocery::Folder/Page` and `Business::Folder/Page` through the central frontend and Vite. Use `AppLayout` / `AppSidebarLayout`, module navigation context, shared UI primitives and Lucide with semantic CSS tokens and `useAppearance` light/dark/system modes. Preserve sidebar scroll and reveal the active leaf on navigation. Keep supplier data under Relationships and purchase operations under Purchases.
- `InventoryService` posts immutable movements against locked balances. `InventoryValuationService` owns costing, with purchase landed-cost allocation, batch restrictions, physical allocation and historical sale/return cost allocated through existing services. Confirm the configured FIFO/weighted-average path, reconcile movements, balances and cost layers, and preserve acquisition-cost and conversion snapshots. SQLite tests leave the MySQL/MariaDB concurrency gate open.
- Authoritative posting entry points include `PurchasePostingService`, `PosCheckoutService`, `SalesPaymentService`, `SalesReturnSettlementService`, `CustomerCollectionService`, `SupplierPaymentService` and `ExpenseService`. Preserve the separation of revenue, collections, advances, expenses and internal transfers. Use `PrintableDocumentResolver`, `PrintSettingsService` and `DocumentPdfService` for immutable print snapshots, audit, A4 and thermal output. PDF uses mPDF with barcode/QR support and multilingual layouts.

## Outstanding defects and acceptance gaps

| Task | Finding and impact |
| --- | --- |
| G005 | The public login layout passed the 360px/1280px smoke check. The authenticated shared shell still needs current interactive coverage. |
| G033 | Concurrent deductions, competing retries and duplicate keys need a real-engine acceptance run with separate connections and disposable data. |
| G064 | A damaged return records zero impaired cost in the restricted balance where the fixture expects BDT 120. The full suite and an isolated rerun reproduced the discrepancy. Verify cost allocation and reconciliation before relying on damaged-return loss totals. |
| G051/G066 | The existing issue register still calls for collection receipt and held-cart recovery, refresh, trash and restore browser verification. |
| G071–G076 | Implementations, tests and prior build reports exist. The available records for these tasks lack full interactive acceptance evidence. For G071 verify reason, cost and sale exclusion through quarantine, recovery, supplier return and write-off. For G072–G076 cover batch disposal, loss valuation/reconciliation, repack mass and cost conservation, barcode uniqueness and print formats, and approval before replenishment creates an order. |
| G077 | Expense category CRUD and business scope exist. The category schema has classification and approval/attachment flags, and lacks a category-to-account mapping required by the roadmap. |
| G078 | The expense service implements draft, approval, posting, payment and reversal. The category attachment flag does not demonstrate required supporting-file handling or a full draft edit flow. Expense payment/reversal updates account balances independently using float amounts. Verify permissions and amount/method/account validation, audit references and reconciliation. |
| G079 | Register create/update accepts integer shop/account references without business or assignment validation in these actions. Register and shift queries generally filter only by business. Cashier assignment is absent from the register workflow. Scope location and account IDs and distinguish operator and approver permissions before exposing these actions. |
| G080 | Opening float, manual movements, counts and variance exist. POS, collection and refund posting services do not reference shifts or drawer movements. Expected cash therefore lacks net posted cash activity. Closing writes the acting user into approval fields, even on a variance. Counts use caller-provided totals and can be written against a closed shift through the count action. The movement page defaults to 15 and accepts unrestricted page sizes. |
| G081 | The draft cashbook migration/model/service exist and there is no registered cashbook route. The service directly mutates account balances for manual inflow, outflow, transfers and opening balances. There is no traced integration from existing payment events or public reversal/reconciliation workflow. Float rounding, manual retry duplication and source-first account locking in transfers need review before enabling writes. |

The December 2 [outstanding issues report](ERP_OUTSTANDING_ISSUES.md) lists missing mPDF. The installed dependency is now **8.3.2**. The current PDF runtime issue is documented under automated tests below.

## UI acceptance standard

Reuse gradient `MetricCard` / `MetricCardGrid` with visible labels, responsive layouts and reduced-motion support. Use the shared TanStack DataTable with server-side paging at **10/25/50/100** (default 10), stable active-row IDs and theme-aware left borders, column visibility/resizing/reordering, density, loading skeletons and meaningful empty states. The shared table persists column order state. Verify that the relevant screen exposes an operable reorder control.

Reuse searchable selectors with outside-click dismissal and use `FinancialWorkspaceDialog` with reusable `mode="dialog"` content, independently scrolling bodies and fixed action footers. Preserve filters, page and active row when closing dialogs, and selected product/SKU, customer, supplier, account and document IDs across contextual navigation. Keep POS catalog and cart scrolling independent within `h-dvh` with the checkout footer visible. Check keyboard use, desktop/tablet/360px layouts, English/Bangla, light/dark/system, and working create-save-edit-save-refresh workflows.

## Technical checks

| Check | Result |
| --- | --- |
| Git | Existing edits preserved. `.env` is ignored and values were kept out of the audit. |
| PHP / Node / npm | PHP 8.5.11, Node 24.13.0, npm 11.6.2. |
| Module list | Business and Grocery enabled. |
| Route list | 521 registered routes. Expense and register route groups present. Cashbook route absent. |
| Migration status | Read-only check succeeded. Expense, expense template, register and cashbook migrations reported Ran in the configured local database. |
| Test isolation | Forced process environment to testing, SQLite and `:memory:`. Laravel reported SQLite, `:memory:` and zero tables before test execution. No reset or migration was run against the local MariaDB/MySQL data. App and module tests were explicitly selected because phpunit.xml defaults to the app test directories. |
| Automated tests | The initial Artisan run stopped in mPDF font processing at PHP's 128 MiB limit. Direct PHPUnit with a 512 MiB process limit completed **262 tests, 1 failure, 1,695 assertions**. A focused rerun reproduced the G064 failure in `SalesReturnTest.php:402`. The remaining 261 tests passed, including PDF, daily-expense and register tests. |
| Production build | `npm.cmd run build` passed, 2,406 modules transformed in 38.76s. |
| TypeScript | `tsc --noEmit --pretty false` failed with 272 diagnostics, including shared DataTable inference on the Business warehouse page and invalid Inertia reload options in the customer collection modal. |
| ESLint | Read-only `eslint .` failed with 406 errors and 31 warnings. The npm lint script runs with `--fix`, so ESLint was invoked directly. |
| Browser | Read-only Edge smoke reached the sign-in page from the protected register URL. Inspected screenshots at emulated 360px and 1280px widths with no horizontal overflow. `playwright-core` is declared but missing from this checkout's installed packages. Authenticated user flows, critical workspace modals, cross-shop actions and interactive financial checks remain unverified in this audit. |

## Proposed implementation strategy for approval

1. Reconcile the G064 saleable and damaged splits against original cost snapshots and restricted balances. Cover the focused regression and run the full suite. Then verify G071 in a disposable seeded environment. Check the complete report lifecycle, actual sale exclusion, cost/reversal trace, authorized actors, empty and error states, and create/edit behavior where drafts permit it. Save acceptance evidence and reconcile the roadmap trackers only after validation.
2. For G077–G080, trace each input through tenant, shop, account and cashier authorization. Build on existing payment and inventory services. Attribute posted cash tender net of change and permitted cash refunds to the correct active drawer atomically. Keep digital tenders and customer advance applications outside drawer cash. Reconcile expected and counted cash independently, with authorized variance approval and immutable closed snapshots.
3. When G081 is separately approved, establish a single authoritative representation of posted account movements and reversals. Use stable source identifiers, exact decimals and deterministic locks. Reconcile account balances across checkout, collections, supplier payments, expenses, refunds and transfers, with idempotent projections or reconciliation as appropriate. Prove the design in an isolated MySQL/MariaDB database before applying schema or data changes to shared environments.

## Original 125-task classification

The matrix uses the roadmap titles and phase boundaries. **Verified Complete** can carry historical evidence from the applicable verification reports and is not a claim of fresh authenticated browser coverage. **Implemented but Not Verified** means implementation evidence exists with an open acceptance check. **Partially Implemented** records a source-visible requirement gap or a supporting implementation without the complete workflow. **Not Started** denotes no complete dedicated task workstream identified in the review. **Failed Verification** records a specific failure, and **Blocked** requires an identified dependency that prevents acceptance. Later phases were screened for overlap with earlier implementations; comprehensive future task acceptance was outside this audit.

Verified Complete — 65 · Implemented but Not Verified — 10 · Partially Implemented — 24 · Failed Verification — 1 · Blocked — 0 · Not Started — 25

| Task | Phase | Roadmap title | Classification | Evidence or gap |
| --- | --- | --- | --- | --- |
| G001 | 01 | Initialize Laravel + Inertia React | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G002 | 01 | Configure MySQL | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G003 | 01 | Modular architecture | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G004 | 01 | Grocery module shell | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G005 | 01 | Shared layout | Implemented but Not Verified | Public login smoke passed. Authenticated shell coverage is pending. |
| G006 | 01 | Authentication | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G007 | 01 | Business membership | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G008 | 01 | Shop management | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G009 | 01 | Warehouse management | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G010 | 01 | Tenant and shop authorization | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G011 | 02 | Categories | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G012 | 02 | Subcategories | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G013 | 02 | Brands | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G014 | 02 | Units | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G015 | 02 | Unit conversions | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G016 | 02 | Product types | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G017 | 02 | Products | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G018 | 02 | Variants | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G019 | 02 | SKU | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G020 | 02 | Barcodes | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G021 | 02 | Default pricing | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G022 | 02 | Shop overrides | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G023 | 02 | Import/export | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G024 | 03 | Stock movement schema | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G025 | 03 | Stock balances | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G026 | 03 | Inventory service | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G027 | 03 | Opening stock | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G028 | 03 | Batches | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G029 | 03 | Expiry | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G030 | 03 | Stock list | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G031 | 03 | Stock history | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G032 | 03 | Valuation | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G033 | 03 | Concurrency and negative-stock verification | Implemented but Not Verified | Real-engine concurrent deductions and retry proof pending. |
| G034 | 03 | Low stock | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G035 | 04 | Suppliers | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G036 | 04 | Supplier opening balances | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G037 | 04 | Purchase drafts | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G038 | 04 | Purchase lines | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G039 | 04 | Conversion snapshots | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G040 | 04 | Purchase posting | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G041 | 04 | Landed costs and bonus goods | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G042 | 04 | Supplier payments | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G043 | 04 | Supplier ledger | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G044 | 04 | Purchase returns | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G045 | 04 | Purchase orders/receiving | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G046 | 05 | Customers | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G047 | 05 | Customer groups | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G048 | 05 | Opening receivable | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G049 | 05 | Credit limits | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G050 | 05 | Customer ledger | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G051 | 05 | Due collection | Implemented but Not Verified | Collection receipt browser evidence pending. |
| G052 | 05 | Customer statements | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G053 | 06 | POS shell | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G054 | 06 | Search and scan | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G055 | 06 | Cart | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G056 | 06 | Sale units | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G057 | 06 | Price selection | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G058 | 06 | Discounts and tax | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G059 | 06 | Sale drafts | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G060 | 06 | Atomic sale posting | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G061 | 06 | Payment methods | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G062 | 06 | Credit sales | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G063 | 06 | Mixed/partial payments | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G064 | 06 | Sales returns | Failed Verification | Damaged return impaired cost assertion fails in the full suite and isolated rerun. |
| G065 | 06 | Receipts | Verified Complete | Historical phase/ERP audit status. Current check was sampled. |
| G066 | 06 | Held invoices | Implemented but Not Verified | Held-cart refresh, restore and trash browser evidence pending. |
| G067 | 07 | Stock transfer drafts | Verified Complete | Inventory audit and functional tests documented in INV_FIX003. |
| G068 | 07 | Dispatch and receive | Verified Complete | Inventory audit and functional tests documented in INV_FIX003. |
| G069 | 07 | Adjustments | Verified Complete | Inventory audit and functional tests documented in INV_FIX003. |
| G070 | 07 | Physical stock counts | Verified Complete | Inventory audit and functional tests documented in INV_FIX003. |
| G071 | 07 | Damage | Implemented but Not Verified | Damage lifecycle test and implementation report. Interactive acceptance pending. |
| G072 | 07 | Expired stock | Implemented but Not Verified | Expiry write-off implementation and correction report. Interactive acceptance pending. |
| G073 | 07 | Wastage | Implemented but Not Verified | Wastage service, tests and pages. Financial loss reconciliation and UI acceptance pending. |
| G074 | 07 | Repacking | Implemented but Not Verified | Repacking service, tests and pages. End-to-end conservation acceptance pending. |
| G075 | 07 | Label printing | Implemented but Not Verified | Barcode label designer, print service and tests. Printer and format acceptance pending. |
| G076 | 07 | Reorder suggestions | Implemented but Not Verified | Reorder policies, replenishment workflow and tests. Full approval workflow acceptance pending. |
| G077 | 08 | Expense categories | Partially Implemented | Expense category UI and schema exist. Required account mapping is absent. |
| G078 | 08 | Expenses | Partially Implemented | Expense lifecycle and daily register exist. Attachment, draft editing and permission acceptance remain open. |
| G079 | 08 | Registers | Partially Implemented | Register management exists. Cashier assignment and reference authorization gaps. |
| G080 | 08 | Cash sessions | Partially Implemented | Cash shift workflow exists. Drawer attribution and independent variance approval gaps. |
| G081 | 08 | Cashbook | Partially Implemented | Draft service, schema and model. Posting integration, reconciliation and UI gaps. |
| G082 | 08 | Payment history | Partially Implemented | Sales payment and collection history exist. Unified tender and allocation reconciliation remains open. |
| G083 | 08 | Costing verification | Partially Implemented | Costing services and inventory audit exist. Cross-flow verification remains open, including the G064 failure. |
| G084 | 08 | COGS reporting | Partially Implemented | Historical sales cost allocations exist. Dedicated reconciled COGS reporting is pending. |
| G085 | 08 | Gross profit | Not Started | Dedicated roadmap implementation was not identified. |
| G086 | 08 | Profit/loss | Not Started | Dedicated roadmap implementation was not identified. |
| G087 | 09 | Dashboard | Partially Implemented | Grocery dashboard route exists. Full operational KPI and filtering acceptance pending. |
| G088 | 09 | Sales reports | Not Started | Dedicated roadmap implementation was not identified. |
| G089 | 09 | Purchase reports | Partially Implemented | Purchase workspace and supplier ledger exist. Full purchase reporting acceptance pending. |
| G090 | 09 | Stock reports | Partially Implemented | Current stock, ledger and valuation views exist. Full historical/aging requirements pending. |
| G091 | 09 | Customer dues | Partially Implemented | Customer ledger and statement support balances. Complete customer dues reporting pending. |
| G092 | 09 | Supplier dues | Partially Implemented | Supplier ledger exists. Complete supplier dues reporting pending. |
| G093 | 09 | Profit reports | Not Started | Dedicated roadmap implementation was not identified. |
| G094 | 09 | Expiry reports | Partially Implemented | Batch expiry and expired stock views exist. Full phase reporting acceptance pending. |
| G095 | 09 | Shop reports | Not Started | Dedicated roadmap implementation was not identified. |
| G096 | 09 | Consolidated reports | Not Started | Dedicated roadmap implementation was not identified. |
| G097 | 09 | Exports | Partially Implemented | Existing CSV/PDF/import-export entry points. Common queued, private export workflow pending. |
| G098 | 10 | Employees | Partially Implemented | Business memberships and shop context exist. Full employee lifecycle acceptance pending. |
| G099 | 10 | Permissions | Partially Implemented | Policies and role checks exist. Register and all-operation policy coverage pending. |
| G100 | 10 | Shop security review | Partially Implemented | Tenant and shop authorization tests exist. Full pilot security review pending. |
| G101 | 10 | Audit | Partially Implemented | Domain audit logs exist. Cross-domain pilot audit coverage pending. |
| G102 | 10 | Localization | Partially Implemented | Bangla fields and multilingual printing exist. Application-wide locale persistence and acceptance pending. |
| G103 | 10 | Settings | Partially Implemented | Payment, tax and print settings exist. Complete business/shop default policy acceptance pending. |
| G104 | 10 | End-to-end tests | Partially Implemented | Feature suites and some browser reports exist. Full integrated MySQL test workflow pending. |
| G105 | 10 | Tenant penetration review | Not Started | Dedicated roadmap implementation was not identified. |
| G106 | 10 | Performance | Partially Implemented | Held sales performance audit and pagination exist. Broader measured performance acceptance pending. |
| G107 | 10 | Backup/recovery | Not Started | Dedicated roadmap implementation was not identified. |
| G108 | 11 | SuperAdmin | Not Started | Dedicated roadmap implementation was not identified. |
| G109 | 11 | Module registry | Partially Implemented | Global Nwidart module status exists. Business entitlement and module registry contract pending. |
| G110 | 11 | Subscription schema | Not Started | Dedicated roadmap implementation was not identified. |
| G111 | 11 | Package management | Not Started | Dedicated roadmap implementation was not identified. |
| G112 | 11 | Features | Not Started | Dedicated roadmap implementation was not identified. |
| G113 | 11 | Resource quotas | Not Started | Dedicated roadmap implementation was not identified. |
| G114 | 11 | Activation and trial | Not Started | Dedicated roadmap implementation was not identified. |
| G115 | 11 | Expiration | Not Started | Dedicated roadmap implementation was not identified. |
| G116 | 11 | Subscription checkout | Not Started | Dedicated roadmap implementation was not identified. |
| G117 | 11 | Renewal | Not Started | Dedicated roadmap implementation was not identified. |
| G118 | 11 | Upgrade/downgrade/add-ons | Not Started | Dedicated roadmap implementation was not identified. |
| G119 | 11 | Subscriber dashboard | Not Started | Dedicated roadmap implementation was not identified. |
| G120 | 11 | Launch | Not Started | Dedicated roadmap implementation was not identified. |
| G121 | 12 | Offline POS design | Not Started | Dedicated roadmap implementation was not identified. |
| G122 | 12 | Integrations | Not Started | Dedicated roadmap implementation was not identified. |
| G123 | 12 | Online storefront | Not Started | Dedicated roadmap implementation was not identified. |
| G124 | 12 | Shared inventory extraction | Not Started | Dedicated roadmap implementation was not identified. |
| G125 | 12 | Pharmacy discovery | Not Started | Dedicated roadmap implementation was not identified. |
