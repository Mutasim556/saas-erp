# Shop Architecture

## 1. Overview
Multi-shop management lives inside `Modules/Business` (`Shop`, `ShopType`, `ShopStatus`, `CreateShopAction`, `ShopContextService`, `ShopPolicy`, `ShopController`).

## 2. Database Schema (`shops`)
- Scoped by `business_id` (`businesses.id`) with `created_by` (`users.id`).
- Unique composite indexes: `(business_id, code)` and `(business_id, slug)`.
- Statuses: `active`, `inactive`, `archived`. Types: `retail`, `wholesale`, `both`.

## 3. Primary Shop & Context Rules
- First active shop created under a business automatically becomes `is_primary = true`.
- `CreateShopAction` locks the parent `Business` row (`lockForUpdate()`) inside `DB::transaction` and provides the central integration point for future subscription shop quota checks.
- `ShopContextService` resolves `session('active_shop_id')` against the current authorized `Business` and `ShopStatus::Active`, falling back to the primary active shop.
- Switching businesses via `BusinessContextService::switchTo()` clears `active_shop_id`.
