# TECH001 — Shared Component Contracts

1. **`MetricCard.tsx` (`MetricCardProps`):**
   - Added backward-compatible aliases `label?: string` (`title ?? label`), `description?: string` / `sublabel?: string` (`subtitle ?? description ?? sublabel ?? 'Overview'`), and `variant?: MetricCardVariant | MetricCardColor`.
2. **`FinancialWorkspaceDialog.tsx` (`FinancialWorkspaceDialogProps`):**
   - Added backward-compatible aliases `description?: string` (`subtitle ?? description`) and `maxWidth?: string` (`maxWidthClassName ?? maxWidth`).
3. **`DataTable.tsx` (`DataTableProps<TData>`):**
   - Added `NoInfer<TData>` on `getRowId` and `renderSubComponent`, `tableId?: string` default, `onRowClick?: (row: NoInfer<TData>) => void`, `defaultColumnVisibility`, `onPaginationChange`, `pageCount`, `pageIndex`, `pageSize`, `totalRecords`.
4. **`ServerPagination.tsx` (`PaginationMeta`):**
   - Made `from?: number | null` and `to?: number | null` optional.
5. **`status-switch.tsx` (`StatusSwitchProps`):**
   - Added `url?: string` alias for `href?: string`.
6. **`DocumentPrintDialog.tsx` (`PrintableDocumentType`):**
   - Added `'held_sale'`.
