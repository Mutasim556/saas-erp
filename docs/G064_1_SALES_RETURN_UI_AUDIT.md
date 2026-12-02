# G064.1 — Sales Return Dashboard & Details Modal UI Audit

- **Date:** 2026-12-02
- **Status:** Implemented

## Issues Identified & Resolved
1. **Duplicate Pagination on `/grocery/sales-returns`:**
   - Removed the custom `Prev`/`Next` pagination bar below `<DataTable />` in `Modules/Grocery/resources/js/pages/SalesReturns/Index.tsx` and wired `manualPagination={true}`, `paginationMeta`, `onPageChange`, and `onPerPageChange` (`10 | 25 | 50 | 100`) directly to `DataTable`.
2. **Incomplete Dashboard KPIs & Filters:**
   - Upgraded `SalesReturnController::index()` to calculate full-filtered-dataset primary and secondary KPIs: `posted_returns`, `draft_returns`, `total_entitlement`, `cash_refunded`, `electronic_refunded`, `cash_and_elec_refunded`, `due_adjustments`, `advance_restored`, `new_advance_credits`, `exchange_credits`, `pending_refunds`, `pending_approvals`, unit-safe `saleable_conditions_count` / `restricted_conditions_count`, and authorized `restored_cost_total` / `impaired_cost_total`.
   - Added `Asia/Dhaka` date presets (`all`, `today`, `yesterday`, `this_week`, `this_month`, `last_month`, `custom`) and multi-facet filters (`status`, `refund_status`, `approval_status`, `condition_type`, `reason_code`, `shop_id`, `warehouse_id`, `operator_id`, `refund_method_id`).
3. **Sales Return Details Modal Redesign (`SalesReturnDetailsDialog.tsx`):**
   - Upgraded to the G060.2 `FinancialWorkspaceDialog` standard (`sm:w-[95vw] sm:max-w-[1180px]`, gradient header with white close button, UI011 `MetricCard` strip, permanent footer).
   - Reorganized into 7 tabs: `Overview`, `Returned Products`, `Original Invoice`, `Refunds & Settlement`, `Inventory`, `Exchange`, and `Activity History`.
   - Added `View Original Invoice` / `View Replacement Invoice` actions opening `SalesInvoiceDetailsDialog`, separated all 6 settlement channels, separated inventory condition buckets without summing incompatible units, and added componentized reconciliation verification (`SalesReturnReconciliationService::reconcile()` `checks`).
