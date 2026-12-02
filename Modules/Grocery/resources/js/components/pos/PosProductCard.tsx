import { Info, Layers, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';
import { formatBdt, getDisplayVariant, getEffectiveAvailability, type PosCatalogItem } from './PosTypes';

interface PosProductCardProps {
    item: PosCatalogItem;
    hasWarehouse: boolean;
    density?: 'comfortable' | 'compact';
    onAdd: (item: PosCatalogItem) => void;
    onOpenUnits?: (item: PosCatalogItem) => void;
    onOpenPriceDetails?: (item: PosCatalogItem) => void;
    justAdded?: boolean;
}

export function PosProductCard({ item, hasWarehouse, density = 'comfortable', onAdd, onOpenUnits, onOpenPriceDetails, justAdded = false }: PosProductCardProps) {
    const isCompact = density === 'compact';
    const availability = getEffectiveAvailability(item);
    const isEligible = hasWarehouse && availability.canSell;
    const hasPrice = item.price_status === 'resolved' && item.resolved_price !== null;
    const isWholesale = item.resolved_tier === 'wholesale';
    const isBelowMinWholesale = item.price_status === 'below_wholesale_minimum';
    const variantLabel = getDisplayVariant(item);
    const CategoryIcon = getCategoryIcon(item.category_icon);
    const colorScheme = getCategoryColor(item.category_color);
    const showUnitSelector = Boolean(onOpenUnits) && ((item.available_units?.length ?? 0) > 1 || Boolean(item.allow_decimal));

    return (
        <div
            role="button"
            tabIndex={isEligible ? 0 : -1}
            aria-disabled={!isEligible}
            onClick={() => isEligible && onAdd(item)}
            onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && isEligible) {
                    e.preventDefault();
                    onAdd(item);
                }
            }}
            className={cn(
                'group relative flex flex-col justify-between border bg-card text-left shadow-xs transition-all duration-150 motion-reduce:transition-none',
                isCompact ? 'rounded-xl p-2.5' : 'rounded-2xl p-3.5',
                isEligible
                    ? 'cursor-pointer border-border/80 hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-md active:scale-[0.99] motion-reduce:hover:translate-y-0'
                    : 'cursor-not-allowed border-border/60 bg-muted/25 opacity-90',
                justAdded && 'ring-2 ring-emerald-500/70 border-emerald-500',
            )}
        >
            <div className={isCompact ? 'space-y-1.5' : 'space-y-2.5'}>
                <div className="flex items-start justify-between gap-2">
                    {item.image_path ? (
                        <img
                            src={`/storage/${item.image_path}`}
                            alt={item.name}
                            className={cn(
                                'shrink-0 border border-border/60 object-cover',
                                isCompact ? 'h-8 w-8 rounded-lg' : 'h-11 w-11 rounded-xl',
                            )}
                        />
                    ) : (
                        <div
                            className={cn(
                                'flex shrink-0 items-center justify-center',
                                isCompact ? 'h-8 w-8 rounded-lg' : 'h-11 w-11 rounded-xl',
                                colorScheme.iconClass,
                            )}
                        >
                            <CategoryIcon className={isCompact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
                        </div>
                    )}

                    <Badge variant="outline" className={cn('text-[10px] font-medium', availability.badgeClass)}>
                        {availability.label}
                    </Badge>
                </div>

                <div>
                    <div className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                        {item.name}
                    </div>
                    {item.name_bn && (
                        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{item.name_bn}</div>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        {variantLabel && <span className="truncate font-medium text-foreground/80">{variantLabel}</span>}
                        {variantLabel && <span>·</span>}
                        <span className="font-mono">{item.sku}</span>
                        {item.wholesale_price && (
                            <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 px-1.5 py-0 text-[10px] text-indigo-700 dark:text-indigo-300">
                                {item.wholesale_minimum_quantity
                                    ? `WS ≥${item.wholesale_minimum_quantity}: ৳${Number(item.wholesale_price).toLocaleString()}`
                                    : `WS: ৳${Number(item.wholesale_price).toLocaleString()}`}
                            </Badge>
                        )}
                        {item.has_pending_approval && (
                            <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 px-1.5 py-0 text-[10px] text-amber-700 dark:text-amber-300">
                                Pending Approval
                            </Badge>
                        )}
                    </div>
                </div>
            </div>

            <div className={cn('flex items-center justify-between gap-2 border-t border-border/60', isCompact ? 'mt-2 pt-2' : 'mt-3 pt-2.5')}>
                <div className="min-w-0">
                    {hasPrice ? (
                        <div className="flex flex-wrap items-baseline gap-1">
                            <span
                                className={cn(
                                    'font-bold tracking-tight tabular-nums',
                                    isCompact ? 'text-sm' : 'text-base',
                                    isWholesale
                                        ? 'text-indigo-600 dark:text-indigo-400'
                                        : 'text-emerald-600 dark:text-emerald-400',
                                )}
                            >
                                {formatBdt(item.resolved_price)}
                            </span>
                            <span className="text-[11px] text-muted-foreground">/{item.unit_short_name}</span>
                            <Badge
                                variant="outline"
                                className={cn(
                                    'ml-0.5 px-1 py-0 text-[9px] font-semibold uppercase',
                                    isWholesale
                                        ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                                )}
                            >
                                {isWholesale ? 'WS' : 'RT'}
                            </Badge>
                        </div>
                    ) : isBelowMinWholesale ? (
                        <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            Min {item.minimum_quantity} for WS
                        </div>
                    ) : (
                        <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                            {isWholesale ? 'No wholesale price' : 'Price not configured'}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1">
                    {onOpenPriceDetails && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onOpenPriceDetails(item);
                            }}
                            title="View retail, wholesale & pricing details"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground hover:border-primary/50 hover:text-primary"
                        >
                            <Info className="h-3.5 w-3.5" />
                        </button>
                    )}
                    {showUnitSelector && isEligible && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onOpenUnits?.(item);
                            }}
                            title="Select sales unit / quantity / sell by amount"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                        >
                            <Layers className="h-3 w-3" />
                            Units
                        </button>
                    )}
                    {isEligible && (
                        <span
                            className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-xs transition-transform group-hover:scale-105 motion-reduce:transition-none',
                                isWholesale ? 'bg-indigo-600' : 'bg-emerald-600',
                            )}
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
