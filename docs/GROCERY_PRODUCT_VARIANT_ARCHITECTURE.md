# Grocery Product Variant Architecture (G018)

## 1. Simple vs Variable Product Structure
- `ProductStructure` (`simple` | `variable`) is separate from `ProductType` (`loose` | `packaged`).
- **Simple products** maintain one internal default variant (`is_default = true`, `combination_key = 'default'`).
- **Variable products** maintain multiple explicit variants in `grocery_product_variants`.

## 2. Dynamic Attributes & Combination Normalization
- `grocery_product_attributes` and `grocery_product_attribute_values` are business-scoped with normalized values (`normalized_value`) to prevent duplicates.
- `VariantGenerationService::normalizeCombinationKey()` sorts `attribute_id:value_id` pairs so attribute order never creates duplicate combinations.

## 3. Variant-Specific Units & Dynamic Pricing
- `grocery_variant_units` stores variant-specific purchase and sales unit ratios (`1 configured unit = numerator / denominator base units`).
- Every variant is an independent inventory-bearing identity for future G019 SKU/barcode generation, purchases, stock balances, and dynamic purchase-based pricing.
