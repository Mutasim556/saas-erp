import type { Table } from '@tanstack/react-table';
import { Columns3, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import React from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { DataTableFacetConfig, TableDensity } from './types';

interface DataTableToolbarProps<TData> {
    table: Table<TData>;
    search?: string;
    onSearchChange?: (value: string) => void;
    searchPlaceholder?: string;
    facets?: DataTableFacetConfig[];
    density?: TableDensity;
    onDensityChange?: (density: TableDensity) => void;
    onResetPreferences?: () => void;
    onResetFilters?: () => void;
    extraActions?: React.ReactNode;
    selectedCount?: number;
    bulkActions?: React.ReactNode;
}

export function DataTableToolbar<TData>({
    table,
    search,
    onSearchChange,
    searchPlaceholder = 'Search...',
    facets = [],
    density = 'comfortable',
    onDensityChange,
    onResetPreferences,
    onResetFilters,
    extraActions,
    selectedCount = 0,
    bulkActions,
}: DataTableToolbarProps<TData>) {
    const hideableColumns = table.getAllColumns().filter((col) => typeof col.accessorFn !== 'undefined' && col.getCanHide());
    const hasActiveFilters = Boolean(search) || facets.some((f) => f.value && f.value !== 'all');

    return (
        <div className="flex flex-col gap-3 border-b bg-card/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
                {onSearchChange && (
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search ?? ''}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder={searchPlaceholder}
                            className="h-9 pl-8 text-sm"
                        />
                    </div>
                )}

                {facets.map((facet) => (
                    <Select key={facet.id} value={facet.value || 'all'} onValueChange={facet.onChange}>
                        <SelectTrigger className="h-9 w-auto min-w-[140px] text-xs sm:text-sm">
                            <SelectValue placeholder={facet.label} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All {facet.label}</SelectItem>
                            {facet.options.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                    {opt.count !== undefined ? ` (${opt.count})` : ''}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                ))}

                {hasActiveFilters && onResetFilters && (
                    <Button type="button" variant="ghost" size="sm" onClick={onResetFilters} className="h-9 px-2.5 text-xs">
                        <X className="mr-1 h-3.5 w-3.5" />
                        Clear Filters
                    </Button>
                )}

                {selectedCount > 0 && (
                    <div className="flex items-center gap-2 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                        <span>{selectedCount} selected</span>
                        {bulkActions}
                    </div>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
                {extraActions}

                {onDensityChange && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="outline" size="sm" className="h-9 text-xs">
                                <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
                                Density
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Row Density</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuRadioGroup value={density} onValueChange={(v) => onDensityChange(v as TableDensity)}>
                                <DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem>
                                <DropdownMenuRadioItem value="comfortable">Comfortable</DropdownMenuRadioItem>
                                <DropdownMenuRadioItem value="spacious">Spacious</DropdownMenuRadioItem>
                            </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}

                {hideableColumns.length > 0 && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="outline" size="sm" className="h-9 text-xs">
                                <Columns3 className="mr-1.5 h-3.5 w-3.5" />
                                Columns
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="max-h-72 w-52 overflow-y-auto">
                            <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {hideableColumns.map((column) => (
                                <DropdownMenuCheckboxItem
                                    key={column.id}
                                    className="capitalize"
                                    checked={column.getIsVisible()}
                                    onCheckedChange={(value) => column.toggleVisibility(Boolean(value))}
                                >
                                    {(column.columnDef.meta as any)?.label || column.id.replace(/_/g, ' ')}
                                </DropdownMenuCheckboxItem>
                            ))}
                            {onResetPreferences && (
                                <>
                                    <DropdownMenuSeparator />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="w-full justify-start text-xs"
                                        onClick={onResetPreferences}
                                    >
                                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                        Reset Table Preferences
                                    </Button>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </div>
    );
}
