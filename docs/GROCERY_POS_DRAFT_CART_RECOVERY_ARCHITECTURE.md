# Grocery POS Draft Cart Recovery Architecture (G055)

## 1. Non-Posting Persistence
- Stored in `grocery_pos_drafts` and `grocery_pos_draft_items` via [PosDraftService.php](file:///e:/xampp/htdocs/saas-erp/Modules/Grocery/app/Services/PosDraftService.php).
- Scoped uniquely by `(business_id, cashier_user_id, workspace_key)` where `workspace_key` is generated per browser tab in `sessionStorage` (`grocery_pos_ws_<businessId>`).
- Never reserves stock or mutates inventory/customer ledgers.

## 2. Multi-Tab Safety & Recovery Revalidation
- `grocery_pos_drafts.version` increments atomically inside `DB::transaction()` (`lockForUpdate()`) on every save.
- Saving with a stale `expected_version` returns HTTP `409 Conflict` with the latest server draft so the cashier can reload cleanly without overwriting another tab.
- On browser refresh (`GET /grocery/pos/draft`), `PosDraftService::loadAndRevalidateDraft()` revalidates every recovered line against live warehouse stock, G033 batch restrictions, and live customer pricing, marking any drifted lines (`price_changed`, `insufficient_stock`, `missing_price`, `product_inactive`).
