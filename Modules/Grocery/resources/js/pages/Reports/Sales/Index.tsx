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
    BarChart3,
    CalendarDays,
    ChartNoAxesCombined,
    CreditCard,
    DollarSign,
    Download,
    Eye,
    FileSpreadsheet,
    FileText,
    Filter,
    FolderTree,
    Layers,
    Package,
    Percent,
    Printer,
    Receipt,
    RefreshCw,
    RotateCcw,
    Search,
    Store,
    TrendingUp,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { SalesReportDetailsDialog } from './SalesReportDetailsDialog';
import { InvoiceDetailsPayload, PaginatedResult, SalesRegisterRow, SalesReportFilters, SalesReportTab, SelectOption } from './types';

interface Props {
    activeTab: SalesReportTab;
    filters: SalesReportFilters;
    filterOptions: {
        shops: SelectOption[];
        categories: SelectOption[];
        brands: SelectOption[];
        customer_groups: SelectOption[];
        cashiers: SelectOption[];
        payment_methods: SelectOption[];
    };
    canViewCost: boolean;
    lastRefreshedAt: string;
    overview?: any;
    register?: PaginatedResult<SalesRegisterRow>;
    periodic?: any;
    products?: PaginatedResult<any>;
    categories?: any;
    customers?: PaginatedResult<any>;
    locations?: any;
    payments?: any;
    returnsDiscounts?: any;
    profitability?: any;
}

const TABS: Array<{ key: SalesReportTab; label: string; href: string; icon: any }> = [
    { key: 'overview', label: 'Overview', href: '/grocery/reports/sales', icon: ChartNoAxesCombined },
    { key: 'register', label: 'Sales Register', href: '/grocery/reports/sales/register', icon: Receipt },
    { key: 'periodic', label: 'Daily & Monthly', href: '/grocery/reports/sales/periodic', icon: CalendarDays },
    { key: 'products', label: 'Product Sales', href: '/grocery/reports/sales/products', icon: Package },
    { key: 'categories', label: 'Category Sales', href: '/grocery/reports/sales/categories', icon: FolderTree },
    { key: 'customers', label: 'Customer Sales', href: '/grocery/reports/sales/customers', icon: Users },
    { key: 'locations', label: 'Shop & Cashier', href: '/grocery/reports/sales/locations', icon: Store },
    { key: 'payments', label: 'Payments & Credit', href: '/grocery/reports/sales/payments', icon: CreditCard },
    { key: 'returns-discounts', label: 'Returns & Discounts', href: '/grocery/reports/sales/returns-discounts', icon: RotateCcw },
    { key: 'profitability', label: 'Profitability', href: '/grocery/reports/sales/profitability', icon: TrendingUp },
];

