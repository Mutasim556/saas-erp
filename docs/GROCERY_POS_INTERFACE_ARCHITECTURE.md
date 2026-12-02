# Grocery POS Interface Architecture (G053 & G053.1)

## 1. Workspace & Layout
- Dedicated full-height (`h-dvh`) POS workspace at `/grocery/pos` (`grocery.pos.index`) with `PosController` and `PosWorkspaceService`.
- 60/40 desktop split (`lg:col-span-7` catalog + `lg:col-span-5` customer & non-posting draft cart) with independent `erp-scroll-region` scrolling and a responsive mobile/tablet cart drawer.
- Keyboard shortcuts: `/` or `Ctrl+K` focuses product search; `Escape` closes the mobile cart drawer.

## 2. UI Components & Theme Integration (G053.1)
- [PosHeader.tsx](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/PosHeader.tsx): Theme-aware header displaying business logo/icon, business name, `Point of Sale` badge, shop, selling warehouse, cashier, connectivity status (`Connected` / `No Network`), `AppearanceToggleDropdown` (5 themes + Light/Dark/System), and `Exit POS`.
- [PosProductCard.tsx](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/PosProductCard.tsx): Compact cards with product thumbnail or `category-icons.ts` icon/color fallback, non-duplicated product/variant labels, SKU, semantic availability badge, and resolved selling price.
- [PosProductTable.tsx](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/PosProductTable.tsx): Shared TanStack `DataTable` list mode.
- [PosCartPanel.tsx](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/resources/js/components/pos/PosCartPanel.tsx): Customer directory selector (Walk-in, group, pricing tier), compact cart rows, and UI011 gradient **Draft Advisory Subtotal** footer with preserved disabled placeholders for `Hold (G057)` and `Checkout (G060–G063)`.

## 3. Context, Catalog, Pricing & Non-Posting Boundary
- Resolves active `Business`, `Shop`, and eligible selling `Warehouse` (excluding `damaged` and `quarantine`).
- Reads `StockBalance::quantity_on_hand`, subtracts blocked/expiry-ineligible `BatchStockBalance` quantities via `ExpiryTrackingService` (G033 stock protection), evaluates `StockPolicy` low-stock thresholds, supports active `Barcode` search, and resolves read-only prices via `CustomerGroupPricingService`.
- Cart interactions are strictly non-posting local drafts; sales posting, payments, and inventory deductions remain deferred to `G060–G063`.
