import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Link, router, usePage } from '@inertiajs/react';
import { Check, ChevronsUpDown, Plus, Store } from 'lucide-react';

interface ShopSummary {
    id: number;
    name: string;
    code: string;
    is_primary: boolean;
}

interface SharedShopProps {
    shop?: {
        current: ShopSummary | null;
        list: ShopSummary[];
    };
}

export function ShopSelector() {
    const { props } = usePage();
    const shopProps = (props as SharedShopProps).shop;
    const current = shopProps?.current;
    const list = shopProps?.list ?? [];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="hidden h-8 max-w-[170px] gap-1.5 px-2.5 text-xs font-medium md:inline-flex">
                    <Store className="size-3.5 shrink-0 text-[var(--grocery-accent)]" aria-hidden="true" />
                    <span className="truncate">{current ? current.name : 'No Shop'}</span>
                    <ChevronsUpDown className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Active Shop</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {list.length === 0 ? (
                    <div className="px-2 py-2 text-xs text-muted-foreground">No active shops yet.</div>
                ) : (
                    list.map((s) => {
                        const isActive = current?.id === s.id;
                        return (
                            <DropdownMenuItem
                                key={s.id}
                                onClick={() => {
                                    if (!isActive) {
                                        router.post(route('business.shops.switch', s.id));
                                    }
                                }}
                                className="flex items-center justify-between"
                            >
                                <span className="truncate">
                                    {s.name} <span className="text-muted-foreground">({s.code})</span>
                                </span>
                                {isActive && <Check className="size-3.5 shrink-0 text-[var(--grocery-primary)]" />}
                            </DropdownMenuItem>
                        );
                    })
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href={route('business.shops.index')}>Manage Shops</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link href={route('business.shops.create')} className="flex items-center gap-1.5">
                        <Plus className="size-3.5" aria-hidden="true" />
                        <span>Create Shop</span>
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
