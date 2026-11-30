import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { type NavItem, type NavSection } from '@/types/navigation';
import { Link } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

interface NavigationSearchProps {
    sections?: NavSection[];
}

export function NavigationSearch({ sections = [] }: NavigationSearchProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const searchableItems = useMemo(() => {
        const items: Array<NavItem & { group?: string }> = [];
        for (const section of sections) {
            for (const item of section.items ?? []) {
                if (!item.disabled && item.href) {
                    items.push(item);
                }
            }
            for (const group of section.groups ?? []) {
                for (const item of group.items) {
                    if (!item.disabled && item.href) {
                        items.push({ ...item, group: group.title });
                    }
                }
            }
        }
        return items;
    }, [sections]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return searchableItems;
        return searchableItems.filter(
            (item) => item.title.toLowerCase().includes(q) || item.group?.toLowerCase().includes(q),
        );
    }, [query, searchableItems]);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-2 px-2.5 text-xs text-muted-foreground"
                    aria-label="Search navigation"
                >
                    <Search className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Search...</span>
                    <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium md:inline-block">
                        Ctrl K
                    </kbd>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Quick Navigation</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                    <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search available pages..."
                        autoFocus
                    />
                    <div className="max-h-64 space-y-1 overflow-y-auto">
                        {filtered.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">No matching pages found.</p>
                        ) : (
                            filtered.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <Link
                                        key={`${item.group ?? 'root'}-${item.title}`}
                                        href={item.href!}
                                        onClick={() => setOpen(false)}
                                        className="flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none"
                                    >
                                        <span className="flex items-center gap-2.5">
                                            {Icon && <Icon className="size-4 text-muted-foreground" aria-hidden="true" />}
                                            <span>{item.title}</span>
                                        </span>
                                        {item.group && (
                                            <span className="text-xs text-muted-foreground">{item.group}</span>
                                        )}
                                    </Link>
                                );
                            })
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
