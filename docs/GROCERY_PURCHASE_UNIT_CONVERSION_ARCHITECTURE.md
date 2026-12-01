# Grocery Purchase Unit Conversion & Acquisition Cost Normalization Architecture (G039)

## 1. Overview
G039 extends G015–G018 (`VariantUnit`, `Unit`) and G038 (`PurchaseItemService`, `PurchaseInvoiceItem`) with a dedicated `PurchaseConversionService` that handles:
- Exact rational unit conversion using `bcmath` (`numerator / denominator`)
- Supplier-specific purchase unit resolution (`SupplierProduct` -> `VariantUnit` default -> variant `base_unit_id`)
- Billing-unit to base-unit acquisition cost normalization (`normalized_base_unit_cost = gross_line_amount / base_quantity`)
- Measured-weight purchasing foundation (`measured_weight_gross - measured_weight_tare = measured_weight_net`)
- Stale conversion detection and draft-only refresh without mutating historical posted snapshots
- Finalized conversion contracts for G040 (stock posting) and G041 (landed cost allocation)

## 2. Database Extensions (`grocery_purchase_invoice_items`)
- `conversion_source` (`string(32)`, default `'base_unit'`): `'variant_unit' | 'supplier_product' | 'measured_weight' | 'base_unit'`
- `conversion_status` (`string(32)`, default `'current'`): `'current' | 'stale' | 'manual_override'`
- `normalized_base_unit_cost` (`decimal(18,6)`, nullable): Cost per 1 base unit in BDT
- `measured_weight_gross` (`decimal(18,6)`, nullable)
- `measured_weight_tare` (`decimal(18,6)`, nullable)
- `measured_weight_net` (`decimal(18,6)`, nullable)
- `conversion_verified_at` (`timestamp`, nullable)

## 3. Exact Rational Conversion Rules
- All quantities and prices use `DECIMAL(18,6)` and `bcmath` with intermediate division scale `12`, rounded/truncated to scale `6`.
- `base_quantity = bcmul(effective_quantity, bcdiv(numerator, denominator, 12), 6)`
- When `measured_weight_gross` is provided, `measured_weight_net = bcsub(gross, tare, 6)` (must be `> 0`, `tare >= 0`), and `effective_quantity = measured_weight_net`.
- `normalized_base_unit_cost = bcdiv(gross_line_amount, base_quantity, 6)` when `base_quantity > 0` and `gross_line_amount !== null`.

## 4. Stale Configuration Detection & Refresh
- `PurchaseConversionService::detectStaleConversions(PurchaseInvoice $invoice)` compares each item's snapshotted `conversion_numerator` / `conversion_denominator` against its current `VariantUnit` (if `variant_unit_id` is set).
- If the `VariantUnit` was updated or deactivated, the item is flagged as `stale` in the UI/summary.
- Historical posted/cancelled invoices never auto-mutate. Draft invoices can be refreshed per item via `refreshItemConversion(PurchaseInvoiceItem $item, int $actorId)`.

## 5. G040 Integration Contract
`PurchaseConversionService::getFinalizedConversionSummary(PurchaseInvoice $invoice)` returns:
- `has_stale_conversions` (`bool`) — G040 must block operational posting if `true` on a draft.
- `items` — array of `purchase_invoice_item_id`, `variant_id`, `base_quantity`, `normalized_base_unit_cost`, `conversion_status`, `conversion_source`.
