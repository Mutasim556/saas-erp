# Grocery POS Sales Unit Conversion & Packaging Architecture (G056)

## 1. Authoritative Unit & Conversion Model
- **Canonical Base Unit:** Every `ProductVariant` resolves all inventory demand to its `base_unit_id` (`StockBalance::quantity_on_hand`).
- **Authorized Sales Units:** Only active `VariantUnit` records with `is_sales_unit = true` (plus the variant's base unit) appear in POS. Purchase-only units (`is_sales_unit = false`) and inactive units are rejected in both catalog/cart validation and barcode scanning (`PosWorkspaceService::scanBarcode`).
- **Exact Conversion Arithmetic:** Uses rational `numerator / denominator` with `bcmath` scale `6` (`PosSalesUnitService` & `PosDraftService`).

## 2. Precision, Discrete Inventory & Stale Config
- **Loose vs. Packaged:** Packaged products (`product_type = packaged`) and integer units (`allow_decimal = false`) reject fractional sales quantities (`invalid_quantity`).
- **Discrete Base Representability:** `PosSalesUnitService::isBaseQuantityRepresentable()` rejects conversions that produce fractional base inventory when the base unit is discrete (e.g., `0.125 dozen = 1.5 eggs`).
- **Stale Configuration Detection:** `PosDraftService` compares saved `numerator`/`denominator` against live `VariantUnit` ratios, flagging `stale_draft` for cashier review without silently mutating existing cart lines.

## 3. Unit-Specific Pricing & Line Unit Changes
- Unit-specific `VariantPrice` / `ShopVariantPrice` records are resolved via `CustomerGroupPricingService` (e.g., Box of 12 = `BDT 228` vs Packet = `BDT 20`).
- Changing an existing cart line's unit invokes `POST /grocery/pos/units/convert-line` (`PosSalesUnitService::convertLineUnit`) to preserve equivalent physical quantities where representable (e.g., `1 kg → 1000 g`).
