# Grocery Sales Invoice Architecture (G060)

## Overview
G060 establishes the authoritative, tenant-scoped **Sales Invoice Document Architecture** within `Modules/Grocery`, bridging the POS Cart & Validation Engine (`G053–G059`) with the upcoming atomic posting & settlement pipeline (`G061–G063`) and receipt printing (`G065`).

## Database Schema
Created in `Modules/Grocery/database/migrations/2026_12_02_000005_create_grocery_sales_invoices_tables.php`:
- `grocery_sale_invoice_number_settings`: Business/shop configurable prefixes (`draft_prefix`, `invoice_prefix`), shop code & year toggles, padding (`4–10`), scope (`business` | `shop`), and yearly reset flag.
- `grocery_sale_invoice_sequences`: Concurrency-safe sequence counters keyed by `(business_id, shop_id, sequence_type, sequence_year, prefix_key)` locked via `lockForUpdate()`.
- `grocery_sale_invoices`: Invoice header storing `draft_reference`, `invoice_number`, `document_status`, `pricing_mode`, monetary totals (`gross_subtotal`, `product_discount_total`, `invoice_discount_amount`, `net_sales_excluding_tax`, `included_tax_total`, `additional_tax_total`, `total_tax`, `final_total`), `tax_summary_json`, optimistic `version`, and `idempotency_key`.
- `grocery_sale_invoice_lines`: Immutable line snapshots (`product_name_snapshot`, `product_name_bn_snapshot`, `variant_name_snapshot`, `sku_snapshot`, `unit_name_snapshot`, conversion ratios, pricing tier, override details, line & allocated invoice discounts, tax profile/rate snapshots, and `final_payable_amount`).
- `grocery_sale_invoice_audit_logs`: Append-only lifecycle event log (`draft_created`, `draft_updated`, `draft_validated`, `draft_cancelled`).

## Authoritative Services & Controllers
- `Modules\Grocery\Services\SalesInvoiceNumberingService`: Atomic sequence allocation (`DFT-XXXXXX` and configurable `INV-...`).
- `Modules\Grocery\Services\SalesInvoiceService`: Reuses `PosDraftService::validateLines()` for server-side validation of units, pricing, discounts, allocations, and tax. Enforces optimistic locking (`409` on stale `expected_version`), idempotent POS draft conversion, and blocks premature final posting (`422` in G060).
- `Modules\Grocery\Http\Controllers\SalesInvoiceController`: Serves `SalesInvoices/Index.tsx`, JSON details, POS draft creation/update, advisory validation, cancellation, CSV export (with formula-injection neutralization), and numbering settings.

## Frontend Workspace
- `Modules/Grocery/resources/js/pages/SalesInvoices/Index.tsx`: UI011 `MetricCardGrid` + UI010 `DataTable` with server-side pagination, search, status/pricing/shop filters, CSV export, and numbering configuration modal.
- `Modules/Grocery/resources/js/components/sales/SalesInvoiceDetailsDialog.tsx`: `FinancialWorkspaceDialog` showing line snapshots, tax breakdown, audit trail, Edit-in-POS link, Validate Draft, and Cancel Draft actions.
- `Modules/Grocery/resources/js/components/sales/SalesInvoicePreviewDialog.tsx`: Advisory preview in A4 / 80mm / 58mm and EN / BN / Bilingual modes with `DRAFT — NOT A VALID SALES INVOICE` watermark.
- `Modules/Grocery/resources/js/pages/Pos/Index.tsx` & `PosCartPanel.tsx`: **Save Draft Inv.** / **Update Draft Inv.** and **Preview** actions, plus `?draft_invoice_id=` hydration for round-trip POS editing.
