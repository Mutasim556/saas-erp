# Development Progress

## G001 — Laravel Project Initialization
- **Status:** Completed
- **Date:** 2026-11-30

### Installed Versions
- **PHP:** 8.5.11 (`E:\xampp\php\php.exe`)
- **Composer:** 2.11.2
- **Laravel:** 12.74.0 (`laravel/react-starter-kit` v1.0.1)
- **Node.js:** v24.13.0
- **npm:** 11.6.2
- **React:** 19.0.0
- **Inertia.js:** `@inertiajs/react` 2.0.3 / `inertiajs/inertia-laravel` v2.0.28
- **TypeScript:** 5.7.3
- **Tailwind CSS:** 4.0.8
- **Vite:** 6.1.1
- **Git:** 2.40.0.windows.1

### Commands Executed
- `composer create-project laravel/react-starter-kit _tmp_laravel --no-interaction`
- Moved `_tmp_laravel` contents (including hidden files) to `E:\xampp\htdocs\saas-erp` and removed `_tmp_laravel`
- Updated `APP_NAME="SaaS ERP"` in `.env` (kept generated `APP_KEY`)
- `npm.cmd install`
- `npm.cmd run build`
- `php artisan test`
- `git init` and `git status --short --ignored`
- Verified `http://127.0.0.1:8099/` via `php artisan serve` (HTTP 200, Inertia `data-page` present)

### Verification & Notes
- `docs/GROCERY_ROADMAP.txt` preserved untouched.
- Default starter kit authentication preserved untouched.
- `.env`, `vendor/`, and `node_modules/` confirmed ignored by `.gitignore`.
- `npm.cmd run build` succeeded in 4.13s.
- `php artisan test`: 26 tests (63 assertions) ran and passed, with PHP 8.5 deprecation notices for `PDO::MYSQL_ATTR_SSL_CA` in `config/database.php` (lines 61 and 81).
- MySQL configuration deferred to **G002**.

---

## G002 — MySQL Database Configuration
- **Status:** Completed
- **Date:** 2026-11-30

