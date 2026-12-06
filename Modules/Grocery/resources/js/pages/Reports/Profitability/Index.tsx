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
    TrendingUp,
    DollarSign,
    Package,
    Layers,
    Store,
    Users,
    Percent,
    AlertTriangle,
    Scale,
    Download,
    Eye,
    RefreshCw,
    Search,
    ShoppingBag,
    Tag,
} from 'lucide-react';

interface FilterState {
    tab: string;
    period: string;
    from_date: string;
    to_date: string;
    shop_id: number | null;
    product_id: number | null;
    category_id: number | null;
    brand_id: number | null;
    group_by: string;
    search: string;
    page: number;
    per_page: number;
}

interface FilterOptions {
    shops: { id: number; name: string }[];
    categories: { id: number; name: string }[];
    brands: { id: number; name: string }[];
    products: { id: number; name: string; sku: string }[];
}

interface Props {
    filters: FilterState;
    filterOptions: FilterOptions;
    reportData: Record<string, any>;
}

const TABS = [
    { id: 'overview', label: 'Overview', icon: TrendingUp },
    { id: 'products', label: 'Product Profitability', icon: Package },
    { id: 'categories-brands', label: 'Categories & Brands', icon: Layers },
    { id: 'shops', label: 'Shop Profitability', icon: Store },
    { id: 'sales-channels', label: 'Retail & Wholesale', icon: ShoppingBag },
    { id: 'customers', label: 'Customer Profitability', icon: Users },
    { id: 'cost-prices', label: 'Cost & Price Analysis', icon: Tag },
    { id: 'discounts-returns', label: 'Discounts & Returns', icon: Percent },
    { id: 'margin-alerts', label: 'Margin Alerts', icon: AlertTriangle },
    { id: 'reconciliation', label: 'Reconciliation', icon: Scale },
];

