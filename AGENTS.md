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

## Pricing & Costing Rules
11. **Dynamic Purchase-Based Pricing:** Purchase prices are transaction-specific and may change for every purchase. Never treat a single fixed product purchase price as the authoritative historical or inventory cost. Future selling prices must support configurable purchase-cost-based pricing, and historical transactions must retain their original price and cost snapshots.
