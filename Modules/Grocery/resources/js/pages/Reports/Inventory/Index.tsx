import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { ServerPagination } from '@/components/ServerPagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDateTime } from '@/hooks/use-date-time';
import { Head, router } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowLeftRight,
    Boxes,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    FileSpreadsheet,
    FileText,
    Filter,
    Layers,
    PackageCheck,
    PackageX,
    Printer,
    RefreshCw,
    RotateCcw,
    Scale,
    Search,
    ShieldAlert,
    Warehouse,
} from 'lucide-react';
import { useState } from 'react';

type InventoryTab =
    | 'overview'
    | 'stock-position'
    | 'movements'
    | 'valuation'
    | 'aging'
    | 'turnover'
    | 'warehouses'
    | 'risks'
    | 'losses'
    | 'reconciliation';

interface SelectOption {
    value: string;
    label: string;
}

interface Props {
    activeTab: InventoryTab;
    filters: {
        basis: string;
        preset: string;
        from_date: string;
        to_date: string;
        warehouse_id: number | null;
        category_id: number | null;
        product_id: number | null;
        search: string;
    };
    filterOptions: {
        warehouses: SelectOption[];
        categories: SelectOption[];
        products: SelectOption[];
    };
    canViewCost: boolean;
    lastRefreshedAt: string;
    overview?: any;
    stockPosition?: any;
    movements?: any;
    valuation?: any;
    aging?: any;
    turnover?: any;
    warehouses?: any[];
    risks?: any;
    losses?: any;
    reconciliation?: any;
}

const TABS: Array<{ key: InventoryTab; label: string; href: string; icon: any }> = [
    { key: 'overview', label: 'Overview', href: '/grocery/reports/inventory', icon: Warehouse },
    { key: 'stock-position', label: 'Stock Position', href: '/grocery/reports/inventory/stock-position', icon: Boxes },
    { key: 'movements', label: 'Stock Movements', href: '/grocery/reports/inventory/movements', icon: ArrowLeftRight },
    { key: 'valuation', label: 'Valuation', href: '/grocery/reports/inventory/valuation', icon: Layers },
    { key: 'aging', label: 'Stock Aging', href: '/grocery/reports/inventory/aging', icon: Clock },
    { key: 'turnover', label: 'Turnover & Movement', href: '/grocery/reports/inventory/turnover', icon: Activity },
    { key: 'warehouses', label: 'Warehouse Analysis', href: '/grocery/reports/inventory/warehouses', icon: PackageCheck },
    { key: 'risks', label: 'Stock Risk', href: '/grocery/reports/inventory/risks', icon: AlertTriangle },
    { key: 'losses', label: 'Adjustments & Losses', href: '/grocery/reports/inventory/losses', icon: RotateCcw },
    { key: 'reconciliation', label: 'Reconciliation', href: '/grocery/reports/inventory/reconciliation', icon: Scale },
];

