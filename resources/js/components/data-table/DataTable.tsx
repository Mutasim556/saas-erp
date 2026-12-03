import {
    flexRender,
    getCoreRowModel,
    getExpandedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
    type ColumnDef,
    type ColumnPinningState,
    type ExpandedState,
    type Row,
    type RowSelectionState,
    type SortingState,
} from '@tanstack/react-table';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ServerPagination, type PaginationMeta } from '@/components/ServerPagination';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { DataTableToolbar } from './DataTableToolbar';
import type { DataTableFacetConfig, TableDensity } from './types';
import { useTablePreferences } from './useTablePreferences';

export interface DataTableProps<TData> {
    tableId?: string;
    columns: ColumnDef<TData, any>[];
    data: TData[];
    getRowId?: (row: NoInfer<TData>, index: number) => string;

    // Server-side mode
    manualPagination?: boolean;
    paginationMeta?: PaginationMeta;
    onPageChange?: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;
    onPaginationChange?: (pageIndex: number, pageSize: number) => void;
    pageCount?: number;
    pageIndex?: number;
    pageSize?: number;
    totalRecords?: number;

    manualSorting?: boolean;
    sorting?: SortingState;
    onSortingChange?: (sorting: SortingState) => void;

    // Toolbar & filters
    search?: string;
    onSearchChange?: (value: string) => void;
    searchPlaceholder?: string;
    facets?: DataTableFacetConfig[];
    onResetFilters?: () => void;
    extraToolbarActions?: React.ReactNode;

    // Features
    enableRowSelection?: boolean;
    onRowSelectionChange?: (selection: RowSelectionState) => void;
    bulkActions?: React.ReactNode;
    enableColumnResizing?: boolean;
    defaultColumnPinning?: ColumnPinningState;
    defaultColumnVisibility?: Record<string, boolean>;
    defaultDensity?: TableDensity;
    activeRowId?: string | number | null;
    onRowClick?: (row: NoInfer<TData>) => void;
    renderSubComponent?: (props: { row: Row<NoInfer<TData>> }) => React.ReactNode;
    footerRow?: React.ReactNode;

    // States
    isLoading?: boolean;
    error?: string | null;
    onRetry?: () => void;
    emptyState?: React.ReactNode;
    stickyHeader?: boolean;
}

const densityCellClass: Record<TableDensity, string> = {
    compact: 'px-2.5 py-1.5 text-xs',
    comfortable: 'px-3 py-2.5 text-sm',
    spacious: 'px-4 py-3.5 text-sm',
};

