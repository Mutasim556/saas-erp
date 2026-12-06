import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export interface PaginationMeta {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from?: number | null;
    to?: number | null;
}

interface ServerPaginationProps {
    meta: PaginationMeta;
    onPageChange: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;
    pageSizes?: number[];
}

export function ServerPagination({
    meta,
    onPageChange,
    onPerPageChange,
    pageSizes = [10, 25, 50, 100],
}: ServerPaginationProps) {
    const { current_page, last_page, per_page, total, from, to } = meta;

    const getPageNumbers = (): (number | 'ellipsis')[] => {
        if (last_page <= 7) {
            return Array.from({ length: last_page }, (_, i) => i + 1);
        }
        const pages: (number | 'ellipsis')[] = [1];
        if (current_page > 3) pages.push('ellipsis');
        const start = Math.max(2, current_page - 1);
        const end = Math.min(last_page - 1, current_page + 1);
        for (let i = start; i <= end; i++) pages.push(i);
        if (current_page < last_page - 2) pages.push('ellipsis');
        pages.push(last_page);
        return pages;
    };

    return (
        <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground sm:text-sm">
                <span>
                    Showing <span className="font-medium text-foreground">{from ?? 0}</span>–
                    <span className="font-medium text-foreground">{to ?? 0}</span> of{' '}
                    <span className="font-medium text-foreground">{total}</span> records
                </span>
                {onPerPageChange && (
                    <div className="flex items-center gap-1.5">
                        <span>Rows:</span>
                        <Select
                            value={String(per_page)}
                            onValueChange={(val) => onPerPageChange(Number(val))}
                        >
                            <SelectTrigger className="h-8 w-[72px] text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {pageSizes.map((size) => (
                                    <SelectItem key={size} value={String(size)}>
                                        {size}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>

            <div className="flex items-center gap-1">
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={current_page <= 1}
                    onClick={() => onPageChange(1)}
                    aria-label="First page"
                >
                    <ChevronsLeft className="h-4 w-4" />
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={current_page <= 1}
                    onClick={() => onPageChange(current_page - 1)}
                    aria-label="Previous page"
                >
                    <ChevronLeft className="h-4 w-4" />
                </Button>

                {getPageNumbers().map((p, idx) =>
                    p === 'ellipsis' ? (
                        <span key={`e-${idx}`} className="px-1.5 text-xs text-muted-foreground">
                            …
                        </span>
                    ) : (
                        <Button
                            key={p}
                            type="button"
                            variant={p === current_page ? 'default' : 'outline'}
                            size="sm"
                            className="h-8 min-w-[32px] px-2 text-xs"
                            onClick={() => onPageChange(p)}
                        >
                            {p}
                        </Button>
                    ),
                )}

                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={current_page >= last_page}
                    onClick={() => onPageChange(current_page + 1)}
                    aria-label="Next page"
                >
                    <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={current_page >= last_page}
                    onClick={() => onPageChange(last_page)}
                    aria-label="Last page"
                >
                    <ChevronsRight className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
