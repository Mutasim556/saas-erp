import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, Link, router } from '@inertiajs/react';
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table';
import { motion } from 'framer-motion';
import {
    Archive,
    CheckCircle2,
    Copy,
    DollarSign,
    Edit,
    Eye,
    FileText,
    GitCompare,
    LayoutGrid,
    List,
    MoreHorizontal,
    Package,
    Plus,
    RotateCcw,
    Search,
    Send,
    Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

export interface PackageRow {
    id: number;
    code: string;
    name: string;
    name_bn: string | null;
    short_description: string | null;
    description: string | null;
    icon: string;
    accent_color: string;
    badge_text: string | null;
    display_order: number;
    visibility: 'public' | 'internal';
    status: 'draft' | 'published' | 'archived';
    is_featured: boolean;
    version_number: number;
    currency: string;
    is_free: boolean;
    prices: Record<string, { price: number; enabled: boolean }>;
    monthly_price: number;
    yearly_price: number;
    annual_savings: { savings_amount: number; savings_percent: number; monthly_equivalent: number };
    modules: string[];
    features: string[];
    feature_count: number;
    resource_limits: Record<string, { mode: 'limited' | 'unlimited'; value: number | null }>;
    trial_enabled: boolean;
    trial_days: number;
    published_at: string | null;
    updated_at: string;
}

interface Props {
    admin: any;
    kpis: {
        total_packages: number;
        published_packages: number;
        draft_packages: number;
        paid_packages: number;
        free_packages: number;
        archived_packages: number;
    };
    packages: PackageRow[];
    analytics: {
        lifecycle_distribution: Array<{ status: string; label: string; count: number; color: string }>;
        price_comparison: Array<{ name: string; monthly: number; yearly: number }>;
    };
    filters: { search: string; status: string; visibility: string };
}

export default function PackagesIndex({ admin, kpis, packages, analytics, filters }: Props) {
    const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
    const [search, setSearch] = useState(filters.search ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [billingInterval, setBillingInterval] = useState<'monthly' | 'yearly'>('monthly');
    const [detailsPkg, setDetailsPkg] = useState<PackageRow | null>(null);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/admin/packages',
            { search, status: statusFilter, ...overrides },
            { preserveState: true, preserveScroll: true }
        );
    };

    const columns = useMemo<ColumnDef<PackageRow>[]>(
        () => [
            {
                accessorKey: 'name',
                header: 'Package',
                cell: ({ row }) => (
                    <div>
                        <div className="font-semibold text-sm">{row.original.name}</div>
                        <div className="text-xs font-mono text-muted-foreground">
                            {row.original.code} · v{row.original.version_number}
                        </div>
                    </div>
                ),
            },
            {
                accessorKey: 'monthly_price',
                header: 'Monthly',
                cell: ({ row }) => (
                    <span className="font-semibold text-xs">
                        {row.original.is_free ? 'Free' : `${row.original.currency} ${row.original.monthly_price.toLocaleString()}`}
                    </span>
                ),
            },
            {
                accessorKey: 'yearly_price',
                header: 'Annual',
                cell: ({ row }) => (
                    <span className="text-xs">
                        {row.original.is_free ? 'Free' : `${row.original.currency} ${row.original.yearly_price.toLocaleString()}`}
                    </span>
                ),
            },
            {
                accessorKey: 'feature_count',
                header: 'Features',
                cell: ({ row }) => <Badge variant="secondary">{row.original.feature_count} features</Badge>,
            },
            {
                accessorKey: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <Badge
                        variant={row.original.status === 'published' ? 'default' : row.original.status === 'archived' ? 'destructive' : 'secondary'}
                        className="capitalize"
                    >
                        {row.original.status}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                header: '',
                cell: ({ row }) => {
                    const p = row.original;
                    return (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
                                <DropdownMenuItem className="h-9 cursor-pointer" onClick={() => setDetailsPkg(p)}>
                                    <Eye className="mr-2 h-4 w-4" /> View Package Details
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild className="h-9 cursor-pointer">
                                    <Link href={`/admin/packages/${p.id}/edit`}>
                                        <Edit className="mr-2 h-4 w-4" /> Edit Package
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    className="h-9 cursor-pointer"
                                    onClick={() => router.post(`/admin/packages/${p.id}/duplicate`, {}, { preserveScroll: true })}
                                >
                                    <Copy className="mr-2 h-4 w-4" /> Duplicate Package
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {p.status === 'draft' && (
                                    <DropdownMenuItem
                                        className="h-9 cursor-pointer text-emerald-400"
                                        onClick={() => router.post(`/admin/packages/${p.id}/publish`, {}, { preserveScroll: true })}
                                    >
                                        <Send className="mr-2 h-4 w-4" /> Publish Draft
                                    </DropdownMenuItem>
                                )}
                                {p.status !== 'archived' ? (
                                    <DropdownMenuItem
                                        className="h-9 cursor-pointer text-rose-400"
                                        onClick={() => router.post(`/admin/packages/${p.id}/archive`, {}, { preserveScroll: true })}
                                    >
                                        <Archive className="mr-2 h-4 w-4" /> Archive Package
                                    </DropdownMenuItem>
                                ) : (
                                    <DropdownMenuItem
                                        className="h-9 cursor-pointer text-emerald-400"
                                        onClick={() => router.post(`/admin/packages/${p.id}/restore`, {}, { preserveScroll: true })}
                                    >
                                        <RotateCcw className="mr-2 h-4 w-4" /> Restore Package
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    );
                },
            },
        ],
        []
    );

    const table = useReactTable({ data: packages, columns, getCoreRowModel: getCoreRowModel() });

    const kpiCards = [
        { label: 'Total Packages', value: kpis.total_packages, gradient: 'from-[#1E1B4B] to-[#4338CA]', icon: Package, filter: '' },
        { label: 'Published Packages', value: kpis.published_packages, gradient: 'from-[#022C22] to-[#047857]', icon: CheckCircle2, filter: 'published' },
        { label: 'Draft Packages', value: kpis.draft_packages, gradient: 'from-[#451A03] to-[#B45309]', icon: FileText, filter: 'draft' },
        { label: 'Paid Packages', value: kpis.paid_packages, gradient: 'from-[#082F49] to-[#0369A1]', icon: DollarSign, filter: '' },
        { label: 'Free Packages', value: kpis.free_packages, gradient: 'from-[#134E4A] to-[#0D9488]', icon: Sparkles, filter: '' },
        { label: 'Archived Packages', value: kpis.archived_packages, gradient: 'from-[#4C0519] to-[#BE123C]', icon: Archive, filter: 'archived' },
    ];

    return (
        <PlatformLayout admin={admin} title="Subscription Packages">
            <Head title="Subscription Packages" />

            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
            >
                {/* Premium Header */}
                <div className="rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] p-6 text-white shadow-lg">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                                <Package className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                    Subscription Management
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
                                    Subscription Packages
                                </h1>
                                <p className="text-sm text-indigo-100">
                                    Design flexible pricing plans, configure business capabilities and manage subscription offerings.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <RefreshButton className="bg-white/15 text-white hover:bg-white/25 border-0" />
                            <Button type="button" variant="secondary" size="sm" asChild>
                                <Link href="/admin/packages/compare">
                                    <GitCompare className="mr-1.5 h-4 w-4" /> Compare Packages
                                </Link>
                            </Button>
                            <Button type="button" size="sm" className="bg-white text-indigo-950 hover:bg-indigo-50" asChild>
                                <Link href="/admin/packages/create">
                                    <Plus className="mr-1.5 h-4 w-4" /> Create Package
                                </Link>
                            </Button>
                        </div>
                    </div>
                </div>

                {/* 6 KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((kpi, idx) => {
                        const Icon = kpi.icon;
                        return (
                            <motion.button
                                key={kpi.label}
                                type="button"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05, duration: 0.25 }}
                                onClick={() => {
                                    setStatusFilter(kpi.filter);
                                    applyFilters({ status: kpi.filter });
                                }}
                                className={`rounded-2xl bg-gradient-to-br ${kpi.gradient} p-4 text-left text-white shadow-md transition hover:brightness-110`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-white/80">{kpi.label}</span>
                                    <Icon className="h-4 w-4 text-white/80" />
                                </div>
                                <div className="mt-2 text-3xl font-bold">{kpi.value}</div>
                            </motion.button>
                        );
                    })}
                </div>

                {/* Analytics */}
                {packages.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="rounded-2xl border bg-card p-5 lg:col-span-8">
                            <h2 className="text-base font-semibold">Configured Package Pricing Comparison</h2>
                            <p className="text-xs text-muted-foreground mb-3">
                                Configured monthly & annual pricing (not actual subscriber revenue)
                            </p>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.price_comparison}>
                                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                        <YAxis tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="monthly" name="Monthly" fill="#6366F1" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="yearly" name="Annual" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="rounded-2xl border bg-card p-5 lg:col-span-4">
                            <h2 className="text-base font-semibold">Package Lifecycle Distribution</h2>
                            <div className="h-[200px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.lifecycle_distribution.filter((d) => d.count > 0)}
                                            dataKey="count"
                                            nameKey="label"
                                            innerRadius={50}
                                            outerRadius={78}
                                            paddingAngle={3}
                                        >
                                            {analytics.lifecycle_distribution
                                                .filter((d) => d.count > 0)
                                                .map((entry, idx) => (
                                                    <Cell key={idx} fill={entry.color} />
                                                ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* Filter Toolbar & View Toggle */}
                <div className="rounded-2xl border bg-card p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search package name or code..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    className="h-9 w-56 pl-9 text-xs"
                                />
                            </div>
                            <select
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    applyFilters({ status: e.target.value });
                                }}
                                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                            >
                                <option value="">All Statuses</option>
                                <option value="published">Published</option>
                                <option value="draft">Draft</option>
                                <option value="archived">Archived</option>
                            </select>
                            <div className="inline-flex rounded-lg border p-0.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setBillingInterval('monthly')}
                                    className={`rounded-md px-2.5 py-1 ${billingInterval === 'monthly' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                                >
                                    Monthly
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setBillingInterval('yearly')}
                                    className={`rounded-md px-2.5 py-1 ${billingInterval === 'yearly' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                                >
                                    Annual
                                </button>
                            </div>
                        </div>

                        <div className="inline-flex rounded-lg border p-0.5">
                            <button
                                type="button"
                                onClick={() => setViewMode('cards')}
                                className={`rounded-md px-2.5 py-1 text-xs ${viewMode === 'cards' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                            >
                                <LayoutGrid className="h-3.5 w-3.5 inline mr-1" /> Cards
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                className={`rounded-md px-2.5 py-1 text-xs ${viewMode === 'table' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                            >
                                <List className="h-3.5 w-3.5 inline mr-1" /> Table
                            </button>
                        </div>
                    </div>

                    {packages.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-12 text-center space-y-3">
                            <Package className="mx-auto h-10 w-10 text-muted-foreground" />
                            <div className="text-base font-semibold">No subscription packages configured</div>
                            <p className="text-xs text-muted-foreground">
                                Create your first subscription package to define pricing, modules, features, and resource limits.
                            </p>
                            <Button size="sm" asChild>
                                <Link href="/admin/packages/create">
                                    <Plus className="mr-1.5 h-4 w-4" /> Create Your First Package
                                </Link>
                            </Button>
                        </div>
                    ) : viewMode === 'cards' ? (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {packages.map((p) => {
                                const price = billingInterval === 'monthly' ? p.monthly_price : p.yearly_price;
                                return (
                                    <div key={p.id} className="flex flex-col justify-between rounded-2xl border bg-background p-5 shadow-sm">
                                        <div className="space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="text-lg font-bold">{p.name}</h3>
                                                        {p.badge_text && <Badge variant="secondary">{p.badge_text}</Badge>}
                                                    </div>
                                                    <div className="text-xs font-mono text-muted-foreground">
                                                        {p.code} · v{p.version_number}
                                                    </div>
                                                </div>
                                                <Badge
                                                    variant={p.status === 'published' ? 'default' : p.status === 'archived' ? 'destructive' : 'secondary'}
                                                    className="capitalize"
                                                >
                                                    {p.status}
                                                </Badge>
                                            </div>

                                            <p className="text-xs text-muted-foreground">{p.short_description || 'No description provided.'}</p>

                                            <div className="pt-1">
                                                <div className="text-3xl font-bold">
                                                    {p.is_free ? 'Free' : `${p.currency} ${price.toLocaleString()}`}
                                                    {!p.is_free && (
                                                        <span className="text-xs font-normal text-muted-foreground">
                                                            /{billingInterval === 'monthly' ? 'mo' : 'yr'}
                                                        </span>
                                                    )}
                                                </div>
                                                {billingInterval === 'yearly' && p.annual_savings.savings_amount > 0 && (
                                                    <div className="text-xs text-emerald-400 mt-0.5">
                                                        Save {p.currency} {p.annual_savings.savings_amount.toLocaleString()} ({p.annual_savings.savings_percent}%)
                                                    </div>
                                                )}
                                            </div>

                                            <div className="space-y-1.5 border-t pt-3 text-xs">
                                                <div className="flex justify-between">
                                                    <span className="text-muted-foreground">Modules</span>
                                                    <span className="font-medium">{p.modules.join(', ') || 'None'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-muted-foreground">Enabled Features</span>
                                                    <span className="font-medium">{p.feature_count}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-muted-foreground">Trial</span>
                                                    <span className="font-medium">{p.trial_enabled ? `${p.trial_days} days` : 'None'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-5 flex items-center gap-2 border-t pt-4">
                                            <Button type="button" size="sm" variant="outline" className="flex-1" onClick={() => setDetailsPkg(p)}>
                                                View Details
                                            </Button>
                                            <Button type="button" size="sm" className="flex-1" asChild>
                                                <Link href={`/admin/packages/${p.id}/edit`}>Edit Package</Link>
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                                    {table.getHeaderGroups().map((hg) => (
                                        <tr key={hg.id}>
                                            {hg.headers.map((header) => (
                                                <th key={header.id} className="px-4 py-3 font-medium">
                                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                                </th>
                                            ))}
                                        </tr>
                                    ))}
                                </thead>
                                <tbody className="divide-y">
                                    {table.getRowModel().rows.map((row) => (
                                        <tr key={row.id} className="hover:bg-muted/30">
                                            {row.getVisibleCells().map((cell) => (
                                                <td key={cell.id} className="px-4 py-3">
                                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </motion.div>

            {/* Package Details Modal */}
            <Dialog open={!!detailsPkg} onOpenChange={(o) => !o && setDetailsPkg(null)}>
                <DialogContent className="flex max-h-[92dvh] w-[min(94vw,1100px)] max-w-none flex-col overflow-hidden p-0">
                    <DialogHeader className="shrink-0 bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] px-6 py-5 text-white">
                        <DialogTitle className="text-xl font-semibold text-white">
                            {detailsPkg?.name} ({detailsPkg?.code})
                        </DialogTitle>
                        <p className="text-xs text-indigo-100">
                            Version v{detailsPkg?.version_number} · Status: {detailsPkg?.status}
                        </p>
                    </DialogHeader>
                    <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-4 text-xs">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="rounded-xl border p-4 space-y-2">
                                <div className="font-semibold text-sm">Pricing Summary</div>
                                <div>Monthly: {detailsPkg?.is_free ? 'Free' : `${detailsPkg?.currency} ${detailsPkg?.monthly_price}`}</div>
                                <div>Annual: {detailsPkg?.is_free ? 'Free' : `${detailsPkg?.currency} ${detailsPkg?.yearly_price}`}</div>
                            </div>
                            <div className="rounded-xl border p-4 space-y-2">
                                <div className="font-semibold text-sm">Resource Limits</div>
                                {Object.entries(detailsPkg?.resource_limits ?? {}).map(([k, v]) => (
                                    <div key={k} className="flex justify-between capitalize">
                                        <span className="text-muted-foreground">{k.replace('_', ' ')}</span>
                                        <span className="font-medium">{v.mode === 'unlimited' ? 'Unlimited' : v.value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </PlatformLayout>
    );
}
