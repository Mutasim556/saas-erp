# Grocery POS Interface Architecture (G053)

## 1. Workspace & Layout
- Dedicated full-height (`h-dvh`) POS workspace at `/grocery/pos` (`grocery.pos.index`) with `PosController` and `PosWorkspaceService`.
- 60/40 desktop split (catalog on left, customer & non-posting draft cart on right) with a responsive mobile/tablet cart drawer.
- Keyboard shortcuts: `/` or `Ctrl+K` focuses product search; `Escape` closes the mobile cart drawer.

## 2. Context, Catalog, Pricing & Non-Posting Boundary
- Resolves active `Business`, `Shop`, and eligible selling `Warehouse` (excluding `damaged` and `quarantine`).
- Displays active inventory-bearing `ProductVariant`s with `StockBalance` availability and read-only `CustomerGroupPricingService` prices.
- Cart interactions are strictly non-posting local drafts; sales posting, payments, and inventory deductions are deferred to `G060–G063`.