### Database Server & Extensions
- **Database Server:** XAMPP MariaDB `10.4.28-MariaDB` (`127.0.0.1:3306`)
- **PHP Extensions:** `PDO`, `pdo_mysql`, `pdo_sqlite` enabled
- **Database Created:** `saas_erp` (`CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)

### Configuration Changes
- Updated `.env` from `sqlite` to `mysql` (`127.0.0.1:3306`, database `saas_erp`).
- Updated `.env.example` with non-sensitive `mysql` example values (`DB_DATABASE=saas_erp`).
- Cleared configuration cache via `php artisan config:clear`.

### Migration Results
- `php artisan migrate --no-interaction` executed against `saas_erp`:
  - `0001_01_01_000000_create_users_table` — DONE
  - `0001_01_01_000001_create_cache_table` — DONE
  - `0001_01_01_000002_create_jobs_table` — DONE

### Test & Verification Results
- `php artisan test` (isolated SQLite `:memory:` per `phpunit.xml`): 26 tests (63 assertions) passed.
- `php artisan serve` check on `/`: HTTP `200`, Inertia `data-page` payload present.

### Known Issues
- PHP 8.5 deprecation notice for `PDO::MYSQL_ATTR_SSL_CA` in `config/database.php` (lines 61 and 81) persists; does not block migrations or tests.

---

## G003 — Modular Architecture Setup
- **Status:** Completed
- **Date:** 2026-11-30

### Installed Packages
- `nwidart/laravel-modules`: `v12.0.0`
- `wikimedia/composer-merge-plugin`: `v2.1.0`

### Configuration & Integration Changes
- Published `config/modules.php`, `stubs/nwidart-stubs/`, and `vite-module-loader.js`.
- Configured `extra.merge-plugin.include` in `composer.json` for `Modules/*/composer.json`.
- Updated `resources/js/app.tsx` to resolve namespaced module Inertia pages (`Module::Page` -> `../../Modules/${module}/resources/js/pages/${page}.tsx`) while preserving core pages.
- Updated `resources/css/app.css` with `@source '../../Modules/*/resources/js/**/*.{ts,tsx,js,jsx}';` for Tailwind CSS v4.
- Updated `tsconfig.json` with `@modules/*` path alias and `Modules/*/resources/js/**/*.ts(x)` include globs.

### Documentation Created
- `docs/MODULE_ARCHITECTURE.md`
- `AGENTS.md`

### Verification Results
- `php artisan module:list`: succeeded (0 modules, as expected).
- `php artisan route:list`: 26 starter kit routes intact.
- `npm.cmd run build`: succeeded.
- `php artisan test`: 26 tests (63 assertions) passed.
- `npx.cmd tsc --noEmit`: 4 pre-existing starter kit TypeScript errors in `resources/js/pages/auth/{login,register,reset-password}.tsx` and `resources/js/pages/welcome.tsx` (no errors from G003 changes).

---

## G004 — Grocery Module Creation
- **Status:** Completed
- **Date:** 2026-11-30

### Module & Configuration
- Created `Modules/Grocery` (`v1.0.0`, identifier `grocery`, `BDT`, `Asia/Dhaka`, `['en', 'bn']`).
- Configured `Modules/Grocery/module.json` and `Modules/Grocery/config/config.php`.
- Registered `GET /grocery` (`grocery.dashboard`) protected by `['auth', 'verified']` middleware.
- `GroceryController@index` renders `Grocery::Dashboard/Index` via Inertia.

### Frontend & Design System
- Created `Modules/Grocery/resources/js/pages/Dashboard/Index.tsx` with `AppLayout`, Grocery branding, module initialization badge, and 6 informational planned capability cards.
- Added semantic `--grocery-*` light/dark color tokens to `resources/css/app.css`.
- Created `docs/UI_DESIGN_SYSTEM.md` and updated `AGENTS.md` with permanent frontend design rules.

### Verification Results
- `php artisan module:list`: `[Enabled] Grocery`
- `php artisan route:list --path=grocery`: `GET|HEAD grocery -> grocery.dashboard`
- `php artisan test`: 26 existing tests passed; `php artisan test Modules/Grocery/tests/Feature/GroceryDashboardTest.php`: 2 tests (8 assertions) passed.
- `npm.cmd run build`: succeeded.

---

## G005 — Responsive Application Layout and Grocery Navigation
- **Status:** Completed
- **Date:** 2026-11-30

### Shared Application Shell & Components
- Created `resources/js/types/navigation.ts` (`ModuleShellConfig`, `NavSection`, `NavGroup`, `NavItem`).
- Extended `AppLayout`, `AppSidebarLayout`, `AppSidebar`, and `AppSidebarHeader` to accept optional `moduleConfig` without breaking core starter kit pages.
- Created reusable header/UI components: `NavigationSearch` (`Ctrl+K`), `ModuleSwitcher`, `ShopSelector` (inactive placeholder until G008), `NotificationMenu`, `PageHeader`, `EmptyState`, and `LoadingSkeleton`.

### Grocery Layout & Navigation
- Created `Modules/Grocery/resources/js/config/navigation.ts` with the full roadmap hierarchy (`WORKSPACE`, `PRODUCT MANAGEMENT`, `BUSINESS OPERATIONS`, `RELATIONSHIPS`, `FINANCIAL MANAGEMENT`, `ANALYTICS`, `ADMINISTRATION`), with only `/grocery` enabled and unimplemented items marked `disabled: true` (`Soon`).
- Created `Modules/Grocery/resources/js/layouts/GroceryLayout.tsx` and integrated `Modules/Grocery/resources/js/pages/Dashboard/Index.tsx`.

### Verification Results
- `npm.cmd run build`: passed (`4.67s`).
- `php artisan test`: `26 passed (63 assertions)`.
- `php artisan test Modules/Grocery/tests/Feature/GroceryDashboardTest.php`: `2 passed (22 assertions)`.
- `npx.cmd tsc --noEmit`: 0 new TypeScript errors.

---

## G006 — Shared Authentication and Account Management
- **Status:** Completed
- **Date:** 2026-11-30

### Backend & Database
- Added `database/migrations/2026_11_30_000001_add_phone_to_users_table.php` (`phone` nullable `string(20)`).
- Created `app/Support/PhoneNormalizer.php` for Bangladesh mobile normalization (`+8801XXXXXXXXX`).
- Updated `User::$fillable`, `RegisteredUserController`, and `ProfileUpdateRequest` to validate and normalize optional `phone`.

### Frontend & UI
- Created `resources/js/components/password-input.tsx` (accessible show/hide toggle).
- Created `resources/js/layouts/auth/auth-split-layout.tsx` and wired `auth-layout.tsx` to it.
- Updated `login.tsx` and `register.tsx` with `PasswordInput` and optional `phone` field.

### Verification Results
- `php artisan migrate --no-interaction`: `2026_11_30_000001_add_phone_to_users_table` applied.
- `php artisan test`: `28 passed (68 assertions)` (including 2 new Bangladesh phone registration tests).
- `php artisan test Modules/Grocery/tests/Feature/GroceryDashboardTest.php`: `2 passed (22 assertions)`.
- `npm.cmd run build`: passed (`4.98s`).

---

## G007 — Shared Business Management and Onboarding
- **Status:** Completed
- **Date:** 2026-11-30

### Backend & Database
- Created `Modules/Business` (`[Enabled] Business`).
- Migrated `businesses` and `business_users` tables to `saas_erp`.
- Implemented `Business`, `BusinessUser`, `BusinessStatus`, `BusinessRole`, `MembershipStatus`, `CreateBusinessAction`, `BusinessContextService`, `BusinessPolicy`, and `EnsureActiveBusiness` (`business.active` middleware).
- Added sole-owner account deletion protection in `ProfileController@destroy`.
- Shared `business.current` and `business.list` via `HandleInertiaRequests`; enforced `business.active` on `/grocery`.

### Frontend & UI
- Created `resources/js/components/business-switcher.tsx` and integrated it into `AppSidebarHeader`.
- Created `Modules/Business` pages: `Onboarding/Index`, `Businesses/Index`, `Businesses/Create`, `Businesses/Show`, `Businesses/Edit`.

### Verification Results
- `php artisan test`: `28 passed (70 assertions)`.
- `php artisan test Modules/Business/tests/Feature/BusinessManagementTest.php`: `6 passed (17 assertions)`.
- `php artisan test Modules/Grocery/tests/Feature/GroceryDashboardTest.php`: `3 passed (24 assertions)`.
- `npm.cmd run build`: passed.

---

## G008 — Multi-Shop Management System
- **Status:** Completed
- **Date:** 2026-11-30

### Backend & Database
- Migrated `shops` table in `Modules/Business` with unique `(business_id, code)` and `(business_id, slug)` constraints.
- Implemented `Shop`, `ShopType`, `ShopStatus`, `CreateShopAction`, `ShopContextService`, `ShopPolicy`, `StoreShopRequest`, `UpdateShopRequest`, and `ShopController`.
- Shared `shop.current` and `shop.list` via `HandleInertiaRequests`.

### Frontend & Integration
- Upgraded `resources/js/components/shop-selector.tsx` with live shop switching, `Manage Shops`, and `Create Shop`.
- Enabled `Shops` link (`/businesses/shops`) in `Modules/Grocery/resources/js/config/navigation.ts`.
- Created `Modules/Business/resources/js/pages/Shops/{Index,Create,Show,Edit}.tsx`.

### Verification Results
- `php artisan test`: `28 passed (70 assertions)`.
- `php artisan test Modules/Business/tests/Feature/ShopManagementTest.php`: `5 passed (15 assertions)`.
- `php artisan test Modules/Grocery/tests/Feature/GroceryDashboardTest.php`: `3 passed (26 assertions)`.
- `npm.cmd run build`: passed.

---

## G009 — Warehouse and Stock Location Management
- **Status:** Completed
- **Date:** 2026-11-30

### Backend & Database
- Migrated `warehouses` table in `Modules/Business` with unique `(business_id, code)` constraint.
- Implemented `Warehouse`, `WarehouseType`, `WarehouseStatus`, `CreateWarehouseAction`, `WarehouseContextService`, `WarehousePolicy`, `StoreWarehouseRequest`, `UpdateWarehouseRequest`, and `WarehouseController`.

### Frontend & Integration
- Enabled `Warehouses` link (`/businesses/warehouses`) in `Modules/Grocery/resources/js/config/navigation.ts`.
- Created `Modules/Business/resources/js/pages/Warehouses/{Index,Create,Show,Edit}.tsx`.

### Verification Results
- `php artisan test`: `28 passed (70 assertions)`.
- `php artisan test Modules/Business/tests/Feature/WarehouseManagementTest.php`: `5 passed (15 assertions)`.
- `npm.cmd run build`: passed.

---

## G010 — Tenant, Shop and Warehouse Data Isolation
- **Status:** Completed
- **Date:** 2026-11-30

### Security & Architecture
- Created `Modules/Business/app/Concerns/BelongsToBusiness.php`.
- Created `EnsureActiveShop` (`shop.active`) and `VerifyBusinessContext` (`business.context.verify` for stale-tab `context_business_id` protection) middleware.
- Created `docs/TENANCY_ARCHITECTURE.md`, `docs/SECURITY_CHECKLIST.md`, and `docs/PHASE_01_COMPLETION.md`.

### Verification Results
- `php artisan test`: `28 passed (70 assertions)`.
- `php artisan test Modules/Business/tests/Feature/TenantIsolationTest.php`: `5 passed (15 assertions)`.
- `npm.cmd run build`: passed.

---

## G009.1 — Shared ERP Layout Unification and UI Consistency
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Created `resources/js/config/modules.ts` (`resolveActiveModuleConfig()`) and updated `AppSidebarLayout` to default to the active module config when `moduleConfig` is omitted.
- Unified sidebar, topbar, `NavigationSearch`, `BusinessSwitcher`, `ModuleSwitcher`, `ShopSelector`, `AppearanceToggleDropdown`, and `NotificationMenu` across all `Grocery` and `Business` (`Businesses`, `Shops`, `Warehouses`) pages.
- Created `docs/SHARED_LAYOUT_ARCHITECTURE.md` and updated `AGENTS.md` with permanent unified shell rule.

### Verification Results
- `php artisan test`: `28 passed (70 assertions)`.
- `npm.cmd run build`: passed.

---

## G011 — Grocery Product Category Management
- **Status:** Completed
- **Date:** 2026-11-30

### Backend & Database
- Migrated `grocery_categories` table in `Modules/Grocery` with unique `(business_id, code)` and `(business_id, slug)` constraints.
- Implemented `Category`, `CategoryStatus`, `CreateCategoryAction`, `CategoryPolicy`, `StoreCategoryRequest`, `UpdateCategoryRequest`, and `CategoryController` (including optional Bangladesh template import).

### Frontend & Integration
- Enabled `Categories` link (`/grocery/categories`) in `Modules/Grocery/resources/js/config/navigation.ts`.
- Created `Modules/Grocery/resources/js/lib/category-icons.ts`, `CategoryForm.tsx`, and `Categories/{Index,Create,Show,Edit}.tsx`.

### Verification Results
- `php artisan test Modules/Grocery/tests/Feature/CategoryManagementTest.php`: `6 passed (22 assertions)`.
- `php artisan test`: `28 passed (70 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-001 — Global Theme, Colored Sidebar and Gradient Background
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Extended `resources/js/hooks/use-appearance.tsx` and `resources/js/components/appearance-dropdown.tsx` with 5 validated theme palettes (`emerald`, `indigo`, `ocean`, `violet`, `teal`) persisted in `localStorage` (`themeColor`) via `data-theme`.
- Added `--theme-sidebar-gradient` and `--theme-workspace-gradient` (light & dark) in `resources/css/app.css`.
- Styled `[data-sidebar="sidebar"]` with theme-colored gradient, white/mint navigation text, and accessible hover/active states.
- Applied `.erp-workspace-bg` to `AppContent` (`resources/js/components/app-content.tsx`) and translucent backdrop blur to `AppSidebarHeader`.

### Verification Results
- `php artisan test`: `28 passed (70 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-002 — Dynamic Color Theme and Appearance Settings
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Added `color_theme` and `appearance_mode` columns to `users` (`2026_11_30_000002_add_appearance_preferences_to_users_table`).
- Created `AppearanceController` (`PATCH /settings/appearance`), `resources/js/config/themes.ts`, and `resources/js/components/appearance/theme-card.tsx`.
- Extended `resources/js/pages/settings/appearance.tsx` with Display Mode selector, 5 live-preview Theme Cards, **Save Preferences**, and **Reset to Default**.
- Created `docs/THEME_ARCHITECTURE.md` and `tests/Feature/Settings/AppearanceUpdateTest.php`.

### Verification Results
- `php artisan test`: `31 passed (76 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-003 — Premium UI Enhancement, Text Visibility and Functionality Fixes
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Deepened all 5 theme palettes (`emerald`, `indigo`, `ocean`, `violet`, `teal`) in `resources/css/app.css` and `resources/js/config/themes.ts`.
- Bound `--primary`, `--primary-foreground`, and `--ring` to `var(--theme-primary)` so primary buttons follow the selected theme.
- Enforced high-contrast `#FFFFFF` / `#E2E8F0` / `#CBD5E1` foregrounds on `[data-sidebar="sidebar"]` (including `NavUser` and `SidebarGroupLabel`).
- Added `success`, `info`, and `warning` variants to `resources/js/components/ui/button.tsx`.
- Created `docs/UI_QUALITY_AUDIT.md`.

### Verification Results
- `php artisan test`: `31 passed (77 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-004 — Premium Colorful Topbar Enhancement
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Added `--theme-topbar-gradient` for all 5 themes (`emerald`, `indigo`, `ocean`, `violet`, `teal`) in `resources/css/app.css`.
- Added `.erp-topbar` styling with high-contrast white foregrounds and translucent interactive controls (`rgba(255, 255, 255, 0.1)`).
- Updated `resources/js/components/app-sidebar-header.tsx` with `erp-topbar sticky top-0 z-30 shadow-xs`.

### Verification Results
- `php artisan test`: `31 passed (77 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-005 — Independent Topbar Customization and Text Contrast Fix
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Added `topbar_theme` (`midnight` default) and `topbar_style` (`gradient` default) to `users` (`2026_11_30_000003_add_topbar_preferences_to_users_table`).
- Added 10 independent topbar palettes (`white`, `midnight`, `emerald`, `royal-blue`, `purple`, `rose`, `amber`, `teal`, `soft-blue`, `soft-mint`) in `resources/js/config/themes.ts` and `resources/css/app.css` with automatic WCAG AA foreground contrast.
- Extended `useAppearance`, `AppearanceController`, and `resources/js/pages/settings/appearance.tsx` with independent Topbar Color & Solid/Gradient Style controls.

### Verification Results
- `php artisan test`: `31 passed (77 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-005.1 — Fix Dynamic Topbar Theme and Text Visibility
- **Status:** Completed
- **Date:** 2026-11-30

### Root Cause & Fix
- `text-muted-foreground` and `bg-muted` utility classes on `NavigationSearch`, `ModuleSwitcher`, `BusinessSwitcher`, `ShopSelector`, and `Breadcrumbs` overrode `--topbar-foreground` inside `.erp-topbar`.
- Updated `.erp-topbar` rules in `resources/css/app.css` to enforce `var(--topbar-foreground)` and `var(--topbar-control-*)` across all topbar buttons, spans, SVGs, breadcrumbs, and `<kbd>` shortcut badges, while keeping portal-rendered dropdowns isolated.

### Verification Results
- `php artisan test`: `31 passed (77 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-005.2 — Add Match Sidebar Theme Option to Topbar Settings
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Added `topbar_color_mode` (`match_sidebar` | `independent`, default `independent`) to `users` (`2026_11_30_000004_add_topbar_color_mode_to_users_table`).
- Extended `useAppearance` to dynamically resolve `data-topbar` from `themeColor` when `topbarColorMode === 'match_sidebar'` without overwriting the saved `topbarTheme`.
- Added `[data-topbar='indigo']`, `[data-topbar='ocean']`, and `[data-topbar='violet']` palettes in `resources/css/app.css`.
- Added **Match Sidebar Theme** (`Link2`) and **Independent Topbar Color** (`Unlink`) cards to `resources/js/pages/settings/appearance.tsx`.

### Verification Results
- `php artisan test`: `31 passed (77 assertions)`.
- `npm.cmd run build`: passed.

---

## G012 — Grocery Product Subcategory Management
- **Status:** Completed
- **Date:** 2026-11-30

### Backend & Hierarchy
- Reused `grocery_categories` (`parent_id`) for a two-level hierarchy.
- Extended `Category` (`scopeSubcategories`, `isRoot`, `isSubcategory`, `isEffectivelyActive`) and `CreateCategoryAction` (validates same-business, active, root-only parent).
- Created `StoreSubcategoryRequest`, `UpdateSubcategoryRequest`, and `SubcategoryController`.

### Frontend & Integration
- Enabled `Subcategories` link (`/grocery/subcategories`) in `Modules/Grocery/resources/js/config/navigation.ts`.
- Created `Modules/Grocery/resources/js/pages/Subcategories/{Index,Create,Show,Edit}.tsx` with Tree (Expand/Collapse All), Grid, and Table views.

### Verification Results
- `php artisan test Modules/Grocery/tests/Feature/SubcategoryManagementTest.php`: `4 passed (13 assertions)`.
- `php artisan test Modules/Grocery/tests/Feature/CategoryManagementTest.php`: `6 passed (22 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-006 — Fix Global Layout, Scrolling and Topbar Overlap
- **Status:** Completed
- **Date:** 2026-11-30

### Root Cause & Fix
- `AppContent` (`SidebarInset`) previously used `min-h-dvh` with document-level scrolling and a `sticky top-2` header, allowing scrolled page content to pass behind the rounded topbar.
- Bounded `AppContent` to `h-dvh flex flex-col overflow-hidden`, placed `AppSidebarHeader` as a non-scrolling `shrink-0` flex row, and wrapped `{children}` in `AppSidebarLayout` inside `<div className="erp-scroll-region min-h-0 flex-1 overflow-x-hidden overflow-y-auto" scroll-region="">`.
- Added slim, theme-aware scrollbar styling for `[data-sidebar='content']` and `.erp-scroll-region` in `resources/css/app.css`.

### Verification Results
- `php artisan test`: `31 passed (77 assertions)`.
- `npm.cmd run build`: passed.

---

## UI-007 — Modern Minimal Category and Subcategory Management UI Redesign
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Created `resources/js/components/status-switch.tsx` (accessible `role="switch"` calling `PATCH` status route, showing muted `Archived` badge for archived records).
- Updated `CategoryController@index` to include `description` and `children_count`.
- Redesigned `Categories/Index.tsx` (larger cards with icon containers, EN/BN names, code & subcategory count badges, `StatusSwitch`, `Edit` + `MoreHorizontal` dropdown with `View Details` & `Archive`, and improved table view).
- Redesigned `Subcategories/Index.tsx` (compact cards/rows with visible Parent Category badge, `StatusSwitch`, `Edit` + `MoreHorizontal` dropdown, and Tree / Grid / Table views).

### Verification Results
- `php artisan test Modules/Grocery/tests/Feature/CategoryManagementTest.php Modules/Grocery/tests/Feature/SubcategoryManagementTest.php`: `10 passed (39 assertions)`.
- `npm.cmd run build`: passed.

---

## G012.1 — Bangladesh Grocery Subcategory Seeder
- **Status:** Completed
- **Date:** 2026-11-30

### Changes
- Created `Modules/Grocery/app/Services/BangladeshSubcategoryTemplates.php` (18 parent groups, 94 Bangladeshi grocery subcategories with semantic icons and colors).
- Created `Modules/Grocery/database/seeders/GrocerySubcategorySeeder.php` (idempotent, business-scoped).
- Added `SubcategoryController@importTemplates` (`POST /grocery/subcategories/import-templates`) and **Import BD Subcategories** button on `Subcategories/Index.tsx`.

### Verification Results
- `php artisan test Modules/Grocery/tests/Feature/SubcategoryManagementTest.php`: `4 passed (13 assertions)`.
- `npm.cmd run build`: passed.

---

## G013 — Grocery Product Brand Management
- **Status:** Completed
- **Date:** 2026-11-30

### Backend & Database
- Migrated `grocery_brands` table in `Modules/Grocery` with unique `(business_id, code)` and `(business_id, slug)` constraints.
- Implemented `Brand`, `CreateBrandAction` (`BRD-0001`), `BrandPolicy`, `StoreBrandRequest`, `UpdateBrandRequest`, `BrandController`, `BangladeshBrandTemplates` (21 BD brands), and `GroceryBrandSeeder`.

### Frontend & Integration
- Enabled `Brands` link (`/grocery/brands`) in `Modules/Grocery/resources/js/config/navigation.ts`.
- Created `BrandForm.tsx` and `Brands/{Index,Create,Show,Edit}.tsx` with `StatusSwitch`, `StatCard`s, and **Import BD Brands** button.

### Verification Results
- `php artisan module:seed Grocery --class=GrocerySubcategorySeeder` & `GroceryBrandSeeder`: completed.
- `php artisan test Modules/Grocery/tests/Feature/BrandManagementTest.php`: `5 passed (14 assertions)`.
- `npm.cmd run build`: passed.

## G039 — Grocery Purchase Unit Conversion and Acquisition Cost Normalization
- **Status:** Completed
- **Architecture:** [GROCERY_PURCHASE_UNIT_CONVERSION_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_PURCHASE_UNIT_CONVERSION_ARCHITECTURE.md)
- **Database:** `2026_12_01_000011_add_conversion_normalization_to_purchase_invoice_items_table.php` (`conversion_source`, `conversion_status`, `normalized_base_unit_cost`, `measured_weight_gross`, `measured_weight_tare`, `measured_weight_net`, `conversion_verified_at`).
- **Backend:** `PurchaseConversionService` (exact `bcmath` rational conversion, `SupplierProduct` preferred purchase unit resolution, measured-weight net calculation, stale conversion detection, draft-only `refreshItemConversion`, and G040 `getFinalizedConversionSummary` contract), integrated into `PurchaseItemService` and `PurchaseInvoiceController` (`items.refresh-conversion`, `conversion-preview`).
- **Frontend:** `PurchaseConversionCalculatorDialog` component (`Modules/Grocery/resources/js/components/purchases/PurchaseConversionCalculatorDialog.tsx`) with EN/BN labels, measured-weight mode, and normalized base-unit cost calculation.
- **Verification:** `PurchaseConversionTest` & `PurchaseItemTest` (5 passed, 28 assertions), `npm.cmd run build` succeeded.

## G040 — Grocery Purchase Stock Integration and Atomic Purchase Posting
- **Status:** Completed
- **Architecture:** [GROCERY_PURCHASE_STOCK_INTEGRATION_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_PURCHASE_STOCK_INTEGRATION_ARCHITECTURE.md)
- **Database:** `2026_12_01_000012_add_posting_fields_to_grocery_purchase_invoices_table.php` (`posting_idempotency_key`, `posting_reference`, `received_at`, `posted_at`, `posted_by`).
- **Backend:** `PurchasePostingService` (advisory `validateForPosting` + authoritative locked `post` with `InventoryService::postMovement`, idempotency, `DB::afterCommit` `LowStockMonitoringService` evaluation) and `PurchasePostingReconciliationService` (`reconcile`), wired into `PurchaseInvoiceController` (`validate-posting`, `post`, `reconcile`).
- **Frontend:** `PurchasePostingReviewDialog` (`Modules/Grocery/resources/js/components/purchases/PurchasePostingReviewDialog.tsx`).
- **Verification:** `PurchasePostingTest`, `PurchaseConversionTest`, `PurchaseItemTest` (7 passed, 37 assertions); `npm.cmd run build` succeeded.

## G041 — Grocery Purchase Expenses, Discounts and Landed Cost Management
- **Status:** Completed
- **Architecture:** [GROCERY_PURCHASE_EXPENSES_DISCOUNTS_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_PURCHASE_EXPENSES_DISCOUNTS_ARCHITECTURE.md)
- **Database:** `2026_12_01_000013_create_grocery_purchase_expense_tables.php` (`grocery_purchase_expense_categories`, `grocery_purchase_invoice_expenses`, `grocery_purchase_expense_allocations`) and `2026_12_01_000014_add_landed_cost_fields_to_purchases_tables.php`.
- **Backend:** `PurchaseExpenseCategory`, `PurchaseInvoiceExpense`, `PurchaseExpenseAllocation`, and `PurchaseLandedCostService` (line/invoice discounts, inclusive/exclusive & recoverable/nonrecoverable tax, capitalizable vs. operating expenses, largest-remainder rounding, same-variant bonus quantity normalization, separate supplier vs. third-party obligations).
- **Frontend:** `PurchaseLandedCostSummary` (`Modules/Grocery/resources/js/components/purchases/PurchaseLandedCostSummary.tsx`).
- **Verification:** `PurchaseLandedCostTest`, `PurchasePostingTest`, `PurchaseConversionTest`, `PurchaseItemTest` (11 passed, 48 assertions); `npm.cmd run build` succeeded.

## G042 — Grocery Supplier Payments, Advance Payments and Due Settlement
- **Status:** Completed
- **Architecture:** [GROCERY_SUPPLIER_PAYMENTS_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_SUPPLIER_PAYMENTS_ARCHITECTURE.md)
- **Database:** `2026_12_01_000015_create_grocery_supplier_payment_tables.php` (`grocery_payment_methods`, `grocery_financial_accounts`, `grocery_financial_account_transactions`, `grocery_supplier_payments`, `grocery_supplier_payment_tenders`, `grocery_supplier_payment_allocations`).
- **Models & Services:** `PaymentMethod`, `FinancialAccount`, `FinancialAccountTransaction`, `SupplierPayment`, `SupplierPaymentTender`, `SupplierPaymentAllocation`, and `SupplierPaymentService` (atomic posting, mixed tenders, available-funds validation, invoice due derivation, advance payment & application without duplicate cash disbursement, idempotency, and full reversal).
- **Verification:** `SupplierPaymentTest`, `PurchaseLandedCostTest`, `PurchasePostingTest`, `PurchaseConversionTest`, `PurchaseItemTest` (14 passed, 63 assertions); `npm.cmd run build` succeeded.

## G043 — Grocery Supplier Ledger and Financial Statement Management
- **Status:** Completed
- **Architecture:** [GROCERY_SUPPLIER_LEDGER_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_SUPPLIER_LEDGER_ARCHITECTURE.md)
- **Services:** `SupplierLedgerQueryService` (deterministic chronological ordering, brought-forward balance, true running balance across pagination & filters, draft exclusion, reversal history, and separate payable/debit business-wide summary).
- **Verification:** `SupplierLedgerTest`, `SupplierPaymentTest`, `PurchaseLandedCostTest`, `PurchasePostingTest`, `PurchaseConversionTest`, `PurchaseItemTest` (16 passed, 75 assertions); `npm.cmd run build` succeeded.

## G044 — Grocery Purchase Returns, Supplier Refunds and Product Replacement Management
- **Status:** Completed
- **Architecture:** [GROCERY_PURCHASE_RETURNS_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_PURCHASE_RETURNS_ARCHITECTURE.md)
- **Database:** `2026_12_01_000016_create_grocery_purchase_return_tables.php` (`grocery_purchase_returns`, `grocery_purchase_return_items`, `grocery_purchase_return_settlements`).
- **Models & Services:** `PurchaseReturn`, `PurchaseReturnItem`, `PurchaseReturnSettlement`, and `PurchaseReturnService` (`PR-000001` numbering, atomic `dispatch()` with `InventoryService::postMovement`, `recordCreditNote()`, `applyCreditToInvoice()`, `recordRefund()`, `receiveReplacement()`, idempotency, and over-return protection).
- **Verification:** `PurchaseReturnTest`, `SupplierLedgerTest`, `SupplierPaymentTest`, `PurchaseLandedCostTest`, `PurchasePostingTest`, `PurchaseConversionTest`, `PurchaseItemTest` (18 passed, 86 assertions); `npm.cmd run build` succeeded.

## G045 — Grocery Purchase Orders, Goods Receiving and Procurement Management
- **Status:** Completed (Phase 04: 11/11 tasks, 100%; Overall: 45/125 tasks, 36%)
- **Architecture:** [GROCERY_PURCHASE_ORDERS_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_PURCHASE_ORDERS_ARCHITECTURE.md), [GROCERY_GOODS_RECEIVING_ARCHITECTURE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_GOODS_RECEIVING_ARCHITECTURE.md), [PHASE_04_COMPLETION.md](file:///e:/xampp/htdocs/saas-erp/docs/PHASE_04_COMPLETION.md)
- **Database:** `2026_12_01_000017_create_grocery_purchase_order_tables.php` (`grocery_purchase_orders`, `grocery_purchase_order_items`, `grocery_goods_receipts`, `grocery_goods_receipt_items`, `grocery_purchase_invoice_receipt_matches`).
- **Models & Services:** `PurchaseOrder`, `PurchaseOrderItem`, `GoodsReceipt`, `GoodsReceiptItem`, `PurchaseInvoiceReceiptMatch`, `PurchaseOrderService`, and `GoodsReceiptService` (`PO-000001`, `GRN-000001`, partial receiving, mutually exclusive quantity disposition, atomic `InventoryService::postMovement`, three-way matching with price variance detection, and order closure).
- **Verification:** `PurchaseOrderAndReceivingTest` + all G038–G044 tests (20 passed, 96 assertions); `npm.cmd run build` succeeded.

## G045.1 — Phase 04 Sidebar Navigation, Route Integration and Active Menu Correction
- **Status:** Completed
- **Documentation:** [GROCERY_PHASE_04_NAVIGATION_CORRECTION.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_PHASE_04_NAVIGATION_CORRECTION.md)
- **Changes:** Fixed overlapping `startsWith` active route matching in `resources/js/components/app-sidebar.tsx` using `normalizePath()` + `bestMatchHref` specificity; enabled `Purchase Orders`, `Goods Receiving`, `Purchase Returns`, `Supplier List`, `Supplier Ledger`, and `Supplier Payments` in `Modules/Grocery/resources/js/config/navigation.ts`; added `Phase04NavigationController`, routes, and Inertia pages.
- **Verification:** `Phase04NavigationTest` + all G038–G045 tests (21 passed, 101 assertions); `npm.cmd run build` succeeded.

## G045.2 — Purchase and Supplier Management Demonstration Dataset
- **Status:** Completed
- **Seeder & Command:** `GroceryPurchaseSupplierDemoSeeder` and `SeedPurchaseSupplierDemoCommand` (`grocery:seed-purchase-supplier-demo` with `--business`, `--dry-run`, `--post`).
- **Documentation:** [GROCERY_PURCHASE_SUPPLIER_DEMO_GUIDE.md](file:///e:/xampp/htdocs/saas-erp/docs/GROCERY_PURCHASE_SUPPLIER_DEMO_GUIDE.md).
- **Verification:** All 21 Phase 04 tests (101 assertions) passing; `npm.cmd run build` succeeded.

## G045.7 — Phase 04 Full Implementation Audit, Gap Correction and End-to-End Verification
- **Status:** Completed
- **Audit Document:** [PHASE_04_FULL_IMPLEMENTATION_AUDIT.md](file:///e:/xampp/htdocs/saas-erp/docs/PHASE_04_FULL_IMPLEMENTATION_AUDIT.md)
- **Changes:** Added `closePurchaseOrder`, `storePurchaseReturn`, and `reverseSupplierPayment` endpoints & UI controls; added the 17 permanent Phase 04 completion rules to `AGENTS.md`.
- **Verification:** All 21 Phase 04 tests (101 assertions) passing; `npm.cmd run build` succeeded.

## G045.8 & Addendum — Products, Suppliers, Inventory, Purchases UI Redesign & Global Create/Edit Consistency
- **Status:** Completed
- **Shared UI Primitives:** `resources/css/app.css` (`.erp-animate-in`, `.erp-surface` with `prefers-reduced-motion`), `resources/js/components/page-header.tsx` (`PageHeader` with icon & accent tokens), `resources/js/components/erp-ui.tsx` (`ErpSectionCard`, `ErpFilterBar`).
- **Shared Form Components:** `SupplierForm.tsx`, `UnitConversionForm.tsx`, `OpeningStockForm.tsx`, `BatchForm.tsx`, plus existing `ProductForm.tsx`, `CategoryForm.tsx`, `BrandForm.tsx`, `UnitForm.tsx`.
- **Backend & Safety:** Updated `SupplierController` (`store`, `edit`, `update`) and `SupplierService::updateSupplier` to load primary contacts/addresses, validate all G035 fields, and preserve omitted fields (`array_key_exists`) without null overwrites; added 10 permanent Create/Edit rules to `AGENTS.md`.
- **Verification:** `CreateEditConsistencyTest` + 10 Grocery feature test suites (`30 passed, 207 assertions`); `npm.cmd run build` succeeded in `7.76s`.

## G046 — Grocery Customer Directory, Optional Walk-in Customer & Personal Data Protection
- **Status:** Completed
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_CUSTOMER_MANAGEMENT_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_MANAGEMENT_ARCHITECTURE.md)
- **Database:** `2026_12_01_000018_create_grocery_customers_table.php` & `2026_12_01_000019_upgrade_grocery_customers_and_create_related_tables.php` (`grocery_customers`, `grocery_customer_contacts`, `grocery_customer_addresses`, `grocery_customer_documents`, `grocery_customer_audit_logs`).
- **Backend:** `Customer`, `CustomerContact`, `CustomerAddress`, `CustomerDocument`, `CustomerAuditLog`, `CustomerPolicy`, `CustomerService` (concurrency-safe `CUS-000001` numbering, `PhoneNormalizer`, duplicate-phone warnings, idempotent `ensureWalkInCustomer`, PII masking), `CustomerImportExportService` (XLSX/CSV template, dry-run, create/update, formula-injection protection), `CustomerController`, and `GroceryCustomerDemoSeeder` (`grocery:seed-customer-demo`).
- **Frontend:** Shared 8/4-column `CustomerForm` with Live Customer Preview, `Customers/{Index,Create,Edit,Show}.tsx` (Table/Card views, sorting, filters, Import/Export dialogs, Contacts/Addresses/Documents/Audit tabs, and G047–G052 placeholders), and enabled `Customer List` & `New Customer` in `navigation.ts`.
- **Verification:** `CustomerManagementTest`, `CreateEditConsistencyTest`, `SupplierManagementTest` (`10 passed, 107 assertions`); `npm.cmd run build` succeeded in `9.04s`.

## G047 — Dynamic Customer Groups, Classification and Pricing Preferences
- **Status:** Completed
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_CUSTOMER_GROUPS_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_GROUPS_ARCHITECTURE.md)
- **Database:** `2026_12_01_000020_create_grocery_customer_groups_tables.php` (`grocery_customer_groups`, `grocery_customers.customer_group_id`, `grocery_customer_group_membership_history`).
- **Backend:** `CustomerGroup`, `CustomerGroupMembershipHistory`, `CustomerGroupPolicy` (registered in `GroceryServiceProvider`), `CustomerGroupService` (concurrency-safe `CGR-000001` numbering, default-group uniqueness, template seeding, bulk assignment, walk-in protection), `CustomerGroupPricingService` (deterministic retail/wholesale + shop override resolution), `CustomerGroupController`, and `GroceryCustomerGroupDemoSeeder`.
- **Frontend:** Shared `CustomerGroupForm` with Live Group Preview, `CustomerGroups/{Index,Create,Edit,Show}.tsx` (Card/Table views, bulk assignment, read-only Pricing Preview, assignment history), and `Customer Groups` enabled in `navigation.ts`.
- **Verification:** `CustomerGroupManagementTest` & `CustomerManagementTest` (`7 passed, 72 assertions`); `npm.cmd run build` succeeded in `19.06s`.

## G048 — Customer Opening Balance & Customer Financial Account Foundation
- **Status:** Completed
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_CUSTOMER_OPENING_BALANCE_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_OPENING_BALANCE_ARCHITECTURE.md), [GROCERY_CUSTOMER_ACCOUNT_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_ACCOUNT_ARCHITECTURE.md)
- **Database:** `2026_12_01_000021_create_grocery_customer_opening_balances_tables.php` (`grocery_customer_opening_balances`, `grocery_customer_account_entries`, `grocery_customer_receivable_obligations`, `grocery_customer_advance_credits`, `grocery_customer_account_projections`).
- **Backend:** `CustomerOpeningBalance`, `CustomerAccountEntry`, `CustomerReceivableObligation`, `CustomerAdvanceCredit`, `CustomerAccountProjection`, `CustomerOpeningBalancePolicy`, `CustomerAccountService` (`COB-000001` numbering, atomic posting, idempotency, walk-in protection, safe reversal), and `CustomerOpeningBalanceController`.
- **Frontend:** Shared 8/4-column `CustomerOpeningBalanceForm`, `CustomerOpeningBalances/{Index,Create,Edit,Show}.tsx`, and `Opening Balance` enabled in `navigation.ts`.
- **Verification:** `CustomerOpeningBalanceTest`, `CustomerGroupManagementTest`, `CustomerManagementTest` (`9 passed, 89 assertions`); `npm.cmd run build` succeeded.

## G049 — Customer Credit Limits, Credit Policies & Credit Validation Engine
- **Status:** Completed
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_CUSTOMER_CREDIT_CONTROL_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_CREDIT_CONTROL_ARCHITECTURE.md)
- **Database:** `2026_12_01_000022_create_grocery_customer_credit_control_tables.php` (`grocery_business_credit_settings`, `grocery_customer_group_credit_policies`, `grocery_customer_credit_policies`, `grocery_customer_credit_policy_history`).
- **Backend:** `BusinessCreditSetting`, `CustomerGroupCreditPolicy`, `CustomerCreditPolicy`, `CustomerCreditPolicyHistory`, `CustomerCreditPolicyPolicy`, `CustomerCreditPolicyResolver`, `CustomerCreditValidationService` (`bcmath` scale 6, `Asia/Dhaka` due dates, overdue/grace rules), `CustomerCreditControlService`, and `CustomerCreditController`.
- **Frontend:** `CustomerCreditLimits/{Index,Edit}.tsx` (utilization bars, policy editor, read-only Credit Check tool, suspension/reinstatement, policy history) and `Credit Limits` enabled in `navigation.ts`.
- **Verification:** `CustomerCreditControlTest`, `CustomerOpeningBalanceTest`, `CustomerGroupManagementTest`, `CustomerManagementTest` (`10 passed, 102 assertions`); `npm.cmd run build` succeeded.

## G050 — Customer Ledger, Financial History, Due Aging & Reconciliation
- **Status:** Completed
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_CUSTOMER_LEDGER_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_LEDGER_ARCHITECTURE.md)
- **Backend:** `CustomerLedgerQueryService` (brought-forward balance, deterministic running balances, due aging buckets, `Asia/Dhaka` boundaries), `CustomerAccountReconciliationService` (read-only cross-table verification), and `CustomerLedgerController` (`index`, `export`).
- **Frontend:** `Customers/Ledger/Index.tsx` (Account Statement, Outstanding Dues, Advances, Due Aging, Reconciliation tabs, A4 print, CSV export) and `Customer Ledger` enabled in `navigation.ts`.
- **Verification:** `CustomerLedgerTest` + G046–G049 suites (`11 passed, 119 assertions`); `npm.cmd run build` succeeded.

## G049.1 — Customer Credit Limits Interface Completion & Data Visibility Audit
- **Status:** Completed
- **Date:** 2026-12-01
- **Root Cause & Fix:** Verified `saas_erp` had 0 non-walk-in customers and 0 credit policies; fixed `CustomerCreditController::index` to filter before pagination, include all non-walk-in customers (even without policies), and pass `allCustomers`, `businessSettings`, and `recentHistory`.
- **Frontend & Demo:** Upgraded `CustomerCreditLimits/Index.tsx` with `All Customers`, `Credit Check`, `Business Defaults`, and `Policy History` tabs, `Configure Credit Policy` action, and functional `New Customer` / `Clear Filters` empty states; added `GroceryCustomerCreditDemoSeeder`.
- **Verification:** `11 passed (119 assertions)`; `npm.cmd run build` succeeded.

## G052 — Customer Statements, Financial Reports & Phase 05 Audit
- **Status:** Completed (Phase 05: G046–G050, G052 completed; G051 Due Collection pending)
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_CUSTOMER_STATEMENTS_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_STATEMENTS_ARCHITECTURE.md), [PHASE_05_COMPLETION.md](file:///d:/laragon/www/saas-erp/docs/PHASE_05_COMPLETION.md), [GROCERY_CUSTOMER_MODULE_COMPLETION_AUDIT.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_MODULE_COMPLETION_AUDIT.md)
- **Backend:** `CustomerStatementService` & `CustomerStatementController` (`index`, `export` CSV/XLSX).
- **Frontend:** `Customers/Statements/Index.tsx` and `Customer Statements` enabled in `navigation.ts`.
- **Verification:** `CustomerStatementTest` + G046–G050 suites (`12 passed, 134 assertions`); `npm.cmd run build` succeeded.

## G053 — Professional Grocery POS Interface & Sales Workspace Foundation
- **Status:** Completed
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_POS_INTERFACE_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_POS_INTERFACE_ARCHITECTURE.md)
- **Backend:** `PosWorkspaceService` (selling warehouse resolution, active variant catalog, `StockBalance` availability, `CustomerGroupPricingService` read-only pricing) and `PosController` (`index`, `catalog`).
- **Frontend:** Dedicated 60/40 `Pos/Index.tsx` workspace (header, search/barcode bar, category pills, product cards, customer selector, non-posting draft cart, mobile drawer, theme toggle, keyboard shortcuts) and `Point of Sale` enabled in `navigation.ts`.
- **Verification:** `PosWorkspaceTest` (`1 passed, 18 assertions`); `npm.cmd run build` succeeded in `11.05s`.

## G051.1 — Customer Due Collection, Advance Receipts & Applications
- **Status:** Completed (Phase 05: 7/7 tasks G046–G052 completed)
- **Date:** 2026-12-01
- **Architecture:** [GROCERY_CUSTOMER_DUE_COLLECTION_ARCHITECTURE.md](file:///d:/laragon/www/saas-erp/docs/GROCERY_CUSTOMER_DUE_COLLECTION_ARCHITECTURE.md)
- **Database:** `2026_12_01_000023_create_grocery_customer_collections_tables.php` (`grocery_customer_collections`, `grocery_customer_collection_tenders`, `grocery_customer_collection_allocations`).
- **Backend:** `CustomerCollection`, `CustomerCollectionTender`, `CustomerCollectionAllocation`, `CustomerCollectionPolicy`, `CustomerCollectionService` (`CDC-000001` numbering, atomic tender inflows, oldest-first/manual obligation settlement, advance application without cash movement, excess-to-advance, idempotency), and `CustomerCollectionController`.
- **Frontend:** `CustomerCollections/{Index,Create,Show}.tsx` and `Due Collection` enabled in `navigation.ts` (removed `Soon`).
- **Verification:** `CustomerCollectionTest` + all Phase 05 suites (`13 passed, 141 assertions`); `npm.cmd run build` succeeded in `13.72s`.
