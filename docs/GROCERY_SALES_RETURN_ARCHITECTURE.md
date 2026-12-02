# Grocery Sales Return Architecture (G064)

## Overview
G064 implements snapshot-driven full and partial sales returns, customer refunds, due reductions, advance restoration, product exchanges, and physical/restricted inventory restoration.

## Database & Models
- Migration: `Modules/Grocery/database/migrations/2026_12_02_000009_create_grocery_sales_returns_tables.php`
  - `grocery_restricted_stock_balances`: Segregated non-saleable inventory (`damaged`, `expired`, `quarantined`, `inspection_required`) so `grocery_stock_balances.quantity_on_hand` strictly represents saleable stock.
  - `grocery_sales_returns`, `grocery_sales_return_lines`, `grocery_sales_return_line_conditions`, `grocery_sales_return_refunds`, `grocery_sales_return_cost_allocations`, `grocery_sales_return_audit_logs`.
  - `grocery_sale_invoices.return_status` (`none` | `partially_returned` | `fully_returned`) & `returned_total_amount`.
- Numbering: `SalesReturnNumberingService` (`SRD-000001` drafts, `SRT-000001` / `SRT-<SHOP>-000001` posted via `SaleInvoiceSequence`).

## Eligibility, Calculation & Lifecycle
- `SalesReturnEligibilityService`: Server-side search by invoice number, invoice barcode, customer EN/BN name, code, normalized BD phone/alt phone, product name, SKU, and payment reference. Rejects drafts, cancelled drafts, fully returned lines, unauthorized shops, and cross-business invoices.
- `SalesReturnCalculationService`: Computes return entitlement strictly from immutable `SaleInvoiceLine` snapshots (original unit price, original conversion ratio, proportional product discount, proportional invoice discount, G059 included/additional tax reversal) using integer poisha half-up rounding and deterministic cumulative residual capping.
- `SalesReturnService`: Atomic `postReturn()` under `DB::transaction()` + `SaleInvoice::lockForUpdate()` + `idempotency_key` replay protection.
