import { type ColumnDef } from '@tanstack/react-table';
import { Info, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';
import { formatBdt, getDisplayVariant, getEffectiveAvailability, type PosCatalogItem } from './PosTypes';

interface PosProductTableProps {
    items: PosCatalogItem[];
    hasWarehouse: boolean;
    onAdd: (item: PosCatalogItem) => void;
    onOpenPriceDetails?: (item: PosCatalogItem) => void;
}

export function PosProductTable({ items, hasWarehouse, onAdd, onOpenPriceDetails }: PosProductTableProps) {
    const columns = useMemo<ColumnDef<PosCatalogItem>[]>(
        () => [
            {
                id: 'product',
                header: 'Product',
                cell: ({ row }) => {
                    const item = row.original;
                    const variantLabel = getDisplayVariant(item);
                    const CategoryIcon = getCategoryIcon(item.category_icon);
                    const colorScheme = getCategoryColor(item.category_color);
                    return (
                        <div className="flex items-center gap-3">
                            {item.image_path ? (
                                <img
                                    src={`/storage/${item.image_path}`}
                                    alt={item.name}
                                    className="h-9 w-9 shrink-0 rounded-lg border object-cover"
                                />
                            ) : (
                                <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', colorScheme.iconClass)}>
                                    <CategoryIcon className="h-4 w-4" aria-hidden="true" />
                                </div>
                            )}
                            <div className="min-w-0">
                                <div className="truncate font-semibold text-foreground">{item.name}</div>
                                <div className="truncate text-xs text-muted-foreground">
                                    {variantLabel ? `${variantLabel} · ` : ''}
                                    <span className="font-mono">{item.sku}</span>
                                </div>
                            </div>
                        </div>
                    );
                },
            },
            {
                id: 'category',
                header: 'Category',
                cell: ({ row }) => (
                    <span className="text-xs text-muted-foreground">{row.original.category_name ?? '—'}</span>
                ),
            },
            {
                id: 'stock',
                header: 'Availability',
                cell: ({ row }) => {
                    const avail = getEffectiveAvailability(row.original);
                    return (
                        <Badge variant="outline" className={cn('text-[11px]', avail.badgeClass)}>
                            {avail.label}
                        </Badge>
                    );
                },
            },
            {
                id: 'price',
                header: () => <div className="text-right">Price</div>,
                cell: ({ row }) => {
                    const item = row.original;
                    const hasPrice = item.price_status === 'resolved' && item.resolved_price !== null;
                    const isWholesale = item.resolved_tier === 'wholesale';
                    return (
                        <div className="text-right font-semibold tabular-nums">
                            {hasPrice ? (
                                <span className={isWholesale ? 'text-indigo-600 dark:text-indigo-400' : 'text-emerald-600 dark:text-emerald-400'}>
                                    {formatBdt(item.resolved_price)}
                                    <span className="text-[11px] font-normal text-muted-foreground">/{item.unit_short_name}</span>
                                    <span className="ml-1 text-[10px] uppercase opacity-80">({isWholesale ? 'WS' : 'RT'})</span>
                                </span>
                            ) : (
                                <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                                    {item.price_status === 'below_wholesale_minimum' ? `Min ${item.minimum_quantity}` : 'Not set'}
                                </span>
                            )}
                        </div>
                    );
                },
            },
            {
                id: 'action',
                header: () => <div className="text-right">Action</div>,
                cell: ({ row }) => {
                    const item = row.original;
                    const avail = getEffectiveAvailability(item);
                    const isEligible = hasWarehouse && avail.canSell;
                    return (
                        <div className="flex justify-end gap-1.5">
                            {onOpenPriceDetails && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => onOpenPriceDetails(item)}
                                    className="h-8 w-8 p-0"
                                    title="Price Details"
                                >
                                    <Info className="h-3.5 w-3.5" />
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="sm"
                                disabled={!isEligible}
                                onClick={() => onAdd(item)}
                                className="h-8 gap-1 bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Add
                            </Button>
                        </div>
                    );
                },
            },
        ],
        [hasWarehouse, onAdd, onOpenPriceDetails],
    );

    return (
        <DataTable
            tableId="grocery-pos-catalog"
            columns={columns}
            data={items}
            getRowId={(row) => String(row.id)}
            defaultDensity="compact"
        />
    );
}
