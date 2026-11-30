# Tenancy Architecture

## 1. Shared Database Multi-Tenancy
- Single MySQL/MariaDB database (`saas_erp`) with strict `business_id` (and `shop_id` / `warehouse_id` where applicable) isolation.
- `Modules\Business\Concerns\BelongsToBusiness` provides `business()` and `scopeForBusiness()` for tenant-owned models.

## 2. Request-Scoped Context & Middleware
- `BusinessContextService`: resolves `session('active_business_id')` and revalidates active `BusinessUser` membership + `BusinessStatus::Active` on every request.
- `ShopContextService`: resolves `session('active_shop_id')` against the active `Business` and `ShopStatus::Active`.
- `WarehouseContextService`: resolves explicit warehouse IDs against active `Business`, `WarehouseStatus::Active`, and active `Shop` (when shop-linked).
- Middleware aliases: `business.active` (`EnsureActiveBusiness`), `shop.active` (`EnsureActiveShop`), `business.context.verify` (`VerifyBusinessContext` for stale-tab `context_business_id` protection).

## 3. File, Cache & Background Job Isolation
- **Files:** Public branding logos scoped under `businesses/{business_id}/...`; future private documents/exports must use private storage with policy checks.
- **Cache:** Tenant-scoped keys must include `business:{business_id}:...` (and `shop:{shop_id}` / `warehouse:{warehouse_id}` where applicable).
- **Jobs:** Background jobs must receive explicit `business_id` (and `shop_id`/`warehouse_id`) rather than relying on browser session state.
