# Grocery Phase 04 Navigation Correction (G045.1)

## 1. Root Causes Fixed
1. **Multiple Active Menu Highlighting:** `resources/js/components/app-sidebar.tsx` used `currentUrl.startsWith(item.href)` without sibling specificity, causing `/grocery/purchases/create` to highlight both `Purchase List` (`/grocery/purchases`) and `New Purchase` (`/grocery/purchases/create`). Replaced with `normalizePath()` + `isRouteMatch()` + longest-matching-sibling (`bestMatchHref`) resolution.
2. **Obsolete `Soon` Labels & Missing `Goods Receiving`:** `Modules/Grocery/resources/js/config/navigation.ts` had static `disabled: true, badge: 'Soon'` on `Purchase Orders`, `Purchase Returns`, `Supplier List`, `Supplier Ledger`, and `Supplier Payments`, and omitted `Goods Receiving`. All 6 entries are now enabled and wired to `Phase04NavigationController` routes and Inertia pages.

## 2. Permanent Navigation Rules
1. Every completed user-facing task must have an accessible authorized navigation entry.
2. Completed features must not retain obsolete `Soon` labels.
3. Every enabled menu must navigate to an actual working authorized interface.
4. Only one intended leaf menu may be active at a time.
