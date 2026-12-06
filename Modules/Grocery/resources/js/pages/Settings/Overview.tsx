import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    Bell,
    Building2,
    ChevronRight,
    CreditCard,
    FileText,
    Globe,
    History,
    Landmark,
    Package,
    Percent,
    Search,
    Server,
    Settings2,
    ShieldCheck,
    ShoppingBag,
    Store,
    Truck,
    Users,
    Warehouse,
    type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';

interface CategoryItem {
    slug: string;
    label: string;
    description: string;
    accent: string;
    setting_count: number;
}

interface RecentChange {
    id: number;
    key: string;
    category: string;
    previous_value: string | null;
    new_value: string | null;
    scope_type: string;
    created_at: string;
    changed_by_name: string | null;
}

interface SearchableSetting {
    key: string;
    category: string;
    label: string;
    description: string;
}

interface Props {
    kpis: {
        configured_settings: number;
        active_policies: number;
        configuration_issues: number;
        recent_changes: number;
    };
    categories: CategoryItem[];
    recentChanges: RecentChange[];
    searchableSettings: SearchableSetting[];
}

const ICONS: Record<string, LucideIcon> = {
    business: Building2,
    workplaces: Warehouse,
    products: Package,
    pricing: Percent,
    inventory: Store,
    purchases: Truck,
    customers: Users,
    pos: ShoppingBag,
    payments: CreditCard,
    finance: Landmark,
    documents: FileText,
    reports: Activity,
    notifications: Bell,
    security: ShieldCheck,
    localization: Globe,
    system: Server,
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery/dashboard' },
    { title: 'Business Settings', href: '/grocery/settings' },
];

export default function SettingsOverview({ kpis, categories, recentChanges, searchableSettings }: Props) {
    const [search, setSearch] = useState('');

    const matchedSettings = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return [];
        return searchableSettings
            .filter(
                (s) =>
                    s.label.toLowerCase().includes(q) ||
                    s.description.toLowerCase().includes(q) ||
                    s.key.toLowerCase().includes(q) ||
                    s.category.toLowerCase().includes(q),
            )
            .slice(0, 8);
    }, [search, searchableSettings]);

    const filteredCategories = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return categories;
        return categories.filter(
            (c) =>
                c.label.toLowerCase().includes(q) ||
                c.description.toLowerCase().includes(q) ||
                c.slug.toLowerCase().includes(q),
        );
    }, [search, categories]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Business Settings" />
            <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                            style={{ background: 'linear-gradient(135deg, #4338CA 0%, #6366F1 100%)' }}
                        >
                            <Settings2 className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Business Settings</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Configure and manage your ERP from one centralized workspace.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => document.getElementById('recent-changes-section')?.scrollIntoView({ behavior: 'smooth' })}
                        >
                            <History className="mr-1.5 h-4 w-4" />
                            Configuration History
                        </Button>
                    </div>
                </div>

                <MetricCardGrid columns={4}>
                    <MetricCard
                        title="Configured Settings"
                        value={kpis.configured_settings}
                        icon={Settings2}
                        variant="indigo"
                        subtitle="Persisted business overrides"
                    />
                    <MetricCard
                        title="Active Business Policies"
                        value={kpis.active_policies}
                        icon={ShieldCheck}
                        variant="emerald"
                        subtitle="Registered typed policies"
                    />
                    <MetricCard
                        title="Configuration Issues"
                        value={kpis.configuration_issues}
                        icon={AlertTriangle}
                        variant="amber"
                        subtitle="All policies valid"
                    />
                    <MetricCard
                        title="Recent Changes"
                        value={kpis.recent_changes}
                        icon={History}
                        variant="blue"
                        subtitle="Recorded audit events"
                    />
                </MetricCardGrid>

                <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search settings, features or configuration options..."
                        className="h-12 rounded-xl pl-10 text-sm"
                    />
                    {matchedSettings.length > 0 && (
                        <div className="mt-2 rounded-xl border bg-card p-2 shadow-md">
                            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Matching Settings
                            </div>
                            <div className="divide-y">
                                {matchedSettings.map((item) => (
                                    <button
                                        key={item.key}
                                        type="button"
                                        onClick={() => router.visit(`/grocery/settings/${item.category}`)}
                                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted/50"
                                    >
                                        <div>
                                            <div className="font-medium">{item.label}</div>
                                            <div className="text-xs text-muted-foreground">{item.description}</div>
                                        </div>
                                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs capitalize">
                                            {item.category}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredCategories.map((cat) => {
                        const Icon = ICONS[cat.slug] ?? Settings2;
                        return (
                            <button
                                key={cat.slug}
                                type="button"
                                onClick={() => router.visit(`/grocery/settings/${cat.slug}`)}
                                className="flex min-h-[156px] flex-col items-stretch justify-between gap-3 rounded-[14px] border bg-card p-5 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-primary hover:shadow-md motion-reduce:transition-none"
                            >
                                <div
                                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                                    style={{ color: cat.accent, backgroundColor: `${cat.accent}18` }}
                                >
                                    <Icon className="h-[22px] w-[22px]" />
                                </div>
                                <div className="flex-1">
                                    <h3 className="text-base font-semibold">{cat.label}</h3>
                                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{cat.description}</p>
                                </div>
                                <div className="flex items-center justify-between border-t pt-3 text-xs font-medium text-primary">
                                    <span>{cat.setting_count > 0 ? `${cat.setting_count} settings` : 'Manage settings'}</span>
                                    <ChevronRight className="h-4 w-4" />
                                </div>
                            </button>
                        );
                    })}
                </div>

                <Card id="recent-changes-section" className="rounded-[14px]">
                    <CardHeader>
                        <CardTitle className="text-base">Recent Configuration Changes</CardTitle>
                        <CardDescription>Audited history of setting updates across your business.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {recentChanges.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">
                                No configuration changes recorded yet.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b text-xs text-muted-foreground">
                                            <th className="py-2 pr-4 font-medium">Setting</th>
                                            <th className="py-2 pr-4 font-medium">Category</th>
                                            <th className="py-2 pr-4 font-medium">Previous</th>
                                            <th className="py-2 pr-4 font-medium">New</th>
                                            <th className="py-2 pr-4 font-medium">Scope</th>
                                            <th className="py-2 pr-4 font-medium">Changed By</th>
                                            <th className="py-2 font-medium">Changed At</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {recentChanges.map((row) => (
                                            <tr key={row.id}>
                                                <td className="py-2.5 pr-4 font-mono text-xs">{row.key}</td>
                                                <td className="py-2.5 pr-4 capitalize">{row.category}</td>
                                                <td className="py-2.5 pr-4 text-muted-foreground">{row.previous_value ?? '—'}</td>
                                                <td className="py-2.5 pr-4 font-medium">{row.new_value ?? 'Default'}</td>
                                                <td className="py-2.5 pr-4 capitalize">{row.scope_type}</td>
                                                <td className="py-2.5 pr-4">{row.changed_by_name ?? 'System'}</td>
                                                <td className="py-2.5 text-xs text-muted-foreground">{row.created_at}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
