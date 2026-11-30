# Grocery Loose and Packaged Product Type Architecture (G016)

## 1. Product Type Registry (`ProductType` Enum)
- `loose` (**Loose Product** / **খোলা পণ্য**): Products sold by measurable quantity or individual count, without requiring a fixed sealed retail package (e.g., rice, flour, sugar, lentils, loose oil, eggs).
- `packaged` (**Packaged Product** / **প্যাকেটজাত পণ্য**): Products sold as identifiable packages, bottles, boxes, or other whole retail units (e.g., biscuits, bottled oil, noodles, soap).

## 2. Measurement Dimension Independence
- `ProductType` is separate from `UnitType`:
  - `loose` products accept `weight`, `volume`, `count`, or `length` base units.
  - `packaged` products accept `package` or `count` base units.

## 3. Base Inventory Unit & Fractional Quantity Rules (`ProductTypeValidationService`)
- Base unit must belong to the authorized `business_id` and be `active`.
- **Fractional quantities** (BCMath exact arithmetic, no binary floats):
  - `loose` + `weight`/`volume`/`length`: fractional quantities allowed up to `baseUnit->decimal_precision`.
  - `loose` + `count` (e.g., eggs) and `packaged`: whole-number quantities only (`scale = 0`).

## 4. Net Package Content & Product-Specific Conversions
- Optional `net_content_quantity` (> 0) and `net_content_unit_id` (active, same business) describe physical contents (e.g. `1 L` inside a `bottle`) without changing the base stock unit.
- Product-specific packaging conversions (e.g., `1 sack = 50 kg`, `1 carton = 12 bottles`) will be scoped to `product_id` / `variant_id` in G017/G018.

## 5. Reusable Frontend Components
- `ProductTypeSelector.tsx`: Accessible radio-card selector for Loose vs Packaged.
- `ProductConfigurationPreview.tsx`: Base unit selector, fractional/precision summary, and optional net content inputs.
