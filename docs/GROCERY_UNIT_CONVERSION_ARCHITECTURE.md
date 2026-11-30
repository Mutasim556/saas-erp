# Grocery Unit Conversion Architecture (G015)

## 1. Overview
The Grocery Unit Conversion Engine (`Modules/Grocery`) provides exact rational measurement conversions, automatic reverse conversions, deterministic indirect graph conversions, and a read-only backend conversion calculator.

## 2. Database Schema (`grocery_unit_conversions`)
- `business_id` (FK -> `businesses`, cascade delete)
- `from_unit_id`, `to_unit_id` (FKs -> `grocery_units`, cascade delete)
- `numerator` (`DECIMAL(24, 8)`), `denominator` (`DECIMAL(24, 8)`) — exact rational representation; no `FLOAT` or `DOUBLE`.
- `conversion_type` (`standard` | `custom`)
- `is_system_defined` (`boolean`) — protects standard factors from arbitrary editing.
- `status` (`active` | `inactive` | `archived`)
- Unique constraint on `(business_id, from_unit_id, to_unit_id)`.

## 3. Exact Arithmetic Strategy (BCMath)
- Uses PHP `bcmath` (`bcmul`, `bcdiv`, `bccomp`) with `INTERNAL_SCALE = 12`.
- Rejects negative, malformed, or overflowing quantities (`MAX_QUANTITY = 1000000000000`).
- Preserves exact `numerator / denominator` ratios and flags repeating decimals with `is_rounded = true`.

## 4. Reverse & Indirect Conversions
- **Reverse**: Automatically supported by inverting `numerator / denominator` without duplicate DB rows.
- **Indirect**: Deterministic BFS traversal over active conversions within the same `business_id` and compatible `unit_type` (`weight`, `volume`, `count`, `length`), with `MAX_GRAPH_DEPTH = 6` and visited-node cycle prevention.
- **Compatibility**: Cross-dimension (`weight <-> volume`) and packaging (`package <-> weight/count`) conversions are rejected.

## 5. Future Product-Specific Packaging & Historical Snapshots
- Global `carton -> pcs` or `sack -> kg` conversions are intentionally disallowed.
- Future product/variant packaging will be scoped to `product_id` / `product_variant_id`.
- Future inventory/POS transactions will snapshot `entered_quantity`, `entered_unit_id`, `conversion_factor` (or `numerator`/`denominator`), `base_unit_id`, and `converted_base_quantity` so later conversion edits never alter historical records.
