import type { ColumnOrderState, ColumnPinningState, ColumnSizingState, SortingState, VisibilityState } from '@tanstack/react-table';

export type TableDensity = 'compact' | 'comfortable' | 'spacious';

export interface DataTablePreferences {
    version: number;
    density: TableDensity;
    pageSize: number;
    columnVisibility: VisibilityState;
    columnSizing: ColumnSizingState;
    columnOrder: ColumnOrderState;
    columnPinning: ColumnPinningState;
    sorting: SortingState;
}

export interface FacetOption {
    label: string;
    value: string;
    count?: number;
}

export interface DataTableFacetConfig {
    id: string;
    label: string;
    value: string;
    options: FacetOption[];
    onChange: (value: string) => void;
}
