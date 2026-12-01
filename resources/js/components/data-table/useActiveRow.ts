import { useCallback, useState } from 'react';

export function useActiveRow<TKey extends string | number = number>(initialId: TKey | null = null) {
    const [activeRowId, setActiveRowId] = useState<TKey | null>(initialId);

    const activateRow = useCallback((id: TKey) => {
        setActiveRowId(id);
    }, []);

    const clearActiveRow = useCallback(() => {
        setActiveRowId(null);
    }, []);

    return { activeRowId, activateRow, clearActiveRow };
}