const fmtBdt = (n: number | null | undefined) =>
    n === null || n === undefined
        ? 'Restricted'
        : `৳${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InventoryReportsIndex({
    activeTab,
    filters,
    filterOptions,
    canViewCost,
    lastRefreshedAt,
    overview,
    stockPosition,
    movements,
    valuation,
    aging,
    turnover,
    warehouses,
    risks,
    losses,
    reconciliation,
}: Props) {
    const { formatDateTime } = useDateTime();
    const [localFilters, setLocalFilters] = useState(filters);
    const currentTabObj = TABS.find((t) => t.key === activeTab) ?? TABS[0];

    const applyFilters = (override?: Partial<typeof filters>, targetHref?: string) => {
        const merged = { ...localFilters, ...override };
        setLocalFilters(merged);
        const params: Record<string, string | number> = {
            basis: merged.basis,
            preset: merged.preset,
            from_date: merged.from_date,
            to_date: merged.to_date,
        };
        if (merged.warehouse_id) params.warehouse_id = merged.warehouse_id;
        if (merged.category_id) params.category_id = merged.category_id;
        if (merged.search) params.search = merged.search;
        router.get(targetHref ?? currentTabObj.href, params, { preserveState: true, preserveScroll: true });
    };

    const resetFilters = () => {
        applyFilters({ basis: 'as_of', preset: 'this_month', warehouse_id: null, category_id: null, search: '' });
    };

    const buildQueryString = () => {
        const q = new URLSearchParams({
            basis: localFilters.basis,
            preset: localFilters.preset,
            from_date: localFilters.from_date,
            to_date: localFilters.to_date,
        });
        if (localFilters.warehouse_id) q.set('warehouse_id', String(localFilters.warehouse_id));
        if (localFilters.category_id) q.set('category_id', String(localFilters.category_id));
        if (localFilters.search) q.set('search', localFilters.search);
        return q.toString();
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery/dashboard' }, { title: 'Inventory Reports', href: '/grocery/reports/inventory' }]}>
            <Head title="Inventory Reports & Analytics" />

            <div className="space-y-5 p-3 sm:p-4 lg:p-6">
                {/* Page Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                            <Warehouse className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Inventory Reports & Analytics</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Monitor stock availability, inventory valuation, movement and inventory health.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => applyFilters()} title="Refresh">
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" onClick={() => window.open(`/grocery/reports/inventory/preview?${buildQueryString()}`, '_blank')}>
                            <Eye className="mr-1.5 h-4 w-4" />
                            Report Preview
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button>
                                    <Download className="mr-1.5 h-4 w-4" />
                                    Export
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/inventory/export?format=pdf&${buildQueryString()}`, '_blank')}>
                                    <FileText className="mr-2 h-4 w-4" />
                                    Download PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/inventory/export?format=csv&${buildQueryString()}`, '_blank')}>
                                    <FileSpreadsheet className="mr-2 h-4 w-4" />
                                    Export CSV
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => window.print()}>
                                    <Printer className="mr-2 h-4 w-4" />
                                    Print Report
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>

                {/* Horizontal Report Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {TABS.map((t) => {
                        const Icon = t.icon;
                        const active = t.key === activeTab;
                        return (
                            <Button
                                key={t.key}
                                variant={active ? 'default' : 'outline'}
                                size="sm"
                                className="h-9 shrink-0 gap-1.5"
                                onClick={() => applyFilters(undefined, t.href)}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {t.label}
                            </Button>
                        );
                    })}
                </div>

                {/* Global Filter Toolbar */}
                <Card className="rounded-[14px]">
                    <CardContent className="p-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Reporting Basis</label>
                                <Select value={localFilters.basis} onValueChange={(val) => applyFilters({ basis: val })}>
                                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="as_of">Stock As-of Date</SelectItem>
                                        <SelectItem value="period">Movement Period</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">As-of / To Date</label>
                                <Input
                                    type="date"
                                    className="h-9"
                                    value={localFilters.to_date}
                                    onChange={(e) => setLocalFilters({ ...localFilters, to_date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Warehouse</label>
                                <Select
                                    value={localFilters.warehouse_id ? String(localFilters.warehouse_id) : 'all'}
                                    onValueChange={(val) => setLocalFilters({ ...localFilters, warehouse_id: val === 'all' ? null : Number(val) })}
                                >
                                    <SelectTrigger className="h-9"><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Warehouses</SelectItem>
                                        {filterOptions.warehouses.map((w) => (
                                            <SelectItem key={w.value} value={w.value}>{w.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Category</label>
                                <Select
                                    value={localFilters.category_id ? String(localFilters.category_id) : 'all'}
                                    onValueChange={(val) => setLocalFilters({ ...localFilters, category_id: val === 'all' ? null : Number(val) })}
                                >
                                    <SelectTrigger className="h-9"><SelectValue placeholder="All Categories" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Categories</SelectItem>
                                        {filterOptions.categories.map((c) => (
                                            <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Search</label>
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Product or SKU..."
                                        className="h-9 pl-8"
                                        value={localFilters.search}
                                        onChange={(e) => setLocalFilters({ ...localFilters, search: e.target.value })}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    />
                                </div>
                            </div>
                            <div className="flex items-end gap-2">
                                <Button className="h-9 flex-1" onClick={() => applyFilters()}>
                                    <Filter className="mr-1.5 h-3.5 w-3.5" />
                                    Apply
                                </Button>
                                <Button variant="outline" className="h-9" onClick={resetFilters}>Reset</Button>
                            </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>Scope: As of {filters.to_date}</span>
                            <span>Last refreshed: {lastRefreshedAt}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* TAB 1: OVERVIEW */}
                {activeTab === 'overview' && overview && (
                    <div className="space-y-5">
                        <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            <MetricCard title="Inventory Carrying Value" value={fmtBdt(overview.kpis.carrying_value)} description="Known carrying value" icon={Layers} variant="indigo" />
                            <MetricCard title="Saleable Inventory Value" value={fmtBdt(overview.kpis.saleable_value)} description="Available saleable stock" icon={CheckCircle2} variant="emerald" />
                            <MetricCard title="Initialized Variants" value={String(overview.kpis.initialized_variants)} description="With stock balances" icon={Boxes} variant="blue" />
                            <MetricCard title="Low-Stock Variants" value={String(overview.kpis.low_stock_variants)} description="Below reorder threshold" icon={AlertTriangle} variant="amber" />
                            <MetricCard title="Out-of-Stock Variants" value={String(overview.kpis.out_of_stock_variants)} description="Depleted availability" icon={PackageX} variant="rose" />
                            <MetricCard title="Restricted Inventory Value" value={fmtBdt(overview.kpis.restricted_value)} description="Damaged / quarantined" icon={ShieldAlert} variant="violet" />
                        </MetricCardGrid>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Active Catalog Variants</div><div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.active_catalog_variants}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Uninitialized Variants</div><div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.uninitialized_variants}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Expiring Batches (30d)</div><div className="mt-1 text-base font-bold tabular-nums text-amber-600">{overview.secondary.expiring_batches}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Valued Pools</div><div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.valued_pools}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Unknown-Cost Pools</div><div className="mt-1 text-base font-bold tabular-nums text-rose-600">{overview.secondary.unknown_cost_pools}</div></Card>
                        </div>

                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Recent Inventory Movements</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Posted At</th>
                                            <th className="px-3 py-2 text-left">Product</th>
                                            <th className="px-3 py-2 text-left">Warehouse</th>
                                            <th className="px-3 py-2 text-left">Type</th>
                                            <th className="px-3 py-2 text-right">Quantity</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {overview.recent_movements.length === 0 ? (
                                            <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No inventory movements found.</td></tr>
                                        ) : (
                                            overview.recent_movements.map((m: any) => (
                                                <tr key={m.id} className="border-t">
                                                    <td className="px-3 py-2 text-muted-foreground">{formatDateTime(m.posted_at)}</td>
                                                    <td className="px-3 py-2 font-medium">{m.product_name}</td>
                                                    <td className="px-3 py-2">{m.warehouse_name}</td>
                                                    <td className="px-3 py-2 capitalize">{m.movement_type}</td>
                                                    <td className={`px-3 py-2 text-right font-medium tabular-nums ${m.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        {m.direction === 'in' ? '+' : '-'}{m.base_quantity} {m.base_unit}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 2: STOCK POSITION */}
                {activeTab === 'stock-position' && stockPosition && (
                    <Card className="rounded-[14px]">
                        <CardHeader>
                            <CardTitle className="text-base">Stock Position</CardTitle>
                            <CardDescription>Showing {stockPosition.from ?? 0}–{stockPosition.to ?? 0} of {stockPosition.total} pools</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="overflow-x-auto rounded-xl border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Product</th>
                                            <th className="px-3 py-2 text-left">Category</th>
                                            <th className="px-3 py-2 text-left">Warehouse</th>
                                            <th className="px-3 py-2 text-right">On-Hand</th>
                                            {canViewCost && <th className="px-3 py-2 text-right">Unit Cost</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Carrying Value</th>}
                                            <th className="px-3 py-2 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {stockPosition.data.map((row: any) => (
                                            <tr key={row.id} className="border-t">
                                                <td className="px-3 py-2"><div className="font-medium">{row.product_name}</div><div className="text-xs text-muted-foreground">{row.sku}</div></td>
                                                <td className="px-3 py-2">{row.category_name}</td>
                                                <td className="px-3 py-2">{row.warehouse_name}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{row.quantity_on_hand} {row.base_unit}</td>
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(row.unit_cost)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(row.carrying_value)}</td>}
                                                <td className="px-3 py-2 text-center"><Badge variant={row.stock_status === 'Healthy' ? 'default' : 'secondary'}>{row.stock_status}</Badge></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ServerPagination
                                meta={{
                                    current_page: stockPosition.current_page,
                                    last_page: stockPosition.last_page,
                                    per_page: stockPosition.per_page,
                                    total: stockPosition.total,
                                    from: stockPosition.from,
                                    to: stockPosition.to,
                                }}
                                onPageChange={(page) => router.get(currentTabObj.href, { ...localFilters, page }, { preserveState: true })}
                                onPerPageChange={(perPage) => router.get(currentTabObj.href, { ...localFilters, per_page: perPage, page: 1 }, { preserveState: true })}
                            />
                        </CardContent>
                    </Card>
                )}

                {/* TAB 3: MOVEMENTS */}
                {activeTab === 'movements' && movements && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Stock Movements</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Posted At</th>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-left">Type</th>
                                        <th className="px-3 py-2 text-right">Quantity</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {movements.data.map((m: any) => (
                                        <tr key={m.id} className="border-t">
                                            <td className="px-3 py-2 text-muted-foreground">{m.posted_at}</td>
                                            <td className="px-3 py-2 font-medium">{m.product_name}</td>
                                            <td className="px-3 py-2">{m.warehouse_name}</td>
                                            <td className="px-3 py-2 capitalize">{m.movement_type}</td>
                                            <td className={`px-3 py-2 text-right font-medium tabular-nums ${m.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                {m.direction === 'in' ? '+' : '-'}{m.base_quantity} {m.base_unit}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 4: VALUATION */}
                {activeTab === 'valuation' && valuation && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Inventory Valuation</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            {!valuation.authorized ? (
                                <div className="py-10 text-center text-sm text-muted-foreground">Restricted: You do not have permission to view inventory valuation.</div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Product</th>
                                            <th className="px-3 py-2 text-left">Warehouse</th>
                                            <th className="px-3 py-2 text-left">Method</th>
                                            <th className="px-3 py-2 text-right">Valued Qty</th>
                                            <th className="px-3 py-2 text-right">Unit Cost</th>
                                            <th className="px-3 py-2 text-right">Known Value</th>
                                            <th className="px-3 py-2 text-center">Completeness</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {valuation.rows.data.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{r.product_name}</td>
                                                <td className="px-3 py-2">{r.warehouse_name}</td>
                                                <td className="px-3 py-2 uppercase">{r.costing_method}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{r.valued_quantity}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.unit_cost)}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.known_value)}</td>
                                                <td className="px-3 py-2 text-center"><Badge variant="secondary">{r.completeness}</Badge></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* TAB 5: AGING */}
                {activeTab === 'aging' && aging && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Stock Aging</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-left">Received At</th>
                                        <th className="px-3 py-2 text-right">Age (Days)</th>
                                        <th className="px-3 py-2 text-left">Band</th>
                                        <th className="px-3 py-2 text-right">Remaining Qty</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Remaining Value</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {aging.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.product_name}</td>
                                            <td className="px-3 py-2">{r.warehouse_name}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{r.received_at}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{r.age_days}</td>
                                            <td className="px-3 py-2"><Badge variant="outline">{r.age_band}</Badge></td>
                                            <td className="px-3 py-2 text-right tabular-nums">{r.remaining_quantity}</td>
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.remaining_value)}</td>}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 6: TURNOVER */}
                {activeTab === 'turnover' && turnover && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Turnover & Movement Classification</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-right">On-Hand</th>
                                        <th className="px-3 py-2 text-left">Last Movement</th>
                                        <th className="px-3 py-2 text-center">Classification</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {turnover.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.product_name}</td>
                                            <td className="px-3 py-2">{r.warehouse_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{r.quantity_on_hand}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{r.last_movement_at}</td>
                                            <td className="px-3 py-2 text-center"><Badge variant="secondary">{r.classification}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 7: WAREHOUSES */}
                {activeTab === 'warehouses' && warehouses && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Warehouse Inventory Analysis</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-right">Initialized</th>
                                        <th className="px-3 py-2 text-right">Saleable</th>
                                        <th className="px-3 py-2 text-right">Out of Stock</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Carrying Value</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {warehouses.map((w: any) => (
                                        <tr key={w.warehouse_id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{w.warehouse_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{w.initialized_variants}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{w.saleable_variants}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-rose-600">{w.out_of_stock_variants}</td>
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(w.carrying_value)}</td>}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 8: STOCK RISK */}
                {activeTab === 'risks' && risks && (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Low & Out-of-Stock Variants</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr><th className="px-3 py-2 text-left">Product</th><th className="px-3 py-2 text-left">Warehouse</th><th className="px-3 py-2 text-right">On-Hand</th></tr>
                                    </thead>
                                    <tbody>
                                        {risks.low_stock.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{r.product_name}</td>
                                                <td className="px-3 py-2">{r.warehouse_name}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums text-rose-600">{r.quantity_on_hand}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Batch Expiry Risk</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr><th className="px-3 py-2 text-left">Product</th><th className="px-3 py-2 text-left">Batch</th><th className="px-3 py-2 text-left">Expiry Date</th></tr>
                                    </thead>
                                    <tbody>
                                        {risks.expiring.map((b: any) => (
                                            <tr key={b.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{b.product_name}</td>
                                                <td className="px-3 py-2">{b.batch_number}</td>
                                                <td className="px-3 py-2 text-amber-600">{b.expiry_date}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 9: ADJUSTMENTS & LOSSES */}
                {activeTab === 'losses' && losses && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Posted Stock Adjustments</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Adjustment #</th>
                                        <th className="px-3 py-2 text-left">Date</th>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-left">Reason</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Net Value Change</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {losses.adjustments.map((a: any) => (
                                        <tr key={a.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{a.adjustment_number}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{a.adjustment_date}</td>
                                            <td className="px-3 py-2">{a.warehouse_name}</td>
                                            <td className="px-3 py-2">{a.reason}</td>
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(a.net_change)}</td>}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 10: RECONCILIATION */}
                {activeTab === 'reconciliation' && reconciliation && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Inventory Quantity & Valuation Reconciliation</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-right">On-Hand</th>
                                        <th className="px-3 py-2 text-right">Valued Qty</th>
                                        <th className="px-3 py-2 text-right">Diff</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Known Value</th>}
                                        <th className="px-3 py-2 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {reconciliation.pools.map((p: any) => (
                                        <tr key={p.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{p.product_name}</td>
                                            <td className="px-3 py-2">{p.warehouse_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{p.on_hand}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{p.valued_quantity}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{p.quantity_diff}</td>
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(p.known_value)}</td>}
                                            <td className="px-3 py-2 text-center"><Badge variant={p.status === 'Reconciled' ? 'default' : 'destructive'}>{p.status}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
