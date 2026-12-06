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
    Clock,
    CreditCard,
    DollarSign,
    Download,
    Eye,
    FileSpreadsheet,
    FileText,
    Filter,
    FolderTree,
    History,
    Printer,
    Receipt,
    RefreshCw,
    Scale,
    Search,
    ShieldCheck,
    Users,
    UsersRound,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';

type CustomerTab =
    | 'overview'
    | 'performance'
    | 'purchase-history'
    | 'groups'
    | 'credit'
    | 'receivables-aging'
    | 'collections'
    | 'advances'
    | 'retention'
    | 'reconciliation';

interface SelectOption {
    value: string;
    label: string;
}

interface Props {
    activeTab: CustomerTab;
    filters: {
        preset: string;
        from_date: string;
        to_date: string;
        customer_group_id: number | null;
        customer_id: number | null;
        shop_id: number | null;
        search: string;
    };
    selectedCustomer?: any;
    filterOptions: {
        groups: SelectOption[];
        customers: SelectOption[];
        shops: SelectOption[];
    };
    canViewProfit: boolean;
    lastRefreshedAt: string;
    overview?: any;
    performance?: any;
    purchaseHistory?: any;
    groups?: any[];
    credit?: any;
    receivablesAging?: any;
    collections?: any;
    advances?: any;
    retention?: any;
    reconciliation?: any;
}

const TABS: Array<{ key: CustomerTab; label: string; href: string; icon: any }> = [
    { key: 'overview', label: 'Overview', href: '/grocery/reports/customers', icon: UsersRound },
    { key: 'performance', label: 'Customer Performance', href: '/grocery/reports/customers/performance', icon: Users },
    { key: 'purchase-history', label: 'Purchase History', href: '/grocery/reports/customers/purchase-history', icon: History },
    { key: 'groups', label: 'Customer Groups', href: '/grocery/reports/customers/groups', icon: FolderTree },
    { key: 'credit', label: 'Credit Analysis', href: '/grocery/reports/customers/credit', icon: ShieldCheck },
    { key: 'receivables-aging', label: 'Receivables Aging', href: '/grocery/reports/customers/receivables-aging', icon: Clock },
    { key: 'collections', label: 'Collection Reports', href: '/grocery/reports/customers/collections', icon: Receipt },
    { key: 'advances', label: 'Customer Advances', href: '/grocery/reports/customers/advances', icon: Wallet },
    { key: 'retention', label: 'Retention & Activity', href: '/grocery/reports/customers/retention', icon: Activity },
    { key: 'reconciliation', label: 'Account Reconciliation', href: '/grocery/reports/customers/reconciliation', icon: Scale },
];

