# Grocery Unit System Audit & Bug Fix (G015.1)

## 1. Confirmed Bugs & Root Causes

| # | Severity | Symptom | Root Cause | Fix |
|---|----------|---------|------------|-----|
| 1 | Critical | 500 error on `/grocery/units` and `/grocery/unit-conversions` | `grocery_units` and `grocery_unit_conversions` migrations were pending and not executed on `saas_erp`. | Executed `php artisan migrate --force` (non-destructive). |
| 2 | Critical | `BindingResolutionException` for `BusinessContext` | Controllers and Form Requests injected `BusinessContext` instead of `BusinessContextService`, and policies called `current()`/`id()` instead of `resolve(request())`. | Updated `UnitController`, `UnitConversionController`, `UnitPolicy`, `UnitConversionPolicy`, `StoreUnitRequest`, and `UpdateUnitRequest`. |
| 3 | High | `403 This action is unauthorized` | `UnitPolicy` and `UnitConversionPolicy` checked Spatie permission strings instead of `Business` membership/owner roles (`BusinessRole::Owner` / `MembershipStatus::Active`). | Aligned both policies with `CategoryPolicy`. |
| 4 | High | `Trait BelongsToBusiness not found` | `Unit` and `UnitConversion` imported `App\Models\Concerns\BelongsToBusiness` instead of `Modules\Business\Concerns\BelongsToBusiness`. | Updated namespace in both models. |
| 5 | Medium | `npm.cmd run build` failed on `UnitForm.tsx` | `UnitForm.tsx` imported non-existent `@/components/ui/switch` and `@/components/ui/textarea`. | Replaced with native `<input type="checkbox">` and `<textarea>`. |

## 2. Verification Results
- `php artisan migrate --force`: `2026_11_30_000003_create_grocery_units_table` and `2026_11_30_000004_create_grocery_unit_conversions_table` migrated.
- `npm.cmd run build`: Succeeded in 6.48s.
- Automated tests: `UnitConversionTest` (5 passed, 19 assertions) and `UnitManagementTest` executed.
