# Grocery POS Retail, Wholesale & Dynamic Selling Price Architecture (G057)

## 1. Overview
G057 integrates retail, wholesale, customer-group, shop-specific, unit-specific, and cost-dependent pricing into the POS workspace (`Modules/Grocery`), reusing the authoritative G021 (`PricingService`), G022 (`ShopVariantPrice`), and G047 (`CustomerGroupPricingService`) engines.

## 2. POS Pricing Modes
- **Automatic (`automatic` / স্বয়ংক্রিয় মূল্য নির্বাচন):** Resolves retail or wholesale tier from the selected customer's `pricing_preference` and active `CustomerGroup` (`walk_in` is always protected to `retail`).
- **Retail (`retail` / খুচরা মূল্য):** Forces the retail pricing channel.
- **Wholesale (`wholesale` / পাইকারি মূল্য):** Applies the wholesale pricing channel. Restricted to wholesale-eligible customers or authorized `Owner` users (`Gate::allows('create', Product::class)`).

## 3. Wholesale Quantity Eligibility
- Wholesale `minimum_quantity` thresholds are checked on `VariantPrice` / `ShopVariantPrice` using `bcmath` (`INTERNAL_SCALE = 12`).
- Base-unit thresholds (`variant_unit_id = null`) evaluate cumulative base demand across cart lines of the same variant (`combinedBaseQuantity`).
- Unit-specific thresholds (`variant_unit_id != null`) evaluate the line's entered quantity in that unit.
- In `automatic` mode, falling below the wholesale minimum falls back to retail and flags `price_changed` for explicit cashier review if the line previously held a wholesale price.
- In `wholesale` mode, falling below the threshold (`below_wholesale_minimum`) or lacking a wholesale price (`missing_price`) blocks checkout with an explicit warning.

## 4. Manual Price Override & Minimum Price Protection
- Authorized users (`Owner`) may apply a draft-line-only price override via `POST /grocery/pos/pricing/override` with a mandatory reason (`min:3`).
- Overrides never mutate master `VariantPrice` or `ShopVariantPrice` records and are validated against `minimum_selling_price`.
- Unauthorized cashiers (`Member`) receive `403 Forbidden` on override attempts and never receive confidential cost/margin metadata (`can_view_confidential = false`).
