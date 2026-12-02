# Grocery POS Invoice & Receipt Printing Standard (G065)

## 1. Dedicated Print Templates
Reuses the **G051.2** receipt & printing architecture with clean, standalone print/PDF templates (never printing the app sidebar, POS controls, or overlays):
- **A4 Invoice** (detailed tax/discount/ledger-summary table)
- **80mm Thermal Receipt** (compact monospace-aligned totals & QR/barcode)
- **58mm Thermal Receipt** (narrow-column mobile/counter thermal layout)
- **PDF Download** + **Language Modes:** English, Bangla, Bilingual
- **Copy Labels:** `Customer Copy`, `Office Copy`, and `Reprint` watermark/badge on historical reprints.

## 2. Required Invoice Content
- Business logo, business & shop name, configured address/phone/BIN/TIN.
- Invoice number, posting date & time (`Asia/Dhaka`), cashier name, customer identity (`code`, `name`, `phone` where authorized).
- Line items: product name, variant (if distinct), quantity, sales unit, unit price, product discount, net line amount.
- Totals: Gross product subtotal, total product discounts, additional invoice discount, configured taxes, **Invoice Total**.
- Payment & account section (strictly separate from sales revenue):
  - Tender breakdown (Cash, bKash, Nagad, Rocket, Bank/Card + references)
  - Advance applied, Current invoice payment allocation, **New Invoice Due**, Change returned
  - Linked `CustomerCollection` reference (if previous due was collected), Previous due settled, Previous due remaining, Total customer outstanding & remaining advance **at posting**.
- Optional scannable invoice barcode.

## 3. Historical Reprint Immutability & Completion Modal
- **Immutable Reprints:** Reprinting a posted invoice always renders the persisted historical snapshot (original prices, discounts, taxes, allocations, and balances at posting) and clearly flags `CANCELLED` or `RETURNED` status. Reprinting creates **zero** stock or financial entries.
- **Checkout Completion Modal:** Opens after confirmed atomic posting with A4 / 80mm / 58mm preview switcher, Print, Download PDF, View Linked Collection Receipt, Close, and New Sale (clearing the cart only after confirmed posting, with no auto-print unless explicitly configured).
