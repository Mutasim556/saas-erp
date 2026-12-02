# Grocery Customer Collection Receipt & Printing Architecture (G051.2)

## 1. Historical Snapshot Persistence
- `grocery_customer_collections` stores immutable posting-time snapshots:
  - `previous_gross_receivables`
  - `remaining_gross_receivables`
  - `previous_available_advances`
  - `remaining_available_advances`
- `grocery_customer_collection_allocations` stores per-invoice snapshots:
  - `previous_remaining_amount`
  - `after_remaining_amount`
- Populated atomically inside `CustomerCollectionService::postCollection()` under row locks (`lockForUpdate`).
- Pre-snapshot posted collections reconstruct historical balances safely via `CustomerAccountEntry` in `CustomerCollectionReceiptService`.

## 2. Receipt Formats & Languages
- **A4 (`CUSTOMER PAYMENT RECEIPT` / `বাকি আদায়ের রসিদ`)**: Full business header, customer English/Bangla name & code, tender breakdown, invoice-wise allocations, financial summary, amount in words, and signature lines.
- **80mm & 58mm Thermal**: Dedicated compact monochrome-friendly layouts without shrinking A4.
- **Languages**: English (`en`), Bangla (`bn`), Bilingual (`bilingual`).
- **Copies**: Customer Copy, Office Copy, Both Copies.
- **Lifecycle Watermarks**: `DRAFT`, `REVERSED`, `CANCELLED`, plus explicit `ADVANCE APPLICATION — NO NEW MONEY RECEIVED` banner when `total_tender_amount = 0`.

## 3. PDF Generation & Print CSS
- Server-side PDF endpoint: `GET /grocery/customer-collections/{customerCollection}/pdf` powered by `mpdf/mpdf` with UTF-8 + `freeserif` Bangla Unicode support, returning `<reference>-Customer-Payment-Receipt.pdf`.
- Print CSS (`@media print` in `resources/css/app.css`) isolates `#collection-receipt-print-area` on a white canvas with dark text and hides sidebars, topbars, overlays, and action buttons.

## 4. Known Printer Limitations
- Browser print output for 80mm and 58mm thermal printers relies on OS/driver paper-size selection matching the selected format; physical thermal printer hardware testing was not performed in this environment.
