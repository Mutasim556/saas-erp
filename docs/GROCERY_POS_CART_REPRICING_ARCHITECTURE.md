# Grocery POS Cart Repricing & Draft Snapshot Architecture (G057)

## 1. Non-Silent Context Repricing (`POSCartRepriceDialog`)
When changing the selected customer or POS pricing mode while the draft cart has items, `Pos/Index.tsx` calls `POST /grocery/pos/pricing/preview-reprice` (`PosDraftService::previewReprice()`).
- Returns `previous_subtotal`, `proposed_subtotal`, `subtotal_difference`, and per-line `previous_tier`, `proposed_tier`, `previous_unit_price`, `proposed_unit_price`, `difference`, `reason`, and `can_retain_existing`.
- If `has_changes` is true, `POSCartRepriceDialog` presents **Apply Proposed Prices**, **Retain Existing Prices** (disabled when invalid), or **Cancel Context Change**.

## 2. Stale Price & Threshold Drift Detection
`PosDraftService::validateLines()` revalidates all draft lines on recovery, save, and customer/mode/quantity changes:
- Flags `price_changed` when the active server price differs from the cart line's stored `unit_price` or when a wholesale line drops below `minimum_quantity`.
- Flags `below_wholesale_minimum`, `missing_price`, `tier_not_authorized`, `unauthorized_override`, and `below_minimum_price` as blocking draft errors (`has_errors = true`).

## 3. Compatible-Only Line Merging
`usePOSCart.ts` merges an added item into an existing line **only** when `!is_price_overridden`, `variant_id`, `variant_unit_id`, `unit_conversion_factor`, `resolved_tier`, and `resolved_price` all match.

## 4. Draft Persistence Columns
Migration `2026_12_02_000002_add_g057_pricing_fields_to_pos_drafts_tables.php` extends:
- `grocery_pos_drafts`: `pricing_mode`
- `grocery_pos_draft_items`: `pricing_policy_id`, `original_unit_price`, `is_price_overridden`, `override_reason`, `override_by`, `override_at`, `minimum_quantity_applied`, `minimum_selling_price`.
