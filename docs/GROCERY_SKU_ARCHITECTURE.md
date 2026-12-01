# Grocery SKU Architecture (G019)

## 1. SKU Identity Rules
- SKUs identify **inventory-bearing variants** (`grocery_product_variants.sku`), never parent variable products, purchase batches, suppliers, prices, or stock locations.
- Unique per `business_id` (`gpv_business_sku_unique`).
- Historical SKUs are reserved in `grocery_sku_histories` (`gsh_business_prev_sku_unique`) and cannot be reused.

## 2. Business Settings & Templates
- `grocery_sku_settings` stores `auto_generate`, `allow_manual_override`, `template` (default `SKU-{SEQ}`), `prefix`, `separator`, `sequence_padding` (default `6`), and `next_sequence`.
- Supported tokens: `{PREFIX}`, `{CATEGORY}`, `{BRAND}`, `{VARIANT}`, `{PRODUCT_CODE}`, `{VARIANT_CODE}`, `{SEQ}`.
- Concurrency-safe generation uses `DB::transaction()` + `lockForUpdate()`.
