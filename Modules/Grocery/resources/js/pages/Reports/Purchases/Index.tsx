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
    CalendarDays,
    CreditCard,
    DollarSign,
    Download,
    Eye,
    FileSpreadsheet,
    FileText,
    Filter,
    History,
    Layers,
    Package,
    PackageCheck,
    Percent,
    Printer,
    Receipt,
    RefreshCw,
    RotateCcw,
    Search,
    Truck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { PurchaseReportDetailsDialog } from './PurchaseReportDetailsDialog';
import { PaginatedResult, PurchaseDetailsPayload, PurchaseRegisterRow, PurchaseReportFilters, PurchaseReportTab, SelectOption } from './types';

interface Props {
    activeTab: PurchaseReportTab;
    filters: PurchaseReportFilters;
    filterOptions: {
        suppliers: SelectOption[];
        warehouses: SelectOption[];
        shops: SelectOption[];
        products: SelectOption[];
    };
    canViewCost: boolean;
    lastRefreshedAt: string;
    overview?: any;
    register?: PaginatedResult<PurchaseRegisterRow>;
    periodic?: any;
    products?: PaginatedResult<any>;
    suppliers?: any[];
    priceHistory?: any;
    landedCost?: any;
    receiving?: any;
    payments?: any;
    returnsDiscounts?: any;
}

const TABS: Array<{ key: PurchaseReportTab; label: string; href: string; icon: any }> = [
    { key: 'overview', label: 'Overview', href: '/grocery/reports/purchases', icon: Truck },
    { key: 'register', label: 'Purchase Register', href: '/grocery/reports/purchases/register', icon: Receipt },
    { key: 'periodic', label: 'Daily & Monthly', href: '/grocery/reports/purchases/periodic', icon: CalendarDays },
    { key: 'products', label: 'Product Purchases', href: '/grocery/reports/purchases/products', icon: Package },
    { key: 'suppliers', label: 'Supplier Analysis', href: '/grocery/reports/purchases/suppliers', icon: Users },
    { key: 'price-history', label: 'Price History', href: '/grocery/reports/purchases/price-history', icon: History },
    { key: 'landed-cost', label: 'Landed Cost', href: '/grocery/reports/purchases/landed-cost', icon: Layers },
    { key: 'receiving', label: 'Orders & Receiving', href: '/grocery/reports/purchases/receiving', icon: PackageCheck },
    { key: 'payments', label: 'Payments & Payables', href: '/grocery/reports/purchases/payments', icon: CreditCard },
    { key: 'returns-discounts', label: 'Returns & Discounts', href: '/grocery/reports/purchases/returns-discounts', icon: RotateCcw },
];

