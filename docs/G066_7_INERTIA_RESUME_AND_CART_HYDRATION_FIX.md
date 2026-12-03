# G066.7 — Held Sales Inertia Resume & Persistent POS Cart Hydration

## 1. Root Causes
1. **Full Browser Reload (`Modules/Grocery/resources/js/pages/HeldSales/Index.tsx`)**:
   - The Resume button used a plain `<a href="/grocery/pos?held_sale_id=...">` anchor, triggering a full HTML document reload instead of an authorized `POST` resume + Inertia navigation.
2. **Empty POS Cart (`Modules/Grocery/app/Http/Controllers/PosController.php` & `Pos/Index.tsx`)**:
   - `PosController::index()` did not read `held_sale_id` or pass `resumedHeldSale` to `Grocery::Pos/Index`, and `Pos/Index.tsx` had no mount-time hydration for `resumedHeldSale`.

## 2. Corrective Architecture
- **`HeldSales/Index.tsx`**: `handleResumeFromList(id)` sends `POST /grocery/pos/held-sales/{id}/resume` and navigates via `router.visit('/grocery/pos?held_sale_id=' + id)` (Inertia SPA transition).
- **`PosController::index()`**: Validates `held_sale_id` against `business_id`, `status in ['held', 'in_progress']`, and `resumed_by === user->id`, passing `resumedHeldSale` in Inertia props.
- **`Pos/Index.tsx`**: Hydrates `usePOSCart` atomically via `restoreCartSnapshot(resumedHeldSale.cart_snapshot_json, catalog.data)` on mount and across `Ctrl + R` refreshes.
