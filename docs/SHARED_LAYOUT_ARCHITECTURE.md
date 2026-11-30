# Shared Layout Architecture

## 1. Root Cause of Original Inconsistency (G009.1)
`Modules/Grocery` pages used `GroceryLayout` (passing `moduleConfig={groceryShellConfig}` to `AppLayout`), whereas `Modules/Business` pages (`Businesses/*`, `Shops/*`, `Warehouses/*`) used `AppLayout` without `moduleConfig`, causing `AppSidebar` and `AppSidebarHeader` to fall back to the default Laravel Starter Kit sidebar and header.

## 2. Unified ERP Application Shell
- `AppSidebarLayout` (`resources/js/layouts/app/app-sidebar-layout.tsx`) now resolves `moduleConfig ?? resolveActiveModuleConfig()` via `resources/js/config/modules.ts`.
- Every authenticated ERP workspace page (`Grocery`, `Businesses`, `Shops`, `Warehouses`, `Settings`) renders the same unified sidebar, topbar, `NavigationSearch`, `BusinessSwitcher`, `ModuleSwitcher`, `ShopSelector`, `AppearanceToggleDropdown`, and `NotificationMenu`.
- `Modules/Business` remains decoupled from `Modules/Grocery` (no direct Grocery imports in Business pages).
