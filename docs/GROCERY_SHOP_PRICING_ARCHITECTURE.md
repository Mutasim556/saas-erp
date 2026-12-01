# Grocery Shop-Specific Dynamic Pricing Architecture (G022)

## 1. Overview
Extends G021 business-level pricing to support independent shop-level retail and wholesale pricing via `grocery_shop_variant_prices` without duplicating products, variants, SKUs, or barcodes.

## 2. Supported Modes
- `inherit`: Dynamically resolves the approved business price.
- `manual_override`: Uses an explicit shop-specific selling price.
- `fixed_adjustment`: `Business Price + Signed Adjustment Amount`.
- `percentage_adjustment`: `Business Price × (1 + Signed Percentage / 100)`.
- `independent_policy`: Applies a shop-specific pricing policy when cost is available.

## 3. Resolution Precedence
1. Shop-specific sales-unit override
2. Shop-specific base override / adjustment
3. Business-level sales-unit price
4. Business-level base price converted to the requested unit
