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
    AlertTriangle,
    Clock,
    CreditCard,
    DollarSign,
    Download,
    Eye,
    FileSpreadsheet,
    FileText,
    Filter,
    History,
    PackageCheck,
    Printer,
    Receipt,
    RefreshCw,
    RotateCcw,
    Scale,
    Search,
    Tags,
    Truck,
    Users,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';

type SupplierTab =
    | 'overview'
    | 'performance'
    | 'purchase-history'
    | 'products-prices'
    | 'delivery'
    | 'payables-aging'
    | 'payments'
    | 'advances'
    | 'returns'
    | 'reconciliation';

interface SelectOption {
    value: string;
    label: string;
}

interface Props {
    activeTab: SupplierTab;
    filters: {
        preset: string;
        from_date: string;
        to_date: string;
        supplier_id: number | null;
        warehouse_id: number | null;
        product_id: number | null;
        search: string;
    };
    selectedSupplier?: any;
    filterOptions: {
        suppliers: SelectOption[];
        warehouses: SelectOption[];
        products: SelectOption[];
    };
    canViewCost: boolean;
    lastRefreshedAt: string;
    overview?: any;
    performance?: any;
    purchaseHistory?: any;
    productsPrices?: any;
    delivery?: any;
    payablesAging?: any;
    payments?: any;
    advances?: any;
    returns?: any;
    reconciliation?: any;
}

const TABS: Array<{ key: SupplierTab; label: string; href: string; icon: any }> = [
    { key: 'overview', label: 'Overview', href: '/grocery/reports/suppliers', icon: Truck },
    { key: 'performance', label: 'Supplier Performance', href: '/grocery/reports/suppliers/performance', icon: Users },
    { key: 'purchase-history', label: 'Purchase History', href: '/grocery/reports/suppliers/purchase-history', icon: History },
    { key: 'products-prices', label: 'Product & Price Analysis', href: '/grocery/reports/suppliers/products-prices', icon: Tags },
    { key: 'delivery', label: 'Delivery Performance', href: '/grocery/reports/suppliers/delivery', icon: PackageCheck },
    { key: 'payables-aging', label: 'Payables Aging', href: '/grocery/reports/suppliers/payables-aging', icon: Clock },
    { key: 'payments', label: 'Supplier Payments', href: '/grocery/reports/suppliers/payments', icon: Receipt },
    { key: 'advances', label: 'Supplier Advances', href: '/grocery/reports/suppliers/advances', icon: Wallet },
    { key: 'returns', label: 'Supplier Returns', href: '/grocery/reports/suppliers/returns', icon: RotateCcw },
    { key: 'reconciliation', label: 'Account Reconciliation', href: '/grocery/reports/suppliers/reconciliation', icon: Scale },
];