const fmtBdt = (n: number | null | undefined) =>
    `৳${Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CustomerReportsIndex({
    activeTab,
    filters,
    filterOptions,
    selectedCustomer,
    lastRefreshedAt,
    overview,
    performance,
    purchaseHistory,
    groups,
    credit,
    receivablesAging,
    collections,
    advances,
    retention,
    reconciliation,
}: Props) {
    const { formatDateTime } = useDateTime();
    const [localFilters, setLocalFilters] = useState(filters);
    const currentTabObj = TABS.find((t) => t.key === activeTab) ?? TABS[0];

    const applyFilters = (override?: Partial<typeof filters>, targetHref?: string) => {
        const merged = { ...localFilters, ...override };
        setLocalFilters(merged);
        const params: Record<string, string | number> = {
            preset: merged.preset,
            from_date: merged.from_date,
            to_date: merged.to_date,
        };
        if (merged.customer_group_id) params.customer_group_id = merged.customer_group_id;
        if (merged.customer_id) params.customer_id = merged.customer_id;
        if (merged.shop_id) params.shop_id = merged.shop_id;
        if (merged.search) params.search = merged.search;
        router.get(targetHref ?? currentTabObj.href, params, { preserveState: true, preserveScroll: true });
    };

    const resetFilters = () => {
        applyFilters({ preset: 'this_month', customer_group_id: null, customer_id: null, shop_id: null, search: '' });
    };

    const buildQueryString = () => {
        const q = new URLSearchParams({
            preset: localFilters.preset,
            from_date: localFilters.from_date,
            to_date: localFilters.to_date,
        });
        if (localFilters.customer_group_id) q.set('customer_group_id', String(localFilters.customer_group_id));
        if (localFilters.customer_id) q.set('customer_id', String(localFilters.customer_id));
        if (localFilters.shop_id) q.set('shop_id', String(localFilters.shop_id));
        if (localFilters.search) q.set('search', localFilters.search);
        return q.toString();
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery/dashboard' }, { title: 'Customer Reports', href: '/grocery/reports/customers' }]}>
            <Head title="Customer Reports & Analytics" />

            <div className="space-y-5 p-3 sm:p-4 lg:p-6">
                {/* Page Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
                            <UsersRound className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Customer Reports & Analytics</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Analyze customer purchasing behavior, credit exposure, collections and outstanding receivables.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => applyFilters()} title="Refresh">
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" onClick={() => window.open(`/grocery/reports/customers/preview?${buildQueryString()}`, '_blank')}>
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
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/customers/export?format=pdf&${buildQueryString()}`, '_blank')}>
                                    <FileText className="mr-2 h-4 w-4" />
                                    Download PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/customers/export?format=csv&${buildQueryString()}`, '_blank')}>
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
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Reporting Period</label>
                                <Select value={localFilters.preset} onValueChange={(val) => applyFilters({ preset: val })}>
                                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="today">Today</SelectItem>
                                        <SelectItem value="yesterday">Yesterday</SelectItem>
                                        <SelectItem value="last_7_days">Last 7 Days</SelectItem>
                                        <SelectItem value="last_30_days">Last 30 Days</SelectItem>
                                        <SelectItem value="this_month">This Month</SelectItem>
                                        <SelectItem value="last_month">Last Month</SelectItem>
                                        <SelectItem value="this_quarter">This Quarter</SelectItem>
                                        <SelectItem value="this_year">This Year</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">From Date</label>
                                <Input type="date" className="h-9" value={localFilters.from_date} onChange={(e) => setLocalFilters({ ...localFilters, preset: 'custom', from_date: e.target.value })} />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">To Date</label>
                                <Input type="date" className="h-9" value={localFilters.to_date} onChange={(e) => setLocalFilters({ ...localFilters, preset: 'custom', to_date: e.target.value })} />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Customer Group</label>
                                <Select
                                    value={localFilters.customer_group_id ? String(localFilters.customer_group_id) : 'all'}
                                    onValueChange={(val) => setLocalFilters({ ...localFilters, customer_group_id: val === 'all' ? null : Number(val) })}
                                >
                                    <SelectTrigger className="h-9"><SelectValue placeholder="All Groups" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Groups</SelectItem>
                                        {filterOptions.groups.map((g) => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Search</label>
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Name, code or phone..."
                                        className="h-9 pl-8"
                                        value={localFilters.search}
                                        onChange={(e) => setLocalFilters({ ...localFilters, search: e.target.value })}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    />
                                </div>
                            </div>
                            <div className="flex items-end gap-2">
                                <Button className="h-9 flex-1" onClick={() => applyFilters()}><Filter className="mr-1.5 h-3.5 w-3.5" />Apply</Button>
                                <Button variant="outline" className="h-9" onClick={resetFilters}>Reset</Button>
                            </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>Scope: {filters.from_date} to {filters.to_date}</span>
                            <span>Last refreshed: {lastRefreshedAt}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* TAB 1: OVERVIEW */}
                {/* Individual Customer 360° Banner */}
                {selectedCustomer && (
                    <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-600 to-teal-600 p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-semibold">{selectedCustomer.name}</span>
                                <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{selectedCustomer.customer_code}</span>
                            </div>
                            <p className="mt-0.5 text-xs text-emerald-100">
                                Mobile: {selectedCustomer.mobile || '-'} · Status: {selectedCustomer.status || 'active'}
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => router.get('/grocery/reports/customers', { ...localFilters, customer_id: '' })}
                            >
                                All Customers
                            </Button>
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => window.open(`/grocery/reports/customers/preview?customer_id=${selectedCustomer.id}`, '_blank')}
                            >
                                Print Statement
                            </Button>
                        </div>
                    </div>
                )}

                {activeTab === 'overview' && overview && (
                    <div className="space-y-5">
                        <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            <MetricCard title="Active Customers" value={String(overview.kpis.active_customers)} description="Registered customers" icon={Users} variant="indigo" />
                            <MetricCard title="Customer Sales Revenue" value={fmtBdt(overview.kpis.customer_sales_revenue)} description="Recognized net revenue" icon={DollarSign} variant="blue" />
                            <MetricCard title="Customer Receivables" value={fmtBdt(overview.kpis.outstanding_receivables)} description="Outstanding dues (বাকি)" icon={CreditCard} variant="rose" />
                            <MetricCard title="Confirmed Collections" value={fmtBdt(overview.kpis.confirmed_collections)} description="Posted collection receipts" icon={Receipt} variant="emerald" />
                            <MetricCard title="Overdue Receivables" value={fmtBdt(overview.kpis.overdue_receivables)} description="Past due date" icon={AlertTriangle} variant="amber" />
                            <MetricCard title="Customer Advances" value={fmtBdt(overview.kpis.customer_advances)} description="Unapplied advance balance" icon={Wallet} variant="violet" />
                        </MetricCardGrid>

                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Top Customers by Sales Revenue</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Customer</th>
                                            <th className="px-3 py-2 text-left">Group</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            <th className="px-3 py-2 text-right">Net Revenue</th>
                                            <th className="px-3 py-2 text-right">Receivables</th>
                                            <th className="px-3 py-2 text-right">Advances</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {overview.top_customers.map((c: any) => (
                                            <tr key={c.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{c.name}</td>
                                                <td className="px-3 py-2">{c.group_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{c.invoice_count}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(c.net_revenue)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(c.outstanding_receivables)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-violet-600">{fmtBdt(c.advance_balance)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 2: PERFORMANCE */}
                {activeTab === 'performance' && performance && (
                    <Card className="rounded-[14px]">
                        <CardHeader>
                            <CardTitle className="text-base">Customer Performance</CardTitle>
                            <CardDescription>Showing {performance.from ?? 0}–{performance.to ?? 0} of {performance.total} customers</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="overflow-x-auto rounded-xl border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Code</th>
                                            <th className="px-3 py-2 text-left">Customer</th>
                                            <th className="px-3 py-2 text-left">Phone</th>
                                            <th className="px-3 py-2 text-left">Group</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            <th className="px-3 py-2 text-right">Net Revenue</th>
                                            <th className="px-3 py-2 text-right">Receivables</th>
                                            <th className="px-3 py-2 text-right">Advances</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {performance.data.map((c: any) => (
                                            <tr key={c.id} className="border-t">
                                                <td className="px-3 py-2 text-muted-foreground">{c.customer_code}</td>
                                                <td className="px-3 py-2 font-medium">{c.name}</td>
                                                <td className="px-3 py-2 text-muted-foreground">{c.phone}</td>
                                                <td className="px-3 py-2">{c.group_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{c.invoice_count}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(c.net_revenue)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(c.outstanding_receivables)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-violet-600">{fmtBdt(c.advance_balance)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ServerPagination
                                meta={{
                                    current_page: performance.current_page,
                                    last_page: performance.last_page,
                                    per_page: performance.per_page,
                                    total: performance.total,
                                    from: performance.from,
                                    to: performance.to,
                                }}
                                onPageChange={(page) => router.get(currentTabObj.href, { ...localFilters, page }, { preserveState: true })}
                                onPerPageChange={(perPage) => router.get(currentTabObj.href, { ...localFilters, per_page: perPage, page: 1 }, { preserveState: true })}
                            />
                        </CardContent>
                    </Card>
                )}

                {/* TAB 3: PURCHASE HISTORY */}
                {activeTab === 'purchase-history' && purchaseHistory && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Customer Purchase History</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Invoice</th>
                                        <th className="px-3 py-2 text-left">Posted At</th>
                                        <th className="px-3 py-2 text-left">Customer</th>
                                        <th className="px-3 py-2 text-left">Shop</th>
                                        <th className="px-3 py-2 text-right">Net Revenue</th>
                                        <th className="px-3 py-2 text-right">Settled</th>
                                        <th className="px-3 py-2 text-right">Outstanding</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {purchaseHistory.data.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.invoice_number}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{formatDateTime(r.posted_at)}</td>
                                            <td className="px-3 py-2">{r.customer_name}</td>
                                            <td className="px-3 py-2">{r.shop_name}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{fmtBdt(r.settled_amount)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(r.outstanding_amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 4: GROUPS */}
                {activeTab === 'groups' && groups && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Customer Groups</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr><th className="px-3 py-2 text-left">Group</th><th className="px-3 py-2 text-right">Members</th><th className="px-3 py-2 text-right">Invoices</th><th className="px-3 py-2 text-right">Net Revenue</th></tr>
                                </thead>
                                <tbody>
                                    {groups.map((g: any) => (
                                        <tr key={g.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{g.group_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{g.member_count}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{g.invoice_count}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(g.net_revenue)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 5: CREDIT ANALYSIS */}
                {activeTab === 'credit' && credit && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Credit Analysis</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Customer</th>
                                        <th className="px-3 py-2 text-left">Group</th>
                                        <th className="px-3 py-2 text-center">Status</th>
                                        <th className="px-3 py-2 text-right">Credit Limit</th>
                                        <th className="px-3 py-2 text-right">Exposure</th>
                                        <th className="px-3 py-2 text-right">Available</th>
                                        <th className="px-3 py-2 text-right">Utilization</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {credit.rows.map((r: any) => (
                                        <tr key={r.customer_id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.customer_name}</td>
                                            <td className="px-3 py-2">{r.group_name}</td>
                                            <td className="px-3 py-2 text-center"><Badge variant="secondary">{r.approval_status}</Badge></td>
                                            <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.credit_limit)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(r.exposure)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{fmtBdt(r.available_credit)}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums">{r.utilization}%</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 6: RECEIVABLES AGING */}
                {activeTab === 'receivables-aging' && receivablesAging && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Customer Receivables Aging (বাকি)</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Reference</th>
                                        <th className="px-3 py-2 text-left">Customer</th>
                                        <th className="px-3 py-2 text-right">Original</th>
                                        <th className="px-3 py-2 text-right">Outstanding</th>
                                        <th className="px-3 py-2 text-left">Due Date</th>
                                        <th className="px-3 py-2 text-center">Age Band</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {receivablesAging.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.reference_number}</td>
                                            <td className="px-3 py-2">{r.customer_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.original_amount)}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums text-rose-600">{fmtBdt(r.remaining_amount)}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{r.due_date}</td>
                                            <td className="px-3 py-2 text-center"><Badge variant="outline">{r.age_band}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 7: COLLECTIONS */}
                {activeTab === 'collections' && collections && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Customer Collection Reports</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Reference</th>
                                        <th className="px-3 py-2 text-left">Date</th>
                                        <th className="px-3 py-2 text-left">Customer</th>
                                        <th className="px-3 py-2 text-right">Confirmed</th>
                                        <th className="px-3 py-2 text-right">Allocated</th>
                                        <th className="px-3 py-2 text-right">New Advance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {collections.data.map((c: any) => (
                                        <tr key={c.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{c.reference_number}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{c.collection_date}</td>
                                            <td className="px-3 py-2">{c.customer_name}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(c.confirmed_amount)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(c.allocated_to_dues)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-violet-600">{fmtBdt(c.new_advance)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 8: ADVANCES */}
                {activeTab === 'advances' && advances && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Customer Advances</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr><th className="px-3 py-2 text-left">Reference</th><th className="px-3 py-2 text-left">Customer</th><th className="px-3 py-2 text-right">Original</th><th className="px-3 py-2 text-right">Remaining</th></tr>
                                </thead>
                                <tbody>
                                    {advances.rows.map((a: any) => (
                                        <tr key={a.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{a.reference_number}</td>
                                            <td className="px-3 py-2">{a.customer_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(a.original_amount)}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums text-violet-600">{fmtBdt(a.remaining_amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 9: RETENTION */}
                {activeTab === 'retention' && retention && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Customer Retention & Activity</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Customer</th>
                                        <th className="px-3 py-2 text-left">First Purchase</th>
                                        <th className="px-3 py-2 text-left">Last Purchase</th>
                                        <th className="px-3 py-2 text-right">Invoices</th>
                                        <th className="px-3 py-2 text-right">Net Revenue</th>
                                        <th className="px-3 py-2 text-center">Classification</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {retention.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.name}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{r.first_purchase}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{r.last_purchase}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{r.invoice_count}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                            <td className="px-3 py-2 text-center"><Badge variant="secondary">{r.classification}</Badge></td>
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
                        <CardHeader><CardTitle className="text-base">Customer Account Reconciliation</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr><th className="px-3 py-2 text-left">Customer</th><th className="px-3 py-2 text-right">Receivables</th><th className="px-3 py-2 text-right">Advances</th><th className="px-3 py-2 text-center">Status</th></tr>
                                </thead>
                                <tbody>
                                    {reconciliation.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(r.obligation_receivables)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-violet-600">{fmtBdt(r.advance_credits)}</td>
                                            <td className="px-3 py-2 text-center"><Badge variant="default">{r.status}</Badge></td>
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