function fmtBdt(val: number | string | null | undefined): string {
    const num = Number(val ?? 0);
    return '৳' + num.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ProfitabilityReportsIndex({ filters, filterOptions, reportData }: Props) {
    const { formatDate } = useDateTime();
    const [search, setSearch] = useState(filters.search ?? '');
    const [simCost, setSimCost] = useState('72');
    const [simMargin, setSimMargin] = useState('25');

    const navigateWith = (patch: Partial<FilterState>) => {
        const next: Record<string, any> = { ...filters, ...patch };
        if (patch.tab && patch.tab !== filters.tab) {
            next.page = 1;
        }
        router.get('/grocery/reports/profitability', next, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleReset = () => {
        setSearch('');
        router.get('/grocery/reports/profitability', { tab: filters.tab, period: 'this_month' });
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

    const costNum = Number(simCost) || 0;
    const marginNum = Math.min(99, Math.max(0, Number(simMargin) || 0));
    const suggestedPrice = marginNum < 100 ? costNum / (1 - marginNum / 100) : 0;

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Reports', href: '/grocery/reports/profitability' },
                { title: 'Profitability Reports', href: '/grocery/reports/profitability' },
            ]}
        >
            <Head title="Profitability Reports & Analytics" />

            <div className="space-y-5 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <TrendingUp className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                                Profitability Reports & Analytics
                            </h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Analyze historical product margins, acquisition costs and business profitability.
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
                            onClick={() => window.open(`/grocery/reports/profitability/preview?${buildQueryString()}`, '_blank')}
                        >
                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                            Report Preview
                        </Button>
                        <Button
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={() => {
                                window.location.href = `/grocery/reports/profitability/export?${buildQueryString()}`;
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
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Shop</label>
                        <select
                            className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.shop_id ?? ''}
                            onChange={(e) => navigateWith({ shop_id: e.target.value ? Number(e.target.value) : null, page: 1 })}
                        >
                            <option value="">All Shops</option>
                            {filterOptions.shops.map((s) => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Category</label>
                        <select
                            className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.category_id ?? ''}
                            onChange={(e) => navigateWith({ category_id: e.target.value ? Number(e.target.value) : null, page: 1 })}
                        >
                            <option value="">All Categories</option>
                            {filterOptions.categories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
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

                {/* Overview Tab */}
                {filters.tab === 'overview' && (
                    <div className="space-y-5">
                        <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            <MetricCard title="Net Sales Revenue" value={fmtBdt(kpis.net_revenue)} subtitle={`${kpis.line_count ?? 0} sales lines`} icon={DollarSign} variant="blue" />
                            <MetricCard title="Historical Net COGS" value={fmtBdt(kpis.historical_cogs)} subtitle="Authoritative cost basis" icon={Package} variant="amber" />
                            <MetricCard title="Gross Profit" value={fmtBdt(kpis.gross_profit)} subtitle="Revenue minus COGS" icon={TrendingUp} variant="emerald" />
                            <MetricCard title="Gross Margin" value={`${kpis.gross_margin ?? 0}%`} subtitle="Weighted gross margin" icon={Percent} variant="indigo" />
                            <MetricCard title="Operating Expenses" value={fmtBdt(kpis.operating_expenses)} subtitle="Recognized expenses" icon={Layers} variant="rose" />
                            <MetricCard title="Operating Profit" value={fmtBdt(kpis.operating_profit)} subtitle="Gross profit less expenses" icon={Scale} variant="violet" />
                        </MetricCardGrid>

                        <div className="rounded-xl border bg-card p-4">
                            <h2 className="mb-3 text-base font-semibold">Top Products by Gross Profit</h2>
                            {(reportData.top_products ?? []).length === 0 ? (
                                <p className="py-8 text-center text-xs text-muted-foreground">No posted sales lines found for this period.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-[13px]">
                                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2.5">Product</th>
                                                <th className="px-3 py-2.5">SKU</th>
                                                <th className="px-3 py-2.5 text-right">Net Revenue</th>
                                                <th className="px-3 py-2.5 text-right">Historical COGS</th>
                                                <th className="px-3 py-2.5 text-right">Gross Profit</th>
                                                <th className="px-3 py-2.5 text-right">Margin %</th>
                                                <th className="px-3 py-2.5">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {(reportData.top_products ?? []).map((p: any) => (
                                                <tr key={p.product_id} className="hover:bg-muted/30">
                                                    <td className="px-3 py-2 font-medium">{p.product_name}</td>
                                                    <td className="px-3 py-2 font-mono text-xs">{p.sku}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.net_revenue)}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.historical_cogs)}</td>
                                                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{fmtBdt(p.gross_profit)}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{p.gross_margin}%</td>
                                                    <td className="px-3 py-2">
                                                        <Badge variant={p.gross_profit < 0 ? 'destructive' : 'outline'}>{p.status}</Badge>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Product Profitability Tab */}
                {filters.tab === 'products' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Product</th>
                                        <th className="px-4 py-3">SKU</th>
                                        <th className="px-4 py-3">Category</th>
                                        <th className="px-4 py-3 text-right">Sold Qty</th>
                                        <th className="px-4 py-3 text-right">Net Revenue</th>
                                        <th className="px-4 py-3 text-right">Historical COGS</th>
                                        <th className="px-4 py-3 text-right">Gross Profit</th>
                                        <th className="px-4 py-3 text-right">Margin %</th>
                                        <th className="px-4 py-3 text-right">Markup %</th>
                                        <th className="px-4 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr><td colSpan={10} className="px-4 py-10 text-center text-xs text-muted-foreground">No product profitability data found.</td></tr>
                                    ) : (
                                        rows.map((r) => (
                                            <tr key={r.product_id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                                <td className="px-4 py-2.5 font-mono text-xs">{r.sku}</td>
                                                <td className="px-4 py-2.5">{r.category_name}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{r.sold_qty} {r.unit_name}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.historical_cogs)}</td>
                                                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{r.gross_margin}%</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{r.markup}%</td>
                                                <td className="px-4 py-2.5"><Badge variant={r.gross_profit < 0 ? 'destructive' : 'outline'}>{r.status}</Badge></td>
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

                {/* Categories & Brands */}
                {filters.tab === 'categories-brands' && (
                    <div className="space-y-4">
                        <div className="flex gap-2">
                            <Button size="sm" variant={filters.group_by === 'categories' ? 'default' : 'outline'} onClick={() => navigateWith({ group_by: 'categories' })}>Categories</Button>
                            <Button size="sm" variant={filters.group_by === 'brands' ? 'default' : 'outline'} onClick={() => navigateWith({ group_by: 'brands' })}>Brands</Button>
                        </div>
                        <div className="rounded-xl border bg-card overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Group</th>
                                        <th className="px-4 py-3 text-right">Sold Variants</th>
                                        <th className="px-4 py-3 text-right">Net Revenue</th>
                                        <th className="px-4 py-3 text-right">Historical COGS</th>
                                        <th className="px-4 py-3 text-right">Gross Profit</th>
                                        <th className="px-4 py-3 text-right">Margin %</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No category or brand profitability data found.</td></tr>
                                    ) : (
                                        rows.map((r, i) => (
                                            <tr key={i} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{r.group_name}</td>
                                                <td className="px-4 py-2.5 text-right">{r.sold_variants}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.historical_cogs)}</td>
                                                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{r.gross_margin}%</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Shops */}
                {filters.tab === 'shops' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Shop</th>
                                    <th className="px-4 py-3 text-right">Net Revenue</th>
                                    <th className="px-4 py-3 text-right">Historical COGS</th>
                                    <th className="px-4 py-3 text-right">Gross Profit</th>
                                    <th className="px-4 py-3 text-right">Direct Expenses</th>
                                    <th className="px-4 py-3 text-right">Operating Profit</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No shop profitability data found.</td></tr>
                                ) : (
                                    rows.map((r, i) => (
                                        <tr key={i} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.shop_name}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.historical_cogs)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.direct_expenses)}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.operating_profit)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Sales Channels */}
                {filters.tab === 'sales-channels' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Channel</th>
                                    <th className="px-4 py-3 text-right">Invoices</th>
                                    <th className="px-4 py-3 text-right">Net Revenue</th>
                                    <th className="px-4 py-3 text-right">Historical COGS</th>
                                    <th className="px-4 py-3 text-right">Gross Profit</th>
                                    <th className="px-4 py-3 text-right">Margin %</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No channel profitability data found.</td></tr>
                                ) : (
                                    rows.map((r, i) => (
                                        <tr key={i} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.channel}</td>
                                            <td className="px-4 py-2.5 text-right">{r.invoice_count}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.historical_cogs)}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.gross_margin}%</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Customers */}
                {filters.tab === 'customers' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Customer</th>
                                    <th className="px-4 py-3 text-right">Invoices</th>
                                    <th className="px-4 py-3 text-right">Net Revenue</th>
                                    <th className="px-4 py-3 text-right">Historical COGS</th>
                                    <th className="px-4 py-3 text-right">Gross Profit</th>
                                    <th className="px-4 py-3 text-right">Margin %</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No customer profitability data found.</td></tr>
                                ) : (
                                    rows.map((r, i) => (
                                        <tr key={i} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.customer_name}</td>
                                            <td className="px-4 py-2.5 text-right">{r.invoice_count}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.historical_cogs)}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.gross_margin}%</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Cost & Price Analysis + Simulator */}
                {filters.tab === 'cost-prices' && (
                    <div className="space-y-4">
                        <div className="rounded-xl border bg-card p-4">
                            <h2 className="mb-3 text-sm font-semibold">What-If Pricing Strategy Simulator (Read-Only)</h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div>
                                    <label className="mb-1 block text-xs text-muted-foreground">Unit Cost (৳)</label>
                                    <Input type="number" value={simCost} onChange={(e) => setSimCost(e.target.value)} />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs text-muted-foreground">Target Gross Margin (%)</label>
                                    <Input type="number" value={simMargin} onChange={(e) => setSimMargin(e.target.value)} />
                                </div>
                                <div className="flex flex-col justify-center rounded-lg border bg-muted/40 px-3 py-2">
                                    <span className="text-xs text-muted-foreground">Suggested Selling Price</span>
                                    <span className="text-lg font-bold text-emerald-600">{fmtBdt(suggestedPrice)}</span>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl border bg-card overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Product</th>
                                        <th className="px-4 py-3">SKU</th>
                                        <th className="px-4 py-3 text-right">Current Cost</th>
                                        <th className="px-4 py-3 text-right">Selling Price</th>
                                        <th className="px-4 py-3 text-right">Est. Margin %</th>
                                        <th className="px-4 py-3 text-right">Est. Markup %</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No products found.</td></tr>
                                    ) : (
                                        rows.map((r) => (
                                            <tr key={r.product_id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                                <td className="px-4 py-2.5 font-mono text-xs">{r.sku}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.cost_price)}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.selling_price)}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{r.est_margin}%</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{r.est_markup}%</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Discounts & Returns */}
                {filters.tab === 'discounts-returns' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Product</th>
                                    <th className="px-4 py-3 text-right">Gross Sales</th>
                                    <th className="px-4 py-3 text-right">Line Discounts</th>
                                    <th className="px-4 py-3 text-right">Net Revenue</th>
                                    <th className="px-4 py-3 text-right">Historical COGS</th>
                                    <th className="px-4 py-3 text-right">Gross Profit</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No discount or return impact data found.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.product_id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.gross_sales)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.line_discounts)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.historical_cogs)}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Margin Alerts */}
                {filters.tab === 'margin-alerts' && (
                    <div className="rounded-xl border bg-card overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3">Product</th>
                                    <th className="px-4 py-3">SKU</th>
                                    <th className="px-4 py-3 text-right">Net Revenue</th>
                                    <th className="px-4 py-3 text-right">Gross Profit</th>
                                    <th className="px-4 py-3 text-right">Margin %</th>
                                    <th className="px-4 py-3">Alert</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">No margin alerts detected in this period.</td></tr>
                                ) : (
                                    rows.map((r) => (
                                        <tr key={r.product_id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.product_name}</td>
                                            <td className="px-4 py-2.5 font-mono text-xs">{r.sku}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{r.gross_margin}%</td>
                                            <td className="px-4 py-2.5"><Badge variant="destructive">{r.status}</Badge></td>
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
                                    <th className="px-4 py-3">Invoice</th>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Product</th>
                                    <th className="px-4 py-3 text-right">Revenue</th>
                                    <th className="px-4 py-3 text-right">Recorded COGS</th>
                                    <th className="px-4 py-3 text-right">Gross Profit</th>
                                    <th className="px-4 py-3">Cost Completeness</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rows.length === 0 ? (
                                    <tr><td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">No sales lines to reconcile.</td></tr>
                                ) : (
                                    rows.map((r, i) => (
                                        <tr key={i} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5 font-medium">{r.invoice_number}</td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(r.invoice_date)}</td>
                                            <td className="px-4 py-2.5">{r.product_name}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.recorded_revenue)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(r.recorded_cogs)}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{fmtBdt(r.gross_profit)}</td>
                                            <td className="px-4 py-2.5">
                                                <Badge variant={r.cost_completeness === 'Complete' ? 'default' : 'destructive'}>
                                                    {r.cost_completeness}
                                                </Badge>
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