const fmtBdt = (n: number | null | undefined) =>
    n === null || n === undefined
        ? 'Restricted'
        : `৳${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SupplierReportsIndex({
    activeTab,
    filters,
    filterOptions,
    selectedSupplier,
    canViewCost,
    lastRefreshedAt,
    overview,
    performance,
    purchaseHistory,
    productsPrices,
    delivery,
    payablesAging,
    payments,
    advances,
    returns,
    reconciliation,
}: Props) {
    const { formatDate } = useDateTime();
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
        if (merged.supplier_id) params.supplier_id = merged.supplier_id;
        if (merged.warehouse_id) params.warehouse_id = merged.warehouse_id;
        if (merged.search) params.search = merged.search;
        router.get(targetHref ?? currentTabObj.href, params, { preserveState: true, preserveScroll: true });
    };

    const resetFilters = () => {
        applyFilters({ preset: 'this_month', supplier_id: null, warehouse_id: null, search: '' });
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
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery/dashboard' }, { title: 'Supplier Reports', href: '/grocery/reports/suppliers' }]}>
            <Head title="Supplier Reports & Analytics" />

            <div className="space-y-5 p-3 sm:p-4 lg:p-6">
                {/* Page Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
                            <Truck className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Supplier Reports & Analytics</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Analyze supplier relationships, procurement costs, payments and outstanding obligations.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => applyFilters()} title="Refresh">
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" onClick={() => window.open(`/grocery/reports/suppliers/preview?${buildQueryString()}`, '_blank')}>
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
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/suppliers/export?format=pdf&${buildQueryString()}`, '_blank')}>
                                    <FileText className="mr-2 h-4 w-4" />
                                    Download PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => window.open(`/grocery/reports/suppliers/export?format=csv&${buildQueryString()}`, '_blank')}>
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
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Supplier</label>
                                <Select
                                    value={localFilters.supplier_id ? String(localFilters.supplier_id) : 'all'}
                                    onValueChange={(val) => setLocalFilters({ ...localFilters, supplier_id: val === 'all' ? null : Number(val) })}
                                >
                                    <SelectTrigger className="h-9"><SelectValue placeholder="All Suppliers" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Suppliers</SelectItem>
                                        {filterOptions.suppliers.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">Search</label>
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Name or code..."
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
                            <span>Scope: {formatDate(filters.from_date)} to {formatDate(filters.to_date)}</span>
                            <span>Last refreshed: {lastRefreshedAt}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* TAB 1: OVERVIEW */}
                {/* Individual Supplier 360° Banner */}
                {selectedSupplier && (
                    <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-600 to-teal-600 p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-semibold">{selectedSupplier.name}</span>
                                <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{selectedSupplier.supplier_code}</span>
                            </div>
                            <p className="mt-0.5 text-xs text-emerald-100">
                                Contact: {selectedSupplier.contact_person || '-'} · Mobile: {selectedSupplier.mobile || '-'} · Status: {selectedSupplier.status || 'active'}
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => router.get('/grocery/reports/suppliers', { ...localFilters, supplier_id: '' })}
                            >
                                All Suppliers
                            </Button>
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => window.open(`/grocery/reports/suppliers/preview?supplier_id=${selectedSupplier.id}`, '_blank')}
                            >
                                Print Statement
                            </Button>
                        </div>
                    </div>
                )}

                {activeTab === 'overview' && overview && (
                    <div className="space-y-5">
                        <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                            <MetricCard title="Active Suppliers" value={String(overview.kpis.active_suppliers)} description="Registered suppliers" icon={Users} variant="indigo" />
                            <MetricCard title="Net Supplier Purchases" value={fmtBdt(overview.kpis.net_supplier_purchases)} description="Recognized purchases" icon={DollarSign} variant="blue" />
                            <MetricCard title="Outstanding Payables" value={fmtBdt(overview.kpis.outstanding_payables)} description="Unpaid obligations" icon={CreditCard} variant="rose" />
                            <MetricCard title="Confirmed Payments" value={fmtBdt(overview.kpis.confirmed_payments)} description="Posted supplier payments" icon={Receipt} variant="emerald" />
                            <MetricCard title="Overdue Payables" value={fmtBdt(overview.kpis.overdue_payables)} description="Past due date" icon={AlertTriangle} variant="amber" />
                            <MetricCard title="Supplier Advances" value={fmtBdt(overview.kpis.supplier_advances)} description="Unapplied advances" icon={Wallet} variant="violet" />
                        </MetricCardGrid>

                        <Card className="rounded-[14px]">
                            <CardHeader><CardTitle className="text-base">Top Suppliers by Net Purchases</CardTitle></CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            {canViewCost && <th className="px-3 py-2 text-right">Gross</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Net Purchases</th>}
                                            <th className="px-3 py-2 text-left">Last Purchase</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {overview.top_suppliers.map((s: any) => (
                                            <tr key={s.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{s.name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{s.invoice_count}</td>
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(s.gross_purchases)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(s.net_purchases)}</td>}
                                                <td className="px-3 py-2 text-muted-foreground">{s.last_purchase_date ? formatDate(s.last_purchase_date) : '—'}</td>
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
                            <CardTitle className="text-base">Supplier Performance</CardTitle>
                            <CardDescription>Showing {performance.from ?? 0}–{performance.to ?? 0} of {performance.total} suppliers</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="overflow-x-auto rounded-xl border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Code</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Invoices</th>
                                            {canViewCost && <th className="px-3 py-2 text-right">Gross</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Discounts</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Net Purchases</th>}
                                            <th className="px-3 py-2 text-left">Last Purchase</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {performance.data.map((s: any) => (
                                            <tr key={s.id} className="border-t">
                                                <td className="px-3 py-2 text-muted-foreground">{s.supplier_code}</td>
                                                <td className="px-3 py-2 font-medium">{s.name}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{s.invoice_count}</td>
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(s.gross_purchases)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums text-amber-600">{fmtBdt(s.discounts)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(s.net_purchases)}</td>}
                                                <td className="px-3 py-2 text-muted-foreground">{s.last_purchase_date ? formatDate(s.last_purchase_date) : '—'}</td>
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
                        <CardHeader><CardTitle className="text-base">Supplier Purchase History</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Invoice</th>
                                        <th className="px-3 py-2 text-left">Date</th>
                                        <th className="px-3 py-2 text-left">Supplier</th>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        {canViewCost && <th className="px-3 py-2 text-right">Net Total</th>}
                                        <th className="px-3 py-2 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {purchaseHistory.data.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.invoice_number}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{formatDate(r.invoice_date)}</td>
                                            <td className="px-3 py-2">{r.supplier_name}</td>
                                            <td className="px-3 py-2">{r.warehouse_name}</td>
                                            {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(r.net_total)}</td>}
                                            <td className="px-3 py-2 text-center"><Badge variant="secondary">{r.status}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 4: PRODUCTS & PRICES */}
                {activeTab === 'products-prices' && productsPrices && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Product & Price Analysis</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            {!productsPrices.authorized ? (
                                <div className="py-10 text-center text-sm text-muted-foreground">Restricted: You do not have permission to view acquisition costs.</div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Date</th>
                                            <th className="px-3 py-2 text-left">Product</th>
                                            <th className="px-3 py-2 text-left">Supplier</th>
                                            <th className="px-3 py-2 text-right">Qty</th>
                                            <th className="px-3 py-2 text-right">Package Price</th>
                                            <th className="px-3 py-2 text-right">Normalized Cost</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {productsPrices.rows.map((r: any) => (
                                            <tr key={r.id} className="border-t">
                                                <td className="px-3 py-2 text-muted-foreground">{formatDate(r.invoice_date)}</td>
                                                <td className="px-3 py-2 font-medium">{r.product_name}</td>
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

                {/* TAB 5: DELIVERY PERFORMANCE */}
                {activeTab === 'delivery' && delivery && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Supplier Delivery Performance</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">PO #</th>
                                        <th className="px-3 py-2 text-left">Supplier</th>
                                        <th className="px-3 py-2 text-left">Order Date</th>
                                        <th className="px-3 py-2 text-left">Expected Delivery</th>
                                        <th className="px-3 py-2 text-center">Receiving Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {delivery.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.order_number}</td>
                                            <td className="px-3 py-2">{r.supplier_name}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{formatDate(r.order_date)}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{r.expected_delivery_date ? formatDate(r.expected_delivery_date) : '—'}</td>
                                            <td className="px-3 py-2 text-center"><Badge variant="secondary">{r.receiving_status}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 6: PAYABLES AGING */}
                {activeTab === 'payables-aging' && payablesAging && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Supplier Payables Aging</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Invoice</th>
                                        <th className="px-3 py-2 text-left">Supplier</th>
                                        <th className="px-3 py-2 text-right">Amount</th>
                                        <th className="px-3 py-2 text-left">Due Date</th>
                                        <th className="px-3 py-2 text-center">Age Band</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payablesAging.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.invoice_number}</td>
                                            <td className="px-3 py-2">{r.supplier_name}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums text-rose-600">{fmtBdt(r.amount)}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{r.due_date ? formatDate(r.due_date) : '—'}</td>
                                            <td className="px-3 py-2 text-center"><Badge variant="outline">{r.age_band}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 7: PAYMENTS */}
                {activeTab === 'payments' && payments && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Supplier Payments</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Payment #</th>
                                        <th className="px-3 py-2 text-left">Date</th>
                                        <th className="px-3 py-2 text-left">Supplier</th>
                                        <th className="px-3 py-2 text-right">Confirmed</th>
                                        <th className="px-3 py-2 text-right">Allocated</th>
                                        <th className="px-3 py-2 text-right">Advance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payments.rows.map((p: any) => (
                                        <tr key={p.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{p.payment_number}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{formatDate(p.payment_date)}</td>
                                            <td className="px-3 py-2">{p.supplier_name}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(p.total_payment_amount)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.allocated_amount)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-violet-600">{fmtBdt(p.unapplied_advance_amount)}</td>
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
                        <CardHeader><CardTitle className="text-base">Supplier Advances</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr><th className="px-3 py-2 text-left">Payment #</th><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Supplier</th><th className="px-3 py-2 text-right">Advance</th></tr>
                                </thead>
                                <tbody>
                                    {advances.rows.map((a: any) => (
                                        <tr key={a.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{a.payment_number}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{formatDate(a.payment_date)}</td>
                                            <td className="px-3 py-2">{a.supplier_name}</td>
                                            <td className="px-3 py-2 text-right font-medium tabular-nums text-violet-600">{fmtBdt(a.advance_amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* TAB 9: RETURNS */}
                {activeTab === 'returns' && returns && (
                    <Card className="rounded-[14px]">
                        <CardHeader><CardTitle className="text-base">Supplier Returns</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr><th className="px-3 py-2 text-left">Return #</th><th className="px-3 py-2 text-left">Date</th><th className="px-3 py-2 text-left">Supplier</th><th className="px-3 py-2 text-right">Credit</th><th className="px-3 py-2 text-right">Refund</th></tr>
                                </thead>
                                <tbody>
                                    {returns.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.return_number}</td>
                                            <td className="px-3 py-2 text-muted-foreground">{formatDate(r.return_date)}</td>
                                            <td className="px-3 py-2">{r.supplier_name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-rose-600">{fmtBdt(r.credit_amount)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.refunded_amount)}</td>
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
                        <CardHeader><CardTitle className="text-base">Supplier Account Reconciliation</CardTitle></CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs">
                                    <tr><th className="px-3 py-2 text-left">Supplier</th><th className="px-3 py-2 text-right">Total Invoiced</th><th className="px-3 py-2 text-right">Total Paid</th><th className="px-3 py-2 text-center">Status</th></tr>
                                </thead>
                                <tbody>
                                    {reconciliation.rows.map((r: any) => (
                                        <tr key={r.id} className="border-t">
                                            <td className="px-3 py-2 font-medium">{r.name}</td>
                                            <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(r.total_invoiced)}</td>
                                            <td className="px-3 py-2 text-right tabular-nums text-emerald-600">{fmtBdt(r.total_paid)}</td>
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
