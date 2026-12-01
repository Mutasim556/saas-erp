# Grocery Barcode Architecture (G020)

## 1. Barcode Identity Rules
- Barcodes (`grocery_barcodes`) identify an inventory-bearing **variant** (`variant_id`) and a specific **transaction unit** (`variant_unit_id`).
- Stored as `VARCHAR(100)` strings to preserve leading zeros.
- Independent of purchase costs, selling prices, suppliers, batches, or stock locations.

## 2. Supported Symbologies & Validation
- `ean13`, `ean8`, `upca` (with GS1 Mod-10 check-digit validation and UPC-A <-> zero-prefixed EAN-13 conflict detection) and `code128`.
- Internal barcodes are generated concurrency-safely (`INT-00000001`) via `BarcodeService::generateInternalBarcode()` using `DB::transaction()` + `lockForUpdate()`.

## 3. Scanner Lookup
- `BarcodeLookupService::lookup()` performs an exact business-scoped lookup and resolves `product`, `variant`, `sku`, `transaction_unit`, and `conversion_factor` without mutating database state.
