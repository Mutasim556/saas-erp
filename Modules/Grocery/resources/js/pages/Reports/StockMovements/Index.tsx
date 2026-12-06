import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { ServerPagination } from '@/components/ServerPagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useDateTime } from '@/hooks/use-date-time';
import {
    ArrowLeftRight,
    ArrowDownLeft,
    ArrowUpRight,
    Package,
    Warehouse,
    Layers,
    ClipboardCheck,
    AlertTriangle,
    Boxes,
    Scale,
    Download,
    Eye,
    RefreshCw,
    Search,
    Activity,
} from 'lucide-react';

interface FilterState {
    tab: string;
    period: string;
    from_date: string;
    to_date: string;
    warehouse_id: number | null;
    product_id: number | null;
    movement_type: string | null;
    direction: string | null;
    search: string;
    page: number;
    per_page: number;
}

interface FilterOptions {
    warehouses: { id: number; name: string }[];
    products: { id: number; name: string }[];
}

interface Props {
    filters: FilterState;
    filterOptions: FilterOptions;
    reportData: Record<string, any>;
}

const TABS = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'register', label: 'Movement Register', icon: ArrowLeftRight },
    { id: 'products', label: 'Product Movement', icon: Package },
    { id: 'warehouses', label: 'Warehouse Movement', icon: Warehouse },
    { id: 'in-out', label: 'Stock In & Out', icon: Layers },
    { id: 'transfers', label: 'Transfer Activity', icon: ArrowLeftRight },
    { id: 'adjustments', label: 'Adjustments & Counts', icon: ClipboardCheck },
    { id: 'losses', label: 'Damage, Expiry & Waste', icon: AlertTriangle },
    { id: 'batches-repacking', label: 'Batch & Repacking', icon: Boxes },
    { id: 'reconciliation', label: 'Reconciliation', icon: Scale },
];

