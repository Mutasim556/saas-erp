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
import { Building2, Check, ChevronsUpDown, Plus } from 'lucide-react';

interface BusinessSummary {
    id: number;
    name: string;
    slug: string;
    logo_url: string | null;
}

interface SharedBusinessProps {
    business?: {
        current: BusinessSummary | null;
        list: BusinessSummary[];
    };
}

export function BusinessSwitcher() {
    const { props } = usePage();
    const businessProps = (props as SharedBusinessProps).business;
    const current = businessProps?.current;
    const list = businessProps?.list ?? [];

    if (!current && list.length === 0) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 max-w-[180px] gap-1.5 px-2.5 text-xs font-medium">
                    <Building2 className="size-3.5 shrink-0 text-[var(--grocery-secondary)]" aria-hidden="true" />
                    <span className="truncate">{current ? current.name : 'Select Business'}</span>
                    <ChevronsUpDown className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Businesses</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {list.map((b) => {
                    const isActive = current?.id === b.id;
                    return (
                        <DropdownMenuItem
                            key={b.id}
                            onClick={() => {
                                if (!isActive) {
                                    router.post(route('business.switch', b.id));
                                }
                            }}
                            className="flex items-center justify-between"
                        >
                            <span className="truncate">{b.name}</span>
                            {isActive && <Check className="size-3.5 shrink-0 text-[var(--grocery-primary)]" />}
                        </DropdownMenuItem>
                    );
                })}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href={route('business.index')}>Manage Businesses</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link href={route('business.create')} className="flex items-center gap-1.5">
                        <Plus className="size-3.5" aria-hidden="true" />
                        <span>Create Business</span>
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
