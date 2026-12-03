# G067 — Multi-Shop and Warehouse Stock Transfer Management Architecture

## Overview
`G067` implements non-posting multi-location stock transfer requests between authorized warehouses/shops within a tenant business, preparing the foundation for `G068` (Dispatch, In-Transit Stock, Receiving & Discrepancies).

## Database Schema
- `grocery_stock_transfers`: Header record with `transfer_number`, `source_shop_id`, `source_warehouse_id`, `destination_shop_id`, `destination_warehouse_id`, `status` (`draft`, `submitted`, `approved`, `rejected`, `cancelled`), `requested_date`, `transfer_reason`, `total_requested_quantity`, `estimated_total_cost`, `submitted_by/at`, `approved_by/at`, `rejected_by/at`, `rejection_reason`, `cancelled_by/at`.
- `grocery_stock_transfer_items`: Line items with `variant_id`, `unit_id`, `requested_quantity`, `base_quantity`, `estimated_unit_cost`, `estimated_total_cost`, `valuation_method`.
- `grocery_stock_transfer_audit_logs`: Immutable lifecycle audit trail (`created`, `updated`, `submitted`, `approved`, `rejected`, `cancelled`).

## Backend Services & Controllers
- `Modules\Grocery\Services\StockTransferService`:
  - Validates source != destination and tenant-scoped locations.
  - Validates cumulative requested base quantity per variant against source `StockBalance`.
  - Estimates provisional unit cost using FIFO batch layers (or weighted average fallback).
  - Enforces non-posting lifecycle transitions (`draft` -> `submitted` -> `approved`/`rejected`, or `cancelled`).
- `Modules\Grocery\Http\Controllers\StockTransferController`:
  - `index`, `create`, `store`, `show`, `edit`, `update`, `submit`, `approve`, `reject`, `cancel`, `lookupStock`, `pdf`.
- `Modules\Grocery\resources\views\receipts\stock-transfer.blade.php`:
  - A4 mPDF export with `STOCK TRANSFER REQUEST — NOT DISPATCHED` watermark.

## Frontend Pages
- `Modules/Grocery/resources/js/pages/StockTransfers/Index.tsx`: KPI cards (`MetricCardGrid`), TanStack `DataTable`, Details modal, Submit/Approve/Cancel/PDF actions.
- `Modules/Grocery/resources/js/pages/StockTransfers/Create.tsx`: Multi-line transfer request creation.
- `Modules/Grocery/resources/js/pages/StockTransfers/Edit.tsx`: Draft editing.
