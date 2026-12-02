import { Link } from '@inertiajs/react';
import { ArrowLeft, RotateCcw, ShoppingBasket, Store, User, Warehouse, Wifi, WifiOff } from 'lucide-react';
import AppearanceToggleDropdown from '@/components/appearance-dropdown';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface PosHeaderProps {
    business: { id: number; name: string; logo?: string | null };
    shop: { id: number; name: string; code: string } | null;
    warehouse: { id: number; name: string; code: string } | null;
    operator: { id: number; name: string };
    isOnline: boolean;
}

export function PosHeader({ business, shop, warehouse, operator, isOnline }: PosHeaderProps) {
    return (
        <header className="erp-topbar flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
                {business.logo ? (
                    <img
                        src={`/storage/${business.logo}`}
                        alt={business.name}
                        className="h-10 w-10 shrink-0 rounded-xl border border-white/20 bg-white/10 object-cover"
                    />
                ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/25">
                        <ShoppingBasket className="h-5 w-5" aria-hidden="true" />
                    </div>
                )}

                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-base font-bold tracking-tight">{business.name}</span>
                        <Badge className="border-white/25 bg-white/15 text-[11px] font-semibold text-white hover:bg-white/20">
                            Point of Sale
                        </Badge>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs opacity-90">
                        <span className="flex items-center gap-1">
                            <Store className="h-3.5 w-3.5" aria-hidden="true" />
                            {shop?.name || 'No Shop'}
                        </span>
                        <span className="flex items-center gap-1">
                            <Warehouse className="h-3.5 w-3.5" aria-hidden="true" />
                            {warehouse?.name || 'No Selling Warehouse'}
                        </span>
                        <span className="hidden items-center gap-1 sm:flex">
                            <User className="h-3.5 w-3.5" aria-hidden="true" />
                            {operator.name}
                        </span>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
                <Badge
                    variant={isOnline ? 'outline' : 'destructive'}
                    className="gap-1.5 border-white/25 bg-white/10 text-xs font-medium text-white"
                    title={isOnline ? 'Network connected' : 'Network offline — live server required to post sales'}
                >
                    {isOnline ? <Wifi className="h-3.5 w-3.5 text-emerald-300" /> : <WifiOff className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{isOnline ? 'Connected' : 'No Network'}</span>
                </Badge>

                <AppearanceToggleDropdown />

                <Button variant="outline" size="sm" className="erp-topbar-control h-9 gap-1.5 rounded-lg border font-medium" asChild>
                    <Link href="/grocery/sales-returns/create" className="erp-topbar-control">
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Returns</span>
                    </Link>
                </Button>

                <Button variant="outline" size="sm" className="erp-topbar-control h-9 gap-1.5 rounded-lg border font-medium" asChild>
                    <Link href="/grocery" className="erp-topbar-control">
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Exit POS</span>
                    </Link>
                </Button>
            </div>
        </header>
    );
}
