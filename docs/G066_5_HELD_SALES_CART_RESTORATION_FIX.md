# G066.5 — Held Sales Load Button & Cart Restoration Fix

## 1. Root Cause
1. **Incompatible & Racing Cart Hydration (`Modules/Grocery/resources/js/pages/Pos/Index.tsx`)**:
   - `PosHeldSalesModal`'s `onResume` called `clearCart()` followed immediately by `snap.items.forEach((it) => addItemWithUnitAndQty(it, ...))` in the same React render tick.
   - `snap.items` stores `buildServerItemsPayload()` objects (`{ product_id, variant_id, sales_unit_id, quantity, unit_price, ... }`), whereas `addItemWithUnitAndQty()` expects a full `PosCatalogItem`.
2. **Silent Error Swallowing (`Modules/Grocery/resources/js/components/pos/PosHeldSalesModal.tsx`)**:
   - `handleResume` had `try { ... } finally { setBusyId(null); }` with no `catch` block, so failed requests or hydration failures appeared as an unresponsive Load button.
3. **Stuck `In Progress` Records (`HLD-000002`, `HLD-000003`)**:
   - `HeldSaleController::resume()` transitioned the database record to `in_progress` and claimed `resumed_by`, but because frontend cart hydration failed, the records remained `in_progress` without an active POS cart.

## 2. Corrective Changes
- **`usePOSCart.ts`**: Added `restoreCartSnapshot(snapshot, catalogItems)` to atomically map snapshot lines (matching catalog items or falling back to snapshot metadata) and replace `cart`, `draftNotes`, and `invoiceDiscount` in a single React state update.
- **`PosHeldSalesModal.tsx`**: Added `error` state + inline error banner, prevented closing the modal unless `onResume(...)` returns `true`, and preserved `busyId` concurrency protection.
- **`Pos/Index.tsx`**: Wired `restoreCartSnapshot`, `handleCustomerChange`, `setActiveHeldSaleId`, and `setScanFeedback` in `onResume`.