const fmtBdt = (n: number | null | undefined) =>
    n === null || n === undefined
        ? 'Restricted'
        : `৳${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SalesReportsIndex({
    activeTab,
    filters,
    filterOptions,
    canViewCost,
    lastRefreshedAt,
    overview,
    register,
    periodic,
    products,
    categories,
    customers,
    locations,
    payments,
    returnsDiscounts,
    profitability,
}: Props) {
    const { formatDateTime } = useDateTime();
    const [localFilters, setLocalFilters] = useState<SalesReportFilters>(filters);
    const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
    const [invoiceDetails, setInvoiceDetails] = useState<InvoiceDetailsPayload | null>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const currentTabObj = TABS.find((t) => t.key === activeTab) ?? TABS[0];

    const applyFilters = (override?: Partial<SalesReportFilters>, targetHref?: string) => {
        const merged = { ...localFilters, ...override };
        setLocalFilters(merged);
        const params: Record<string, string | number> = {
            preset: merged.preset,
            from_date: merged.from_date,
            to_date: merged.to_date,
            granularity: merged.granularity,
        };
        if (merged.shop_id) params.shop_id = merged.shop_id;
        if (merged.sales_type) params.sales_type = merged.sales_type;
        if (merged.search) params.search = merged.search;
        if (merged.payment_method_id) params.payment_method_id = merged.payment_method_id;

        router.get(targetHref ?? currentTabObj.href, params, { preserveState: true, preserveScroll: true });
    };

    const resetFilters = () => {
        const reset: Partial<SalesReportFilters> = {
            preset: 'this_month',
            shop_id: null,
            sales_type: null,
            search: '',
            payment_method_id: null,
        };
        applyFilters(reset);
    };

    const openInvoiceModal = async (invoiceId: number) => {
        setSelectedInvoiceId(invoiceId);
        setDetailsOpen(true);
        setDetailsLoading(true);
        try {
            const res = await fetch(`/grocery/reports/sales/invoices/${invoiceId}`);
            if (res.ok) {
                setInvoiceDetails(await res.json());
            }
        } finally {
            setDetailsLoading(false);
        }
    };

    const buildQueryString = () => {
        const q = new URLSearchParams({
            preset: localFilters.preset,
            from_date: localFilters.from_date,
            to_date: localFilters.to_date,
        });
        if (localFilters.shop_id) q.set('shop_id', String(localFilters.shop_id));
        if (localFilters.sales_type) q.set('sales_type', localFilters.sales_type);
        if (localFilters.search) q.set('search', localFilters.search);
        return q.toString();
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery/dashboard' }, { title: 'Sales Reports', href: '/grocery/reports/sales' }]}>
            <Head title="Sales Reports & Analytics" />

            <div className="space-y-5 p-3 sm:p-4 lg:p-6">
                {/* Page Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
                            <ChartNoAxesCombined className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Sales Reports & Analytics</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Analyze sales performance, customer activity, returns and profitability.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => applyFilters()} title="Refresh">
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => window.open(`/grocery/reports/sales/preview?${buildQueryString()}`, '_blank')}
                        >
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
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/sales/export?format=pdf&${buildQueryString()}`, '_blank')}>
                                    <FileText className="mr-2 h-4 w-4" />
                                    Download PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/sales/export?format=csv&${buildQueryString()}`, '_blank')}>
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
                                <Select
                                    value={localFilters.preset}
                                    onValueChange={(val) => applyFilters({ preset: val })}
                                >
                                    <SelectTrigger className="h-9">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="today">Today</SelectItem>
                                        <SelectItem value="yesterday">Yesterday</SelectItem>
                                        <SelectItem value="last_7_days">Last 7 Days</SelectItem>
                                        <SelectItem value="last_30_days">Last 30 Days</SelectItem>
                                        <SelectItem value="this_month">This Month</SelectItem>
                                        <SelectItem value="last_month">Last Month</SelectItem>
                                        <SelectItem value="this_quarter">This Quarter</SelectItem>
                                        <SelectItem value="this_year">This Year</SelectItem>
                                        <SelectItem value="custom">Custom Range</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">From Date</label>
                                <Input
                                    type="date"
                                    className="h-9"
                                    value={localFilters.from_date}
                                    onChange={(e) => setLocalFilters({ ...localFilters, preset: 'custom', from_date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">To Date</label>
                                <Input
                                    type="date"
                                    className="h-9"
                                    value={localFilters.to_date}
                                    onChange={(e) => setLocalFilters({ ...localFilters, preset: 'custom', to_date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Shop</label>
                                <Select
                                    value={localFilters.shop_id ? String(localFilters.shop_id) : 'all'}
                                    onValueChange={(val) => setLocalFilters({ ...localFilters, shop_id: val === 'all' ? null : Number(val) })}
                                >
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="All Shops" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Shops</SelectItem>
                                        {filterOptions.shops.map((s) => (
                                            <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Sales Type</label>
                                <Select
                                    value={localFilters.sales_type ?? 'all'}
                                    onValueChange={(val) => setLocalFilters({ ...localFilters, sales_type: val === 'all' ? null : val })}
                                >
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="All Types" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Types</SelectItem>
                                        <SelectItem value="retail">Retail</SelectItem>
                                        <SelectItem value="wholesale">Wholesale</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-end gap-2">
                                <Button className="h-9 flex-1" onClick={() => applyFilters()}>
                                    <Filter className="mr-1.5 h-3.5 w-3.5" />
                                    Apply
                                </Button>
                                <Button variant="outline" className="h-9" onClick={resetFilters}>
                                    Reset
                                </Button>
                            </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>Scope: {filters.from_date} to {filters.to_date}</span>
                            <span>Last refreshed: {lastRefreshedAt}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* TAB 1: OVERVIEW */}
                {activeTab === 'overview' && overview && (
                    <div className="space-y-5">
                        <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            <MetricCard
                                title="Net Sales Revenue"
                                value={fmtBdt(overview.kpis.net_sales_revenue)}
                                description="After discounts & returns"
                                icon={DollarSign}
                                variant="blue"
                            />
                            <MetricCard
                                title="Gross Profit"
                                value={canViewCost ? fmtBdt(overview.kpis.gross_profit) : 'Restricted'}
                                description={canViewCost && overview.kpis.gross_margin !== null ? `Margin: ${overview.kpis.gross_margin}%` : 'Net revenue less COGS'}
                                icon={TrendingUp}
                                variant="emerald"
                            />
                            <MetricCard
                                title="Posted Invoices"
                                value={String(overview.kpis.posted_invoices)}
                                description="Eligible posted invoices"
                                icon={Receipt}
                                variant="indigo"
                            />
                            <MetricCard
                                title="Sales Discounts"
                                value={fmtBdt(overview.kpis.sales_discounts)}
                                description="Recognized discounts"
                                icon={Percent}
                                variant="amber"
                            />
                            <MetricCard
                                title="Sales Returns"
                                value={fmtBdt(overview.kpis.sales_returns)}
                                description="Return revenue adjustments"
                                icon={RotateCcw}
                                variant="rose"
                            />
                            <MetricCard
                                title="Average Invoice Value"
                                value={fmtBdt(overview.kpis.average_invoice_value)}
                                description="Avg original net invoice"
                                icon={BarChart3}
                                variant="violet"
                            />
                        </MetricCardGrid>

                        {/* Secondary Operational Metrics */}
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                            <Card className="rounded-xl p-3">
                                <div className="text-xs text-muted-foreground">Confirmed Receipts</div>
                                <div className="mt-1 text-base font-bold tabular-nums">{fmtBdt(overview.secondary.confirmed_sales_receipts)}</div>
                            </Card>
                            <Card className="rounded-xl p-3">
                                <div className="text-xs text-muted-foreground">New Credit Sales</div>
                                <div className="mt-1 text-base font-bold tabular-nums">{fmtBdt(overview.secondary.new_credit_sales)}</div>
                            </Card>
                            <Card className="rounded-xl p-3">
                                <div className="text-xs text-muted-foreground">Outstanding Balances</div>
                                <div className="mt-1 text-base font-bold tabular-nums text-rose-600">{fmtBdt(overview.secondary.outstanding_invoice_balances)}</div>
                            </Card>
                            <Card className="rounded-xl p-3">
                                <div className="text-xs text-muted-foreground">Return Transactions</div>
                                <div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.return_transaction_count}</div>
                            </Card>
                            <Card className="rounded-xl p-3">
                                <div className="text-xs text-muted-foreground">Retail Revenue</div>
                                <div className="mt-1 text-base font-bold tabular-nums">{fmtBdt(overview.secondary.retail_revenue)}</div>
                            </Card>
                            <Card className="rounded-xl p-3">
                                <div className="text-xs text-muted-foreground">Wholesale Revenue</div>
                                <div className="mt-1 text-base font-bold tabular-nums">{fmtBdt(overview.secondary.wholesale_revenue)}</div>
                            </Card>
                        </div>

                        {/* Recent Sales Register */}
                        <Card className="rounded-[14px]">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-base">Recent Sales Register</CardTitle>
                                <CardDescription>Click any invoice to inspect lines, payments, and cost allocations.</CardDescription>
                            </CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-left">Posted At</th>
                                            <th className="px-3 py-2 text-left">Customer</th>
                                            <th className="px-3 py-2 text-left">Shop</th>
                                            <th className="px-3 py-2 text-right">Net Revenue</th>
                                            <th className="px-3 py-2 text-right">Paid</th>
                                            <th className="px-3 py-2 text-right">Due</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {overview.recent_invoices.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="py-8 text-center text-muted-foreground">
                                                    No posted sales found for the selected reporting period.
                                                </td>
                                            </tr>
                                        ) : (
                                            overview.recent_invoices.map((inv: SalesRegisterRow) => (
                                                <tr
                                                    key={inv.id}
                                                    onClick={() => openInvoiceModal(inv.id)}
                                                    className="cursor-pointer border-t hover:bg-muted/40"
                                                >
                                                    <td className="px-3 py-2.5 font-medium text-sky-600">{inv.invoice_number}</td>
                                                    <td className="px-3 py-2.5 text-muted-foreground">{formatDateTime(inv.posted_at)}</td>
                                                    <td className="px-3 py-2.5">{inv.customer_name}</td>
                                                    <td className="px-3 py-2.5">{inv.shop_name}</td>
                                                    <td className="px-3 py-2.5 text-right font-medium tabular-nums">{fmtBdt(inv.net_revenue)}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-600">{fmtBdt(inv.confirmed_settlement)}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-600">{fmtBdt(inv.outstanding_balance)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 2: SALES REGISTER */}
                {activeTab === 'register' && register && (
                    <Card className="rounded-[14px]">
                        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <CardTitle className="text-base">Sales Register</CardTitle>
                                <CardDescription>Showing {register.from ?? 0}–{register.to ?? 0} of {register.total} invoices</CardDescription>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search invoice or customer..."
                                        className="h-9 w-64 pl-8"
                                        value={localFilters.search}
                                        onChange={(e) => setLocalFilters({ ...localFilters, search: e.target.value })}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    />
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="overflow-x-auto rounded-xl border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2.5 text-left">Invoice</th>
                                            <th className="px-3 py-2.5 text-left">Posted At</th>
                                            <th className="px-3 py-2.5 text-left">Customer</th>
                                            <th className="px-3 py-2.5 text-left">Shop</th>
                                            <th className="px-3 py-2.5 text-left">Cashier</th>
                                            <th className="px-3 py-2.5 text-right">Gross</th>
                                            <th className="px-3 py-2.5 text-right">Discount</th>
                                            <th className="px-3 py-2.5 text-right">Net Revenue</th>
                                            <th className="px-3 py-2.5 text-right">Paid</th>
                                            <th className="px-3 py-2.5 text-right">Due</th>
                                            {canViewCost && <th className="px-3 py-2.5 text-right">Profit</th>}
                                            <th className="px-3 py-2.5 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {register.data.length === 0 ? (
                                            <tr>
                                                <td colSpan={canViewCost ? 12 : 11} className="py-10 text-center text-muted-foreground">
                                                    No posted sales found for the selected reporting period.
                                                </td>
                                            </tr>
                                        ) : (
                                            register.data.map((row) => (
                                                <tr
                                                    key={row.id}
                                                    onClick={() => openInvoiceModal(row.id)}
                                                    className={`cursor-pointer border-t hover:bg-muted/40 ${selectedInvoiceId === row.id ? 'border-l-4 border-l-sky-600 bg-sky-50/50 dark:bg-sky-950/20' : ''}`}
                                                >
                                                    <td className="px-3 py-2.5 font-medium text-sky-600">{row.invoice_number}</td>
                                                    <td className="px-3 py-2.5 text-muted-foreground">{formatDateTime(row.posted_at)}</td>
                                                    <td className="px-3 py-2.5">{row.customer_name}</td>
                                                    <td className="px-3 py-2.5">{row.shop_name}</td>
                                                    <td className="px-3 py-2.5">{row.cashier_name}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums">{fmtBdt(row.gross_sales)}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums text-amber-600">{fmtBdt(row.discount)}</td>
                                                    <td className="px-3 py-2.5 text-right font-medium tabular-nums">{fmtBdt(row.net_revenue)}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-600">{fmtBdt(row.confirmed_settlement)}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-600">{fmtBdt(row.outstanding_balance)}</td>
                                                    {canViewCost && <td className="px-3 py-2.5 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(row.gross_profit)}</td>}
                                                    <td className="px-3 py-2.5 text-center">
                                                        <Badge variant={row.payment_status === 'paid' ? 'default' : 'secondary'}>{row.payment_status}</Badge>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <ServerPagination
                                meta={{
                                    current_page: register.current_page,
                                    last_page: register.last_page,
                                    per_page: register.per_page,
                                    total: register.total,
                                    from: register.from,
                                    to: register.to,
                                }}
                                onPageChange={(page) => router.get(currentTabObj.href, { ...localFilters, page }, { preserveState: true })}
                                onPerPageChange={(perPage) => router.get(currentTabObj.href, { ...localFilters, per_page: perPage, page: 1 }, { preserveState: true })}
                            />
                        </CardContent>
                    </Card>
                )}

                {/* TAB 3: DAILY & MONTHLY */}
                {activeTab === 'periodic' && periodic && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            {(['daily', 'weekly', 'monthly', 'quarterly', 'annual'] as const).map((g) => (
                                <Button
                                    key={g}
                                    variant={localFilters.granularity === g ? 'default' : 'outline'}
                                    size="sm"
                                    className="capitalize"
                                    onClick={() => applyFilters({ granularity: g })}
                                >
                                    {g}
                                </Button>
                            ))}
                        </div>
                        <Card className="rounded-[14px]">
                            <CardHeader>
                                <CardTitle className="text-base">Periodic Sales Breakdown ({localFilters.granularity})</CardTitle>
                                <CardDescription>Evaluated days: {periodic.kpis.evaluated_days} | Avg Daily Revenue: {fmtBdt(periodic.kpis.average_daily_revenue)}</CardDescription>
                            </CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Period</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            <th className="px-3 py-2 text-right">Gross Sales</th>
                                            <th className="px-3 py-2 text-right">Discounts</th>
                                            <th className="px-3 py-2 text-right">Net Revenue</th>
                                            <th className="px-3 py-2 text-right">Confirmed Receipts</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {periodic.rows.length === 0 ? (
                                            <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No periodic activity found.</td></tr>
                                        ) : (
                                            periodic.rows.map((r: any) => (
                                                <tr key={r.period} className="border-t">
                                                    <td className="px-3 py-2 font-medium">{r.period}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{r.invoice_count}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.gross_sales)}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums text-amber-600">{fmtBdt(r.discounts)}</td>
                                                    <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.net_revenue)}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{fmtBdt(r.confirmed_receipts)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 4: PRODUCT SALES */}
                {activeTab === 'products' && products && (
                    <Card className="rounded-[14px]">
                        <CardHeader>
                            <CardTitle className="text-base">Product Sales Performance</CardTitle>
                            <CardDescription>Normalized to inventory base unit with historical COGS and return adjustments.</CardDescription>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-left">Category</th>
                                        <th className="px-3 py-2 text-right">Sold Qty</th>
                                        <th className="px-3 py-2 text-right">Returned</th>
                                        <th className="px-3 py-2 text-right">Net Qty</th>
                                        <th className="px-3 py-2 text-right">Net Revenue</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Net COGS</th>}
                                        {canViewCost && <th className="px-3 py-2 text-right">Gross Profit</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {products.data.length === 0 ? (
                                        <tr><td colSpan={canViewCost ? 8 : 6} className="py-8 text-center text-muted-foreground">No product sales found.</td></tr>
                                    ) : (
                                        products.data.map((p: any) => (
                                            <tr key={p.product_id} className="border-t">
                                                <td className="px-3 py-2">
                                                    <div className="font-medium">{p.product_name}</div>
                                                    <div className="text-xs text-muted-foreground">{p.sku}</div>
                                                </td>
                                                <td className="px-3 py-2">{p.category_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{p.sold_qty} {p.base_unit}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-rose-600">{p.returned_qty} {p.base_unit}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{p.net_qty} {p.base_unit}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(p.net_revenue)}</td>
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.net_cogs)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(p.gross_profit)}</td>}
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 5: CATEGORY SALES */}
                {activeTab === 'categories' && categories && (
                    <Card className="rounded-[14px]">
                        <CardHeader>
                            <CardTitle className="text-base">Category Sales Report</CardTitle>
                            <CardDescription>Total Revenue: {fmtBdt(categories.total_revenue)}</CardDescription>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Category</th>
                                        <th className="px-3 py-2 text-right">Products</th>
                                        <th className="px-3 py-2 text-right">Lines</th>
                                        <th className="px-3 py-2 text-right">Net Revenue</th>
                                        <th className="px-3 py-2 text-right">Share %</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Gross Profit</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {categories.items.map((c: any) => (
                                        <tr key={c.category_id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{c.category_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{c.products_sold}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{c.line_count}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(c.net_revenue)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{c.contribution_percent}%</td>
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(c.gross_profit)}</td>}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 6: CUSTOMER SALES */}
                {activeTab === 'customers' && customers && (
                    <Card className="rounded-[14px]">
                        <CardHeader>
                            <CardTitle className="text-base">Customer Sales Report</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Customer</th>
                                        <th className="px-3 py-2 text-left">Phone</th>
                                        <th className="px-3 py-2 text-left">Group</th>
                                        <th className="px-3 py-2 text-right">Invoices</th>
                                        <th className="px-3 py-2 text-right">Revenue</th>
                                        <th className="px-3 py-2 text-right">Paid</th>
                                        <th className="px-3 py-2 text-right">Due</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {customers.data.map((c: any) => (
                                        <tr key={c.customer_id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{c.customer_name}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{c.phone}</td>
                                            <td className="px-3 py-2">{c.group_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{c.invoice_count}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(c.original_revenue)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{fmtBdt(c.confirmed_settlement)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(c.outstanding_balance)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 7: SHOP & CASHIER */}
                {activeTab === 'locations' && locations && (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Shop Performance</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Shop</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            <th className="px-3 py-2 text-right">Net Revenue</th>
                                            <th className="px-3 py-2 text-right">Receipts</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {locations.shops.map((s: any) => (
                                            <tr key={s.shop_id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{s.shop_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{s.invoice_count}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(s.net_revenue)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{fmtBdt(s.confirmed_receipts)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Cashier Performance</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Cashier</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            <th className="px-3 py-2 text-right">Net Revenue</th>
                                            <th className="px-3 py-2 text-right">Avg Invoice</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {locations.cashiers.map((c: any) => (
                                            <tr key={c.cashier_id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{c.cashier_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{c.invoice_count}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(c.net_revenue)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(c.average_invoice_value)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 8: PAYMENTS & CREDIT */}
                {activeTab === 'payments' && payments && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <MetricCard title="Confirmed Receipts" value={fmtBdt(payments.summary.confirmed_receipts)} icon={CreditCard} variant="teal" />
                            <MetricCard title="Cash Receipts" value={fmtBdt(payments.summary.cash_receipts)} icon={DollarSign} variant="emerald" />
                            <MetricCard title="Non-Cash Receipts" value={fmtBdt(payments.summary.non_cash_receipts)} icon={Layers} variant="blue" />
                        </div>
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Actual Payment Receipts</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Paid At</th>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-left">Customer</th>
                                            <th className="px-3 py-2 text-left">Method</th>
                                            <th className="px-3 py-2 text-right">Tendered</th>
                                            <th className="px-3 py-2 text-right">Change</th>
                                            <th className="px-3 py-2 text-right">Retained</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {payments.receipts.data.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 text-muted-foreground">{r.paid_at}</td>
                                                <td className="px-3 py-2 font-medium">{r.invoice_number}</td>
                                                <td className="px-3 py-2">{r.customer_name}</td>
                                                <td className="px-3 py-2">{r.method_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.tendered_amount)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.change_amount)}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(r.retained_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 9: RETURNS & DISCOUNTS */}
                {activeTab === 'returns-discounts' && returnsDiscounts && (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Sales Returns</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Return #</th>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-right">Return Rev</th>
                                            <th className="px-3 py-2 text-right">Cash Refund</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {returnsDiscounts.returns.data.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{r.return_number}</td>
                                                <td className="px-3 py-2">{r.invoice_number}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(r.return_revenue)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.cash_refund)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Discounted Invoices</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-left">Customer</th>
                                            <th className="px-3 py-2 text-right">Discount</th>
                                            <th className="px-3 py-2 text-right">Net Revenue</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {returnsDiscounts.discounts.map((d: any) => (
                                            <tr key={d.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{d.invoice_number}</td>
                                                <td className="px-3 py-2">{d.customer_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-amber-600">{fmtBdt(d.total_discount)}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(d.net_revenue)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 10: PROFITABILITY */}
                {activeTab === 'profitability' && profitability && (
                    <Card className="rounded-[14px]">
                        <CardHeader>
                            <CardTitle className="text-base">Sales Profitability Report</CardTitle>
                            <CardDescription>Authoritative Net Revenue − Historical Net COGS = Gross Profit</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {!profitability.authorized ? (
                                <div className="py-10 text-center text-sm text-muted-foreground">
                                    You do not have permission to view acquisition costs or gross profit.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-xs">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Product</th>
                                                <th className="px-3 py-2 text-right">Net Qty</th>
                                                <th className="px-3 py-2 text-right">Net Revenue</th>
                                                <th className="px-3 py-2 text-right">Historical COGS</th>
                                                <th className="px-3 py-2 text-right">Gross Profit</th>
                                                <th className="px-3 py-2 text-right">Margin %</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {profitability.products.data.map((p: any) => (
                                                <tr key={p.product_id} className="border-t">
                                                    <td className="px-3 py-2 font-medium">{p.product_name}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{p.net_qty} {p.base_unit}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.net_revenue)}</td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.net_cogs)}</td>
                                                    <td className={`px-3 py-2 text-right font-medium tabular-nums ${(p.gross_profit ?? 0) < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                        {fmtBdt(p.gross_profit)}
                                                    </td>
                                                    <td className="px-3 py-2 text-right tabular-nums">{p.gross_margin !== null ? `${p.gross_margin}%` : 'N/A'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>

            <SalesReportDetailsDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                invoice={invoiceDetails}
                loading={detailsLoading}
                canViewCost={canViewCost}
            />
        </AppLayout>
    );
}