export function DataTable<TData>({
    tableId = 'erp_data_table',
    columns,
    data,
    getRowId,
    manualPagination = false,
    paginationMeta,
    onPageChange,
    onPerPageChange,
    manualSorting = false,
    sorting: controlledSorting,
    onSortingChange,
    search,
    onSearchChange,
    searchPlaceholder,
    facets,
    onResetFilters,
    extraToolbarActions,
    enableRowSelection = false,
    onRowSelectionChange,
    bulkActions,
    enableColumnResizing = true,
    defaultColumnPinning = {},
    defaultDensity = 'comfortable',
    activeRowId = null,
    renderSubComponent,
    footerRow,
    isLoading = false,
    error = null,
    onRetry,
    emptyState,
    stickyHeader = true,
}: DataTableProps<TData>) {
    const {
        prefs,
        setDensity,
        setColumnVisibility,
        setColumnSizing,
        setColumnOrder,
        setColumnPinning,
        resetPreferences,
    } = useTablePreferences({
        tableId,
        defaultDensity,
        defaultColumnPinning,
    });

    const [internalSorting, setInternalSorting] = useState<SortingState>(prefs.sorting || []);
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
    const [expanded, setExpanded] = useState<ExpandedState>({});
    const [clientPageIndex, setClientPageIndex] = useState(0);
    const [clientPageSize, setClientPageSize] = useState(10);

    const activeSorting = controlledSorting ?? internalSorting;

    useEffect(() => {
        onRowSelectionChange?.(rowSelection);
    }, [rowSelection, onRowSelectionChange]);

    const table = useReactTable({
        data,
        columns,
        getRowId: getRowId ? (row, idx) => getRowId(row, idx) : undefined,
        state: {
            sorting: activeSorting,
            columnVisibility: prefs.columnVisibility,
            columnSizing: prefs.columnSizing,
            columnOrder: prefs.columnOrder,
            columnPinning: prefs.columnPinning,
            rowSelection,
            expanded,
            ...(manualPagination
                ? {}
                : { pagination: { pageIndex: clientPageIndex, pageSize: clientPageSize } }),
        },
        manualPagination,
        manualSorting,
        pageCount: manualPagination && paginationMeta ? paginationMeta.last_page : undefined,
        enableRowSelection,
        enableColumnResizing,
        columnResizeMode: 'onChange',
        onSortingChange: (updater) => {
            const next = typeof updater === 'function' ? updater(activeSorting) : updater;
            if (onSortingChange) {
                onSortingChange(next);
            } else {
                setInternalSorting(next);
            }
        },
        onColumnVisibilityChange: setColumnVisibility,
        onColumnSizingChange: setColumnSizing,
        onColumnOrderChange: setColumnOrder,
        onColumnPinningChange: setColumnPinning,
        onRowSelectionChange: setRowSelection,
        onExpandedChange: setExpanded,
        getCoreRowModel: getCoreRowModel(),
        ...(!manualSorting ? { getSortedRowModel: getSortedRowModel() } : {}),
        ...(!manualPagination ? { getFilteredRowModel: getFilteredRowModel(), getPaginationRowModel: getPaginationRowModel() } : {}),
        ...(renderSubComponent ? { getExpandedRowModel: getExpandedRowModel() } : {}),
    });

    const selectedCount = Object.keys(rowSelection).filter((k) => rowSelection[k]).length;

    const clientPaginationMeta: PaginationMeta | undefined = !manualPagination
        ? {
              current_page: clientPageIndex + 1,
              last_page: Math.max(1, Math.ceil(data.length / clientPageSize)),
              per_page: clientPageSize,
              total: data.length,
              from: data.length === 0 ? 0 : clientPageIndex * clientPageSize + 1,
              to: Math.min(data.length, (clientPageIndex + 1) * clientPageSize),
          }
        : undefined;

    return (
        <div className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
            <DataTableToolbar
                table={table}
                search={search}
                onSearchChange={onSearchChange}
                searchPlaceholder={searchPlaceholder}
                facets={facets}
                density={prefs.density}
                onDensityChange={setDensity}
                onResetPreferences={resetPreferences}
                onResetFilters={onResetFilters}
                extraActions={extraToolbarActions}
                selectedCount={selectedCount}
                bulkActions={bulkActions}
            />

            {error ? (
                <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
                    <AlertTriangle className="h-8 w-8 text-destructive" />
                    <div className="space-y-1">
                        <p className="text-sm font-semibold text-destructive">Failed to load table data</p>
                        <p className="text-xs text-muted-foreground">{error}</p>
                    </div>
                    {onRetry && (
                        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Retry
                        </Button>
                    )}
                </div>
            ) : (
                <Table>
                    <TableHeader className={cn(stickyHeader && 'sticky top-0 z-10 bg-muted/60 backdrop-blur')}>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id} className="hover:bg-transparent">
                                {headerGroup.headers.map((header) => {
                                    const pinned = header.column.getIsPinned();
                                    return (
                                        <TableHead
                                            key={header.id}
                                            style={{
                                                width: header.getSize(),
                                                left: pinned === 'left' ? `${header.column.getStart('left')}px` : undefined,
                                                right: pinned === 'right' ? `${header.column.getAfter('right')}px` : undefined,
                                            }}
                                            className={cn(
                                                'relative select-none',
                                                pinned && 'sticky z-20 bg-muted/90 backdrop-blur',
                                            )}
                                        >
                                            {header.isPlaceholder
                                                ? null
                                                : flexRender(header.column.columnDef.header, header.getContext())}
                                            {enableColumnResizing && header.column.getCanResize() && (
                                                <div
                                                    onMouseDown={header.getResizeHandler()}
                                                    onTouchStart={header.getResizeHandler()}
                                                    className={cn(
                                                        'absolute top-0 right-0 h-full w-1.5 cursor-col-resize touch-none select-none hover:bg-primary/50',
                                                        header.column.getIsResizing() && 'bg-primary',
                                                    )}
                                                />
                                            )}
                                        </TableHead>
                                    );
                                })}
                            </TableRow>
                        ))}
                    </TableHeader>

                    <TableBody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, idx) => (
                                <TableRow key={`skeleton-${idx}`}>
                                    {table.getVisibleLeafColumns().map((col) => (
                                        <TableCell key={col.id} className={densityCellClass[prefs.density]}>
                                            <Skeleton className="h-4 w-full" />
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        ) : table.getRowModel().rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={table.getVisibleLeafColumns().length} className="h-32 text-center text-muted-foreground">
                                    {emptyState || 'No matching records found.'}
                                </TableCell>
                            </TableRow>
                        ) : (
                            table.getRowModel().rows.map((row) => {
                                const isActiveRow = activeRowId !== null && String(row.id) === String(activeRowId);
                                return (
                                    <React.Fragment key={row.id}>
                                        <TableRow
                                            data-state={row.getIsSelected() ? 'selected' : undefined}
                                            className={cn(
                                                'border-l-4 transition-colors duration-150 motion-reduce:transition-none',
                                                isActiveRow
                                                    ? 'border-l-primary bg-primary/10 hover:bg-primary/15'
                                                    : 'border-l-transparent hover:bg-muted/30',
                                            )}
                                        >
                                            {row.getVisibleCells().map((cell) => {
                                                const pinned = cell.column.getIsPinned();
                                                return (
                                                    <TableCell
                                                        key={cell.id}
                                                        style={{
                                                            left: pinned === 'left' ? `${cell.column.getStart('left')}px` : undefined,
                                                            right: pinned === 'right' ? `${cell.column.getAfter('right')}px` : undefined,
                                                        }}
                                                        className={cn(
                                                            densityCellClass[prefs.density],
                                                            pinned && 'sticky z-10 bg-card/95 backdrop-blur',
                                                        )}
                                                    >
                                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                    </TableCell>
                                                );
                                            })}
                                        </TableRow>
                                        {renderSubComponent && row.getIsExpanded() && (
                                            <TableRow className="bg-muted/20 hover:bg-muted/20">
                                                <TableCell colSpan={row.getVisibleCells().length} className="p-4">
                                                    {renderSubComponent({ row })}
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </React.Fragment>
                                );
                            })
                        )}
                    </TableBody>

                    {footerRow && <TableFooter>{footerRow}</TableFooter>}
                </Table>
            )}

            {manualPagination && paginationMeta && onPageChange ? (
                <ServerPagination
                    meta={paginationMeta}
                    onPageChange={onPageChange}
                    onPerPageChange={onPerPageChange}
                />
            ) : (
                clientPaginationMeta &&
                data.length > 0 && (
                    <ServerPagination
                        meta={clientPaginationMeta}
                        onPageChange={(p) => setClientPageIndex(p - 1)}
                        onPerPageChange={(n) => {
                            setClientPageSize(n);
                            setClientPageIndex(0);
                        }}
                    />
                )
            )}
        </div>
    );
}
