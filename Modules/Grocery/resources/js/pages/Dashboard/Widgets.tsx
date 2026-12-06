import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Badge } from '@/components/ui/badge';
import { LayoutGrid } from 'lucide-react';

export default function DashboardWidgets({ widgets }: { widgets: any[] }) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Widget Catalog', href: '/grocery/dashboard/widgets' }]}>
            <Head title="Dashboard Widget Catalog" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <LayoutGrid className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">Dashboard Widget Catalog</h1>
                        <p className="text-xs text-muted-foreground">Authorized analytical widgets available for your business.</p>
                    </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {widgets.map((w) => (
                        <div key={w.id} className="rounded-xl border bg-card p-4">
                            <div className="flex items-center justify-between">
                                <Badge variant="outline">{w.category}</Badge>
                                <span className="text-xs text-muted-foreground">{w.type}</span>
                            </div>
                            <h3 className="mt-2 font-semibold">{w.title}</h3>
                            <p className="mt-1 text-xs text-muted-foreground">Default span: {w.size} columns</p>
                        </div>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