const fmtBdt = (n: number | null | undefined) =>
    n === null || n === undefined
        ? 'Restricted'
        : `৳${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PurchaseReportsIndex({
    activeTab,
    filters,
    filterOptions,
    canViewCost,
    lastRefreshedAt,
    overview,
    register,
    periodic,
    products,
    suppliers,
    priceHistory,
    landedCost,
    receiving,
    payments,
    returnsDiscounts,
}: Props) {
    const { formatDate } = useDateTime();
    const [localFilters, setLocalFilters] = useState<PurchaseReportFilters>(filters);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [purchaseDetails, setPurchaseDetails] = useState<PurchaseDetailsPayload | null>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const currentTabObj = TABS.find((t) => t.key === activeTab) ?? TABS[0];

    const applyFilters = (override?: Partial<PurchaseReportFilters>, targetHref?: string) => {
        const merged = { ...localFilters, ...override };
        setLocalFilters(merged);
        const params: Record<string, string | number> = {
            preset: merged.preset,
            from_date: merged.from_date,
            to_date: merged.to_date,
            granularity: merged.granularity,
        };
        if (merged.supplier_id) params.supplier_id = merged.supplier_id;
        if (merged.warehouse_id) params.warehouse_id = merged.warehouse_id;
        if (merged.product_id) params.product_id = merged.product_id;
        if (merged.search) params.search = merged.search;

        router.get(targetHref ?? currentTabObj.href, params, { preserveState: true, preserveScroll: true });
    };

    const resetFilters = () => {
        applyFilters({
            preset: 'this_month',
            supplier_id: null,
            warehouse_id: null,
            product_id: null,
            search: '',
        });
    };

    const openPurchaseModal = async (id: number) => {
        setSelectedId(id);
        setDetailsOpen(true);
        setDetailsLoading(true);
        try {
            const res = await fetch(`/grocery/reports/purchases/invoices/${id}`);
            if (res.ok) setPurchaseDetails(await res.json());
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
        if (localFilters.supplier_id) q.set('supplier_id', String(localFilters.supplier_id));
        if (localFilters.warehouse_id) q.set('warehouse_id', String(localFilters.warehouse_id));
        if (localFilters.search) q.set('search', localFilters.search);
        return q.toString();
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery/dashboard' }, { title: 'Purchase Reports', href: '/grocery/reports/purchases' }]}>
            <Head title="Purchase Reports & Analytics" />

            <div className="space-y-5 p-3 sm:p-4 lg:p-6">
                {/* Page Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <Truck className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Purchase Reports & Analytics</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Analyze procurement costs, supplier performance and purchasing trends.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => applyFilters()} title="Refresh">
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" onClick={() => window.open(`/grocery/reports/purchases/preview?${buildQueryString()}`, '_blank')}>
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
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/purchases/export?format=pdf&${buildQueryString()}`, '_blank')}>
                                    <FileText className="mr-2 h-4 w-4" />
                                    Download PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/purchases/export?format=csv&${buildQueryString()}`, '_blank')}>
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
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Supplier</label>
                                <Select
                                    value={localFilters.supplier_id ? String(localFilters.supplier_id) : 'all'}
                                    onValueChange={(val) => setLocalFilters({ ...localFilters, supplier_id: val === 'all' ? null : Number(val) })}
                                >
                                    <SelectTrigger className="h-9"><SelectValue placeholder="All Suppliers" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Suppliers</SelectItem>
                                        {filterOptions.suppliers.map((s) => (
                                            <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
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
                            <div className="flex items-end gap-2">
                                <Button className="h-9 flex-1" onClick={() => applyFilters()}>
                                    <Filter className="mr-1.5 h-3.5 w-3.5" />
                                    Apply
                                </Button>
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
                {activeTab === 'overview' && overview && (
                    <div className="space-y-5">
                        <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            <MetricCard title="Net Purchase Value" value={fmtBdt(overview.kpis.net_purchase_value)} description="After discounts & returns" icon={DollarSign} variant="blue" />
                            <MetricCard title="Received Inventory Cost" value={fmtBdt(overview.kpis.received_inventory_cost)} description="Including landed expenses" icon={PackageCheck} variant="emerald" />
                            <MetricCard title="Posted Purchase Invoices" value={String(overview.kpis.posted_invoices)} description="Eligible posted invoices" icon={Receipt} variant="indigo" />
                            <MetricCard title="Purchase Discounts" value={fmtBdt(overview.kpis.purchase_discounts)} description="Recognized discounts" icon={Percent} variant="amber" />
                            <MetricCard title="Purchase Returns" value={fmtBdt(overview.kpis.purchase_returns)} description="Merchandise return adjustments" icon={RotateCcw} variant="rose" />
                            <MetricCard title="Capitalized Landed Expenses" value={fmtBdt(overview.kpis.capitalized_landed_expenses)} description="Freight & handling" icon={Layers} variant="violet" />
                        </MetricCardGrid>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Active Suppliers</div><div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.active_suppliers}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Confirmed Payments</div><div className="mt-1 text-base font-bold tabular-nums text-emerald-600">{fmtBdt(overview.secondary.confirmed_payments)}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Outstanding Payables</div><div className="mt-1 text-base font-bold tabular-nums text-rose-600">{fmtBdt(overview.secondary.outstanding_payables)}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Open Purchase Orders</div><div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.open_purchase_orders}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Pending Receiving</div><div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.pending_goods_receiving}</div></Card>
                            <Card className="rounded-xl p-3"><div className="text-xs text-muted-foreground">Return Transactions</div><div className="mt-1 text-base font-bold tabular-nums">{overview.secondary.return_count}</div></Card>
                        </div>

                        <Card className="rounded-[14px]">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-base">Recent Purchase Register</CardTitle>
                                <CardDescription>Click any purchase invoice to inspect line items and landed costs.</CardDescription>
                            </CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-left">Warehouse</th>
                                            <th className="px-3 py-2 text-right">Net Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {overview.recent_purchases.length === 0 ? (
                                            <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No posted purchases found for the selected period.</td></tr>
                                        ) : (
                                            overview.recent_purchases.map((inv: PurchaseRegisterRow) => (
                                                <tr key={inv.id} onClick={() => openPurchaseModal(inv.id)} className="cursor-pointer border-t hover:bg-muted/40">
                                                    <td className="px-3 py-2.5 font-medium text-sky-600">{inv.invoice_number}</td>
                                                    <td className="px-3 py-2.5 text-muted-foreground">{formatDate(inv.invoice_date)}</td>
                                                    <td className="px-3 py-2.5">{inv.supplier_name}</td>
                                                    <td className="px-3 py-2.5">{inv.warehouse_name}</td>
                                                    <td className="px-3 py-2.5 text-right font-medium tabular-nums">{fmtBdt(inv.net_total)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 2: PURCHASE REGISTER */}
                {activeTab === 'register' && register && (
                    <Card className="rounded-[14px]">
                        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <CardTitle className="text-base">Purchase Register</CardTitle>
                                <CardDescription>Showing {register.from ?? 0}–{register.to ?? 0} of {register.total} invoices</CardDescription>
                            </div>
                            <div className="relative">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search invoice..."
                                    className="h-9 w-64 pl-8"
                                    value={localFilters.search}
                                    onChange={(e) => setLocalFilters({ ...localFilters, search: e.target.value })}
                                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="overflow-x-auto rounded-xl border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2.5 text-left">Invoice</th>
                                            <th className="px-3 py-2.5 text-left">Date</th>
                                            <th className="px-3 py-2.5 text-left">Supplier</th>
                                            <th className="px-3 py-2.5 text-left">Warehouse</th>
                                            <th className="px-3 py-2.5 text-right">Items</th>
                                            {canViewCost && <th className="px-3 py-2.5 text-right">Gross</th>}
                                            {canViewCost && <th className="px-3 py-2.5 text-right">Discount</th>}
                                            {canViewCost && <th className="px-3 py-2.5 text-right">Landed</th>}
                                            {canViewCost && <th className="px-3 py-2.5 text-right">Net Total</th>}
                                            <th className="px-3 py-2.5 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {register.data.map((row) => (
                                            <tr
                                                key={row.id}
                                                onClick={() => openPurchaseModal(row.id)}
                                                className={`cursor-pointer border-t hover:bg-muted/40 ${selectedId === row.id ? 'border-l-4 border-l-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20' : ''}`}
                                            >
                                                <td className="px-3 py-2.5 font-medium text-sky-600">{row.invoice_number}</td>
                                                <td className="px-3 py-2.5 text-muted-foreground">{formatDate(row.invoice_date)}</td>
                                                <td className="px-3 py-2.5">{row.supplier_name}</td>
                                                <td className="px-3 py-2.5">{row.warehouse_name}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">{row.item_count}</td>
                                                {canViewCost && <td className="px-3 py-2.5 text-right tabular-nums">{fmtBdt(row.gross_value)}</td>}
                                                {canViewCost && <td className="px-3 py-2.5 text-right tabular-nums text-amber-600">{fmtBdt(row.discount)}</td>}
                                                {canViewCost && <td className="px-3 py-2.5 text-right tabular-nums text-violet-600">{fmtBdt(row.landed_expenses)}</td>}
                                                {canViewCost && <td className="px-3 py-2.5 text-right font-medium tabular-nums">{fmtBdt(row.net_total)}</td>}
                                                <td className="px-3 py-2.5 text-center"><Badge variant="secondary">{row.status}</Badge></td>
                                            </tr>
                                        ))}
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

                {/* TAB 3: PERIODIC */}
                {activeTab === 'periodic' && periodic && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            {(['daily', 'weekly', 'monthly', 'quarterly', 'annual'] as const).map((g) => (
                                <Button key={g} variant={localFilters.granularity === g ? 'default' : 'outline'} size="sm" className="capitalize" onClick={() => applyFilters({ granularity: g })}>
                                    {g}
                                </Button>
                            ))}
                        </div>
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Periodic Purchase Summary ({localFilters.granularity})</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Period</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            {canViewCost && <th className="px-3 py-2 text-right">Gross Purchases</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Discounts</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Landed Expenses</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Net Purchases</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {periodic.rows.map((r: any) => (
                                            <tr key={r.period} className="border-t">
                                                <td className="px-3 py-2 font-medium">{r.period}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{r.invoice_count}</td>
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.gross_purchases)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums text-amber-600">{fmtBdt(r.discounts)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums text-violet-600">{fmtBdt(r.landed_expenses)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.net_purchases)}</td>}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 4: PRODUCT PURCHASES */}
                {activeTab === 'products' && products && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Product Purchase Report</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-left">Category</th>
                                        <th className="px-3 py-2 text-right">Suppliers</th>
                                        <th className="px-3 py-2 text-right">Purchases</th>
                                        <th className="px-3 py-2 text-right">Base Qty</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Net Value</th>}
                                        {canViewCost && <th className="px-3 py-2 text-right">Weighted Cost</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {products.data.map((p: any) => (
                                        <tr key={p.product_id} className="border-t">
                                            <td className="px-3 py-2"><div className="font-medium">{p.product_name}</div><div className="text-xs text-muted-foreground">{p.sku}</div></td>
                                            <td className="px-3 py-2">{p.category_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{p.supplier_count}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{p.purchase_count}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{p.base_qty} {p.base_unit}</td>
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(p.net_merchandise_value)}</td>}
                                            {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.weighted_cost)}/{p.base_unit}</td>}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 5: SUPPLIER ANALYSIS */}
                {activeTab === 'suppliers' && suppliers && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Supplier Performance Analysis</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Supplier</th>
                                        <th className="px-3 py-2 text-right">Invoices</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Gross Value</th>}
                                        {canViewCost && <th className="px-3 py-2 text-right">Discounts</th>}
                                        {canViewCost && <th className="px-3 py-2 text-right">Net Value</th>}
                                        <th className="px-3 py-2 text-left">Last Purchase</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {suppliers.map((s: any) => (
                                        <tr key={s.supplier_id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{s.supplier_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{s.purchase_count}</td>
                                            {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(s.gross_value)}</td>}
                                            {canViewCost && <td className="px-3 py-2 text-right tabular-nums text-amber-600">{fmtBdt(s.discounts)}</td>}
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(s.net_value)}</td>}
                                            <td className="px-3 py-2 text-muted-foreground">{s.last_purchase_date}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 6: PRICE HISTORY */}
                {activeTab === 'price-history' && priceHistory && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Purchase Price History & Cost Trends</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            {!priceHistory.authorized ? (
                                <div className="py-10 text-center text-sm text-muted-foreground">Restricted: You do not have permission to view acquisition cost history.</div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-left">Product</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Purchase Qty</th>
                                            <th className="px-3 py-2 text-right">Package Price</th>
                                            <th className="px-3 py-2 text-right">Normalized Cost</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {priceHistory.rows.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 text-muted-foreground">{r.invoice_date}</td>
                                                <td className="px-3 py-2 font-medium">{r.invoice_number}</td>
                                                <td className="px-3 py-2">{r.product_name}</td>
                                                <td className="px-3 py-2">{r.supplier_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{r.quantity} {r.purchase_unit}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.unit_purchase_price)}/{r.purchase_unit}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(r.normalized_base_unit_cost)}/{r.base_unit}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* TAB 7: LANDED COST */}
                {activeTab === 'landed-cost' && landedCost && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Landed Cost Analysis</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            {!landedCost.authorized ? (
                                <div className="py-10 text-center text-sm text-muted-foreground">Restricted: You do not have permission to view landed cost analysis.</div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Gross Merchandise</th>
                                            <th className="px-3 py-2 text-right">Discounts</th>
                                            <th className="px-3 py-2 text-right">Landed Expenses</th>
                                            <th className="px-3 py-2 text-right">Total Landed</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {landedCost.rows.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{r.invoice_number}</td>
                                                <td className="px-3 py-2 text-muted-foreground">{r.invoice_date}</td>
                                                <td className="px-3 py-2">{r.supplier_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.gross_merchandise)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-amber-600">{fmtBdt(r.discounts)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-violet-600">{fmtBdt(r.landed_expenses)}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.total_landed)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* TAB 8: ORDERS & RECEIVING */}
                {activeTab === 'receiving' && receiving && (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Purchase Orders</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">PO #</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-left">Order Date</th>
                                            <th className="px-3 py-2 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {receiving.orders.map((o: any) => (
                                            <tr key={o.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{o.order_number}</td>
                                                <td className="px-3 py-2">{o.supplier_name}</td>
                                                <td className="px-3 py-2 text-muted-foreground">{o.order_date}</td>
                                                <td className="px-3 py-2 text-center"><Badge variant="secondary">{o.receiving_status}</Badge></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Goods Receiving</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">GRN #</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-left">Receipt Date</th>
                                            <th className="px-3 py-2 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {receiving.receipts.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{r.receipt_number}</td>
                                                <td className="px-3 py-2">{r.supplier_name}</td>
                                                <td className="px-3 py-2 text-muted-foreground">{r.receipt_date}</td>
                                                <td className="px-3 py-2 text-center"><Badge variant="secondary">{r.status}</Badge></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* TAB 9: PAYMENTS & PAYABLES */}
                {activeTab === 'payments' && payments && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Supplier Payments</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            {!payments.authorized ? (
                                <div className="py-10 text-center text-sm text-muted-foreground">Restricted: You do not have permission to view supplier payments.</div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Payment #</th>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Confirmed Amount</th>
                                            <th className="px-3 py-2 text-right">Allocated</th>
                                            <th className="px-3 py-2 text-right">Advance</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {payments.rows.map((p: any) => (
                                            <tr key={p.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{p.payment_number}</td>
                                                <td className="px-3 py-2 text-muted-foreground">{p.payment_date}</td>
                                                <td className="px-3 py-2">{p.supplier_name}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(p.total_payment_amount)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.allocated_amount)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.unapplied_advance_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* TAB 10: RETURNS & DISCOUNTS */}
                {activeTab === 'returns-discounts' && returnsDiscounts && (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Purchase Returns</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Return #</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Credit</th>
                                            <th className="px-3 py-2 text-right">Refund</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {returnsDiscounts.returns.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{r.return_number}</td>
                                                <td className="px-3 py-2">{r.supplier_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(r.confirmed_credit_amount)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.refunded_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Discounted Purchases</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Invoice</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Discount</th>
                                            <th className="px-3 py-2 text-right">Net Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {returnsDiscounts.discounts.map((d: any) => (
                                            <tr key={d.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{d.invoice_number}</td>
                                                <td className="px-3 py-2">{d.supplier_name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums text-amber-600">{fmtBdt(d.discount_total)}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(d.supplier_invoice_total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>

            <PurchaseReportDetailsDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                purchase={purchaseDetails}
                loading={detailsLoading}
                canViewCost={canViewCost}
            />
        </AppLayout>
    );
}
