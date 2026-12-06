import { useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LayoutGrid, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';

interface Widget {
    id: string;
    title: string;
    category: string;
    type: string;
    size: number;
}

export default function DashboardCustomize({ widgets }: { widgets: Widget[] }) {
    const [layout, setLayout] = useState<Widget[]>(widgets);

    const move = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= layout.length) return;
        const next = [...layout];
        [next[idx], next[target]] = [next[target], next[idx]];
        setLayout(next);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Dashboard', href: '/grocery/dashboard' }, { title: 'Customize', href: '/grocery/dashboard/customize' }]}>
            <Head title="Customize Executive Dashboard" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                            <LayoutGrid className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold">Customize Executive Dashboard</h1>
                            <p className="text-xs text-muted-foreground">Reorder or restore default dashboard widgets.</p>
                        </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setLayout(widgets)}>
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        Restore Defaults
                    </Button>
                </div>

                <div className="space-y-2">
                    {layout.map((w, idx) => (
                        <div key={w.id} className="flex items-center justify-between rounded-xl border bg-card p-3">
                            <div className="flex items-center gap-3">
                                <Badge variant="outline">{w.category}</Badge>
                                <span className="font-medium text-sm">{w.title}</span>
                                <span className="text-xs text-muted-foreground">({w.type}, {w.size} cols)</span>
                            </div>
                            <div className="flex gap-1">
                                <Button size="sm" variant="outline" onClick={() => move(idx, -1)} disabled={idx === 0}>
                                    <ArrowUp className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => move(idx, 1)} disabled={idx === layout.length - 1}>
                                    <ArrowDown className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
