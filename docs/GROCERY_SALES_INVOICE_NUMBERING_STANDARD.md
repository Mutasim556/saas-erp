# Grocery Sales Invoice Numbering Standard (G060)

## Draft References (`DFT-XXXXXX`)
- Automatically generated on draft invoice creation via `SalesInvoiceNumberingService::nextDraftReference()`.
- Default format: `DFT-000001` (configurable `draft_prefix` and `sequence_padding`).
- Draft references are never reused after cancellation.

## Final Official Invoice Numbers (`INV-XXXXXX`)
- Reserved exclusively for atomic invoice posting (`G061–G063`) via `SalesInvoiceNumberingService::nextFinalInvoiceNumber()`.
- Configurable per business or per shop (`grocery_sale_invoice_number_settings`):
  - `invoice_prefix` (default `INV`)
  - `include_shop_code` (optional shop code segment, e.g. `INV-SHP01-000001`)
  - `include_year` (optional `Asia/Dhaka` year segment, e.g. `INV-2026-000001`)
  - `sequence_padding` (`4–10`, default `6`)
  - `scope` (`business` | `shop`)
  - `reset_yearly` (annual sequence reset when `true`)

## Concurrency & Collision Safety
- Sequence rows in `grocery_sale_invoice_sequences` are acquired inside `DB::transaction()` with `lockForUpdate()` and unique-constraint retry handling to guarantee strictly monotonic, collision-free numbers under concurrent POS terminals.
