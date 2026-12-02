# Grocery POS Price Resolution Architecture (G057)

## 1. Authoritative Precedence (G021 + G022)
`CustomerGroupPricingService::resolvePrice()` resolves prices in the following strict order:
1. **Shop-specific sales-unit override** (`grocery_shop_variant_prices` matching `shop_id`, `variant_id`, `pricing_channel`, `variant_unit_id`).
2. **Shop-specific base override / adjustment** (`grocery_shop_variant_prices` with `variant_unit_id = null`):
   - `inherit`: delegates to business-level pricing.
   - `manual_override` / `manual`: explicit shop price.
   - `fixed_adjustment`: `Business Price + Signed Adjustment Amount`.
   - `percentage_adjustment`: `Business Price × (1 + Signed Percentage / 100)`.
   - `independent_policy`: calculates from `PricingPolicy` + `PricingCostProvider`.
3. **Business-level sales-unit price** (`grocery_variant_prices` matching `variant_unit_id`).
4. **Business-level base price converted** (`grocery_variant_prices` with `variant_unit_id = null` multiplied by `numerator / denominator` using `INTERNAL_SCALE = 12`).

## 2. Dynamic Cost Basis (`InventoryPricingCostProvider`)
`PricingCostProvider` is bound in `GroceryServiceProvider` to `InventoryPricingCostProvider`:
- `weighted_average`: weighted average across `InventoryValuationBalance` (fallback to known `InventoryCostLayer`).
- `latest_purchase`: latest posted `purchase_invoice` cost layer or `PurchaseInvoiceItem::normalized_base_unit_cost` (excludes drafts and opening stock).
- `batch_specific`: requires explicit `batch_id` and rejects ambiguous/multi-cost batches instead of guessing.
- Unknown costs return `available = false` (`cost_unavailable`) and are never coerced to `0`.

## 3. Exact Formulas (`PricingService`)
- **Fixed Profit:** `Selling Price = Cost + Fixed Profit`
- **Percentage Markup:** `Selling Price = Cost × (1 + Markup % / 100)`
- **Target Gross Margin:** `Selling Price = Cost / (1 - Margin % / 100)` (rejects `Margin % >= 100`).

## 4. Pending Price Approvals
`PriceChangeRequest` rows in `pending` status surface `has_pending_approval = true` in POS Price Details while keeping the existing approved `VariantPrice` active until reviewed via `PriceApprovalService`.