export default function StockMovementReportsIndex({ filters, filterOptions, reportData }: Props) {
    const { formatDate, formatDateTime } = useDateTime();
    const [search, setSearch] = useState(filters.search ?? '');

    const navigateWith = (patch: Partial<FilterState>) => {
        const next: Record<string, any> = { ...filters, ...patch };
        if (patch.tab && patch.tab !== filters.tab) {
            next.page = 1;
        }
        router.get('/grocery/reports/stock-movements', next, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleReset = () => {
        setSearch('');
        router.get('/grocery/reports/stock-movements', { tab: filters.tab, period: 'this_month' });
    };

    const buildQueryString = () => {
        const params = new URLSearchParams();
        Object.entries(filters).forEach(([k, v]) => {
            if (v !== null && v !== undefined && v !== '') {
                params.set(k, String(v));
            }
        });
        return params.toString();
    };

    const kpis = reportData?.kpis ?? {};
    const rows: any[] = reportData?.rows ?? [];
    const pagination = reportData?.pagination;

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Reports', href: '/grocery/reports/stock-movements' },
                { title: 'Stock Movement Reports', href: '/grocery/reports/stock-movements' },
            ]}
        >
            <Head title="Stock Movement Reports & Inventory Activity" />

            <div className="space-y-5 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <ArrowLeftRight className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                                Stock Movement Reports
                            </h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Trace inventory receipts, deductions, transfers and historical stock activity.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => navigateWith({})}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(`/grocery/reports/stock-movements/preview?${buildQueryString()}`, '_blank')}
                        >
                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                            Report Preview
                        </Button>
                        <Button
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={() => {
                                window.location.href = `/grocery/reports/stock-movements/export?${buildQueryString()}`;
                            }}
                        >
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            Export CSV
                        </Button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = filters.tab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => navigateWith({ tab: tab.id })}
                                className={`inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                                    active
                                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                                        : 'border-border bg-card text-foreground hover:bg-muted'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Global Filters */}
                <div className="grid grid-cols-1 gap-3 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-6">
                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Reporting Period</label>
                        <select
                            className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.period}
                            onChange={(e) => navigateWith({ period: e.target.value, page: 1 })}
                        >
                            <option value="today">Today</option>
                            <option value="yesterday">Yesterday</option>
                            <option value="last_7_days">Last 7 Days</option>
                            <option value="last_30_days">Last 30 Days</option>
                            <option value="this_month">This Month</option>
                            <option value="last_month">Last Month</option>
                            <option value="this_quarter">This Quarter</option>
                            <option value="this_year">This Year</option>
                            <option value="custom">Custom Range</option>
                        </select>
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">From Date</label>
                        <Input
                            type="date"
                            value={filters.from_date}
                            onChange={(e) => navigateWith({ period: 'custom', from_date: e.target.value, page: 1 })}
                            className="h-10"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">To Date</label>
                        <Input
                            type="date"
                            value={filters.to_date}
                            onChange={(e) => navigateWith({ period: 'custom', to_date: e.target.value, page: 1 })}
                            className="h-10"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Warehouse</label>
                        <select
                            className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.warehouse_id ?? ''}
                            onChange={(e) => navigateWith({ warehouse_id: e.target.value ? Number(e.target.value) : null, page: 1 })}
                        >
                            <option value="">All Warehouses</option>
                            {filterOptions.warehouses.map((w) => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Product</label>
                        <select
                            className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.product_id ?? ''}
                            onChange={(e) => navigateWith({ product_id: e.target.value ? Number(e.target.value) : null, page: 1 })}
                        >
                            <option value="">All Products</option>
                            {filterOptions.products.map((p) => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-end gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute top-3 left-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search product, SKU..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') navigateWith({ search, page: 1 });
                                }}
                                className="h-10 pl-8"
                            />
                        </div>
                        <Button variant="outline" size="sm" className="h-10" onClick={handleReset}>
                            Reset
                        </Button>
                    </div>
                </div>

                {/* Overview */}
                {filters.tab === 'overview' && (
                    <div className="space-y-5">
                        <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            <MetricCard title="Posted Movements" value={String(kpis.movement_count ?? 0)} subtitle="Selected period" icon={Activity} variant="indigo" />
                            <MetricCard title="External Stock In" value={String(kpis.external_in_count ?? 0)} subtitle="Receipts & returns" icon={ArrowDownLeft} variant="emerald" />
                            <MetricCard title="External Stock Out" value={String(kpis.external_out_count ?? 0)} subtitle="Sales & issues" icon={ArrowUpRight} variant="rose" />
                            <MetricCard title="Internal Transfers" value={String(kpis.transfer_count ?? 0)} subtitle="Warehouse transfers" icon={ArrowLeftRight} variant="blue" />
                            <MetricCard title="Active Products" value={String(kpis.active_products ?? 0)} subtitle="With stock activity" icon={Package} variant="violet" />
                            <MetricCard title="Active Warehouses" value={String(kpis.active_warehouses ?? 0)} subtitle="With stock activity" icon={Warehouse} variant="teal" />
                        </MetricCardGrid>

                        <div className="rounded-xl border bg-card p-4">
                            <h2 className="mb-3 text-base font-semibold">Recent Stock Movements</h2>
                            {(reportData.recent_movements ?? []).length === 0 ? (
                                <p className="py-8 text-center text-xs text-muted-foreground">No stock movements recorded in this period.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-[13px]">
                                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2.5">Ref</th>
                                                <th className="px-3 py-2.5">Date & Time</th>
                                                <th className="px-3 py-2.5">Product</th>
                                                <th className="px-3 py-2.5">Type</th>
                                                <th className="px-3 py-2.5">Direction</th>
                                                <th className="px-3 py-2.5">Warehouse</th>
                                                <th className="px-3 py-2.5 text-right">Base Qty</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {(reportData.recent_movements ?? []).map((m: any) => (
                                                <tr key={m.id} className="hover:bg-muted/30">
                                                    <td className="px-3 py-2 font-mono text-xs">{m.movement_ref}</td>
                                                    <td className="px-3 py-2 whitespace-nowrap">{formatDateTime(m.created_at)}</td>
                                                    <td className="px-3 py-2 font-medium">{m.product_name}</td>
                                                    <td className="px-3 py-2 capitalize">{m.movement_type}</td>
                                                    <td className="px-3 py-2">
                                                        <Badge variant={m.direction === 'in' ? 'default' : 'destructive'}>
                                                            {m.direction?.toUpperCase()}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-3 py-2">{m.warehouse_name}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{m.base_quantity} {m.unit_name}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Movement Register */}
                {filters.tab === 'register' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Date & Time</th>
                                        <th className="px-4 py-3">Product</th>
                                        <th className="px-4 py-3">SKU</th>
                                        <th className="px-4 py-3">Type</th>
                                        <th className="px-4 py-3">Direction</th>
                                        <th className="px-4 py-3">Warehouse</th>
                                        <th className="px-4 py-3 text-right">Base Qty</th>
                                        <th className="px-4 py-3">Source</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr><td colSpan={9} className="px-4 py-10 text-center text-xs text-muted-foreground">No stock movements found.</td></tr>
                                    ) : (
                                        rows.map((r) => (
                                            <tr key={r.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-mono text-xs">{r.movement_ref}</td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                                                <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                                <td className="px-4 py-2.5 font-mono text-xs">{r.sku}</td>
                                                <td className="px-4 py-2.5 capitalize">{r.movement_type}</td>
                                                <td className="px-4 py-2.5">
                                                    <Badge variant={r.direction === 'in' ? 'default' : 'destructive'}>
                                                        {r.direction?.toUpperCase()}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-2.5">{r.warehouse_name}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{r.base_quantity} {r.unit_name}</td>
                                                <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.source_type || '-'}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {pagination && (
                            <div className="border-t p-3">
                                <ServerPagination
                                    meta={{
                                        current_page: pagination.current_page,
                                        last_page: pagination.last_page,
                                        per_page: pagination.per_page,
                                        total: pagination.total,
                                    }}
                                    onPageChange={(page: number) => navigateWith({ page })}
                                    onPerPageChange={(per_page: number) => navigateWith({ per_page, page: 1 })}
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* Product Movement */}
                {filters.tab === 'products' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Product</th>
                                    <th className="px-4 py-3">SKU</th>
                                    <th className="px-4 py-3 text-right">Movements</th>
                                    <th className="px-4 py-3 text-right">Qty In</th>
                                    <th className="px-4 py-3 text-right">Qty Out</th>
                                    <th className="px-4 py-3 text-right">Net Change</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No product movement data found.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.variant_id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                            <td className="px-4 py-2.5 font-mono text-xs">{r.sku}</td>
                                            <td className="px-4 py-2.5 text-right">{r.movement_count}</td>
                                            <td className="px-4 py-2.5 text-right text-emerald-600 tabular-nums">+{r.qty_in} {r.unit_name}</td>
                                            <td className="px-4 py-2.5 text-right text-rose-600 tabular-nums">-{r.qty_out} {r.unit_name}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{r.net_change} {r.unit_name}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Warehouse Movement */}
                {filters.tab === 'warehouses' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Warehouse</th>
                                    <th className="px-4 py-3 text-right">Total Movements</th>
                                    <th className="px-4 py-3 text-right">Inbound</th>
                                    <th className="px-4 py-3 text-right">Outbound</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={4} className="px-4 py-10 text-center text-xs text-muted-foreground">No warehouse movement data found.</td></tr>
                                ) : (
                                    rows.map((r, i) => (
                                        <tr key={i} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.warehouse_name}</td>
                                            <td className="px-4 py-2.5 text-right">{r.movement_count}</td>
                                            <td className="px-4 py-2.5 text-right text-emerald-600">{r.inbound_count}</td>
                                            <td className="px-4 py-2.5 text-right text-rose-600">{r.outbound_count}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Stock In & Out */}
                {filters.tab === 'in-out' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Movement Type</th>
                                    <th className="px-4 py-3">Direction</th>
                                    <th className="px-4 py-3 text-right">Count</th>
                                    <th className="px-4 py-3 text-right">Total Base Qty</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={4} className="px-4 py-10 text-center text-xs text-muted-foreground">No stock in/out activity found.</td></tr>
                                ) : (
                                    rows.map((r, i) => (
                                        <tr key={i} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium capitalize">{r.movement_type}</td>
                                            <td className="px-4 py-2.5"><Badge variant={r.direction === 'in' ? 'default' : 'destructive'}>{r.direction?.toUpperCase()}</Badge></td>
                                            <td className="px-4 py-2.5 text-right">{r.movement_count}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.total_qty}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Transfers */}
                {filters.tab === 'transfers' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Transfer #</th>
                                    <th className="px-4 py-3">Source Warehouse</th>
                                    <th className="px-4 py-3">Destination Warehouse</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Created</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={5} className="px-4 py-10 text-center text-xs text-muted-foreground">No warehouse transfers found.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.transfer_number}</td>
                                            <td className="px-4 py-2.5">{r.source_warehouse}</td>
                                            <td className="px-4 py-2.5">{r.destination_warehouse}</td>
                                            <td className="px-4 py-2.5"><Badge variant="outline">{r.status}</Badge></td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Adjustments & Counts */}
                {filters.tab === 'adjustments' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Adjustment #</th>
                                    <th className="px-4 py-3">Warehouse</th>
                                    <th className="px-4 py-3">Reason</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Created</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={5} className="px-4 py-10 text-center text-xs text-muted-foreground">No stock adjustments found.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.adjustment_number}</td>
                                            <td className="px-4 py-2.5">{r.warehouse_name}</td>
                                            <td className="px-4 py-2.5">{r.reason}</td>
                                            <td className="px-4 py-2.5"><Badge variant="outline">{r.status}</Badge></td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Losses */}
                {filters.tab === 'losses' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Date & Time</th>
                                    <th className="px-4 py-3">Product</th>
                                    <th className="px-4 py-3">Loss Type</th>
                                    <th className="px-4 py-3">Warehouse</th>
                                    <th className="px-4 py-3 text-right">Quantity</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={5} className="px-4 py-10 text-center text-xs text-muted-foreground">No damage, expiry, or wastage movements found.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                                            <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                            <td className="px-4 py-2.5 capitalize">{r.movement_type}</td>
                                            <td className="px-4 py-2.5">{r.warehouse_name}</td>
                                            <td className="px-4 py-2.5 text-right text-rose-600 tabular-nums">{r.base_quantity} {r.unit_name}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Batches & Repacking */}
                {filters.tab === 'batches-repacking' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Batch #</th>
                                    <th className="px-4 py-3">Product</th>
                                    <th className="px-4 py-3">Expiry Date</th>
                                    <th className="px-4 py-3 text-right">Remaining Qty</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={4} className="px-4 py-10 text-center text-xs text-muted-foreground">No batch records found.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-mono text-xs">{r.batch_number}</td>
                                            <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">{r.expiry_date ? formatDate(r.expiry_date) : '-'}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.remaining_quantity}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Reconciliation */}
                {filters.tab === 'reconciliation' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Product</th>
                                    <th className="px-4 py-3">SKU</th>
                                    <th className="px-4 py-3">Warehouse</th>
                                    <th className="px-4 py-3 text-right">Recorded Qty</th>
                                    <th className="px-4 py-3 text-right">Movement Net</th>
                                    <th className="px-4 py-3 text-right">Difference</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">No stock balances to reconcile.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                            <td className="px-4 py-2.5 font-mono text-xs">{r.sku}</td>
                                            <td className="px-4 py-2.5">{r.warehouse_name}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.recorded_qty}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.movement_qty}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.difference}</td>
                                            <td className="px-4 py-2.5">
                                                <Badge variant={r.status === 'Reconciled' ? 'default' : 'destructive'}>{r.status}</Badge>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
