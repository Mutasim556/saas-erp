# Shared TanStack DataTable Architecture (UI010)

## 1. Installed Version
- `@tanstack/react-table` v8 (`react ^19.0.0`, `typescript ^5.7.2`)

## 2. Core Components (`resources/js/components/data-table/`)
- **`DataTable.tsx`**: Generic `<DataTable<TData> />` wrapping `@tanstack/react-table` with:
  - Server-side manual pagination (`10 | 25 | 50 | 100`, default `10`), sorting, and filtering.
  - Client-side mode (`manualPagination = false`) for small local datasets.
  - Column visibility (`Columns` dropdown), column resizing (`columnResizeMode: 'onChange'`), column pinning (`left` / `right`), sticky headers, density control (`compact | comfortable | spacious`), expandable rows (`renderSubComponent`), and optional checkbox row selection.
  - Active row highlighting (`useActiveRow`, `border-l-4 border-l-primary bg-primary/10`), skeleton loading, empty state, and error/retry state.
- **`DataTableColumnHeader.tsx`**: Sortable & pinnable column header menu (Ascending, Descending, Clear Sort, Pin Left/Right, Hide Column).
- **`DataTableToolbar.tsx`**: Search, faceted filters, clear filters, row density selector, column visibility menu, and `Reset Table Preferences`.
- **`useTablePreferences.ts`**: Versioned (`v1`) `localStorage` persistence keyed by `tableId` for UI preferences only (never stores sensitive financial data).
- **`useActiveRow.ts`**: Stable record-ID active row tracking across modal open/close and pagination.

## 3. Financial Integrity Rules
- TanStack Table is a presentation/table-state layer only; all financial totals, running balances, aging buckets, and monetary arithmetic remain authoritative in Laravel backend services.
- All server-side sort columns must be validated against explicit controller allowlists.
