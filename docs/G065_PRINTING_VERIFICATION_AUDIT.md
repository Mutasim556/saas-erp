# G065 — Printing, PDF & Shared ERP Document Architecture Audit

- **Date:** 2026-12-02
- **Status:** Completed (Backend, PDF Engine, Frontend Print Dialog & Settings Verified; Physical Thermal Printer Not Connected)

## Architecture & Implementation
- **PDF Engine:** `mpdf/mpdf` (`v8.3.2`) with embedded `NotoSansBengali-Regular.ttf` & `NotoSansBengali-Bold.ttf` (`Modules/Grocery/resources/fonts/`) and `DejaVuSans` fallback.
- **Barcode & QR:** `picqer/php-barcode-generator` (`v3.3.1`) + `jsbarcode` (`^3.12.3`) for Code 128 barcodes; `chillerlan/php-qrcode` (`v6.0.1`) + `qrcode` for optional QR codes.
- **Database:** `2026_12_02_000010_create_grocery_print_settings_and_audit_tables.php` (`grocery_print_settings`, `grocery_print_profiles`, `grocery_print_audit_logs`).
- **Services & Controller:**
  - `PrintSettingsService`: Deterministic precedence (`Document overrides -> User/Terminal Profile -> Shop Default -> Business Default`).
  - `PrintableDocumentResolver`: Canonical immutable snapshot resolver for `sales_invoice`, `sales_payment`, `sales_return`, `sales_return_refund`, `customer_collection`, and `test_print` (no recalculation, no confidential cost exposure, masked payment references).
  - `DocumentPdfService`: Generates A4 (`210×297mm`), 80mm, and 58mm PDFs with English, Bangla, and Bilingual labels, draft/pending watermarks, and sanitized filenames (`INV-000001-A4.pdf`, `INV-000001-80mm.pdf`, `INV-000001-58mm.pdf`).
  - `DocumentPrintController` (`/grocery/printing/*`, `/grocery/settings/printing/*`).
- **Frontend:**
  - `DocumentPrintDialog.tsx`: Shared `FinancialWorkspaceDialog` with Paper (`A4`, `80mm`, `58mm`), Language (`EN`, `বাংলা`, `Bilingual`), Copy (`Customer`, `Office`, `Both`), Zoom controls, Code 128 barcode, QR code, `Download PDF`, and `Print`.
  - `Settings/Printing/Index.tsx`: `Settings → Print & Invoice Settings` with branding, paper/language defaults, printable width calibration, `Test Print`, and Print Audit History.
  - Integrated into `SalesInvoiceDetailsDialog.tsx` and `SalesReturnDetailsDialog.tsx`.

## Limitations & Disclosures
- **Physical Thermal Printer:** No physical 80mm/58mm thermal printer is connected in this environment; browser print dialog (`window.print()`) and generated PDFs were verified instead.
- **Statutory NBR Mushak:** Generic A4/thermal invoices are not labeled as statutory NBR Mushak-6.3/6.7 documents.
