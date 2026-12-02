import { useCallback, useEffect, useState } from 'react';
import type { ColumnOrderState, ColumnPinningState, ColumnSizingState, SortingState, VisibilityState } from '@tanstack/react-table';
import type { DataTablePreferences, TableDensity } from './types';

const PREF_VERSION = 1;

interface UseTablePreferencesOptions {
    tableId: string;
    defaultDensity?: TableDensity;
    defaultPageSize?: number;
    defaultColumnVisibility?: VisibilityState;
    defaultColumnPinning?: ColumnPinningState;
    defaultSorting?: SortingState;
}

export function useTablePreferences({
    tableId,
    defaultDensity = 'comfortable',
    defaultPageSize = 10,
    defaultColumnVisibility = {},
    defaultColumnPinning = {},
    defaultSorting = [],
}: UseTablePreferencesOptions) {
    const storageKey = `erp_dt_prefs_v${PREF_VERSION}_${tableId}`;

    const getInitial = useCallback((): DataTablePreferences => {
        const fallback: DataTablePreferences = {
            version: PREF_VERSION,
            density: defaultDensity,
            pageSize: defaultPageSize,
            columnVisibility: defaultColumnVisibility,
            columnSizing: {},
            columnOrder: [],
            columnPinning: defaultColumnPinning,
            sorting: defaultSorting,
        };
        try {
            const raw = localStorage.getItem(storageKey);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw) as Partial<DataTablePreferences>;
            if (parsed.version !== PREF_VERSION) return fallback;
            return { ...fallback, ...parsed };
        } catch {
            return fallback;
        }
    }, [storageKey, defaultDensity, defaultPageSize, defaultColumnVisibility, defaultColumnPinning, defaultSorting]);

    const [prefs, setPrefs] = useState<DataTablePreferences>(getInitial);

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(prefs));
        } catch {
            // Ignore storage quota errors
        }
    }, [storageKey, prefs]);

    const setDensity = useCallback((density: TableDensity) => {
        setPrefs((p) => ({ ...p, density }));
    }, []);

    const setColumnVisibility = useCallback(
        (updater: VisibilityState | ((old: VisibilityState) => VisibilityState)) => {
            setPrefs((p) => ({
                ...p,
                columnVisibility: typeof updater === 'function' ? updater(p.columnVisibility) : updater,
            }));
        },
        [],
    );

    const setColumnSizing = useCallback(
        (updater: ColumnSizingState | ((old: ColumnSizingState) => ColumnSizingState)) => {
            setPrefs((p) => ({
                ...p,
                columnSizing: typeof updater === 'function' ? updater(p.columnSizing) : updater,
            }));
        },
        [],
    );

    const setColumnOrder = useCallback(
        (updater: ColumnOrderState | ((old: ColumnOrderState) => ColumnOrderState)) => {
            setPrefs((p) => ({
                ...p,
                columnOrder: typeof updater === 'function' ? updater(p.columnOrder) : updater,
            }));
        },
        [],
    );

    const setColumnPinning = useCallback(
        (updater: ColumnPinningState | ((old: ColumnPinningState) => ColumnPinningState)) => {
            setPrefs((p) => ({
                ...p,
                columnPinning: typeof updater === 'function' ? updater(p.columnPinning) : updater,
            }));
        },
        [],
    );

    const resetPreferences = useCallback(() => {
        try {
            localStorage.removeItem(storageKey);
        } catch {
            // Ignore
        }
        setPrefs({
            version: PREF_VERSION,
            density: defaultDensity,
            pageSize: defaultPageSize,
            columnVisibility: defaultColumnVisibility,
            columnSizing: {},
            columnOrder: [],
            columnPinning: defaultColumnPinning,
            sorting: defaultSorting,
        });
    }, [storageKey, defaultDensity, defaultPageSize, defaultColumnVisibility, defaultColumnPinning, defaultSorting]);

    return {
        prefs,
        setDensity,
        setColumnVisibility,
        setColumnSizing,
        setColumnOrder,
        setColumnPinning,
        resetPreferences,
    };
}
