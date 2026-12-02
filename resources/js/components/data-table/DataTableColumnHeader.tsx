import type { Column } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, EyeOff, Pin, PinOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface DataTableColumnHeaderProps<TData, TValue> {
    column: Column<TData, TValue>;
    title: string;
    className?: string;
    align?: 'left' | 'right' | 'center';
}

export function DataTableColumnHeader<TData, TValue>({
    column,
    title,
    className,
    align = 'left',
}: DataTableColumnHeaderProps<TData, TValue>) {
    const canSort = column.getCanSort();
    const sorted = column.getIsSorted();
    const canHide = column.getCanHide();
    const canPin = column.getCanPin();
    const pinned = column.getIsPinned();

    if (!canSort && !canHide && !canPin) {
        return <div className={cn(align === 'right' && 'text-right', className)}>{title}</div>;
    }

    return (
        <div className={cn('flex items-center gap-1', align === 'right' && 'justify-end', className)}>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="-ml-2 h-7 px-2 text-xs font-medium tracking-wider text-muted-foreground uppercase hover:text-foreground"
                    >
                        <span>{title}</span>
                        {canSort &&
                            (sorted === 'desc' ? (
                                <ArrowDown className="ml-1.5 h-3.5 w-3.5 text-primary" />
                            ) : sorted === 'asc' ? (
                                <ArrowUp className="ml-1.5 h-3.5 w-3.5 text-primary" />
                            ) : (
                                <ArrowUpDown className="ml-1.5 h-3.5 w-3.5 opacity-50" />
                            ))}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={align === 'right' ? 'end' : 'start'}>
                    {canSort && (
                        <>
                            <DropdownMenuItem onClick={() => column.toggleSorting(false)}>
                                <ArrowUp className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                                Sort Ascending
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => column.toggleSorting(true)}>
                                <ArrowDown className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                                Sort Descending
                            </DropdownMenuItem>
                            {sorted && (
                                <DropdownMenuItem onClick={() => column.clearSorting()}>
                                    <ArrowUpDown className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                                    Clear Sort
                                </DropdownMenuItem>
                            )}
                        </>
                    )}
                    {canPin && (
                        <>
                            {canSort && <DropdownMenuSeparator />}
                            <DropdownMenuItem onClick={() => column.pin(pinned === 'left' ? false : 'left')}>
                                {pinned === 'left' ? <PinOff className="mr-2 h-3.5 w-3.5" /> : <Pin className="mr-2 h-3.5 w-3.5" />}
                                {pinned === 'left' ? 'Unpin Left' : 'Pin to Left'}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => column.pin(pinned === 'right' ? false : 'right')}>
                                {pinned === 'right' ? <PinOff className="mr-2 h-3.5 w-3.5" /> : <Pin className="mr-2 h-3.5 w-3.5" />}
                                {pinned === 'right' ? 'Unpin Right' : 'Pin to Right'}
                            </DropdownMenuItem>
                        </>
                    )}
                    {canHide && (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
                                <EyeOff className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                                Hide Column
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
