import { Head, Link, router, useForm } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    ChevronDown,
    ChevronUp,
    Coins,
    Download,
    Eye,
    FileText,
    Hash,
    Pencil,
    Plus,
    Receipt,
    RotateCcw,
    Search,
    ShieldAlert,
    Tag,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '../../components/pos/PosTypes';
import { SalesInvoiceDetailsDialog } from '../../components/sales/SalesInvoiceDetailsDialog';
import { SalesInvoicePreviewDialog, type PreviewInvoiceData } from '../../components/sales/SalesInvoicePreviewDialog';

interface SaleInvoiceRow {
    id: number;
    draft_reference: string;
    invoice_number: string | null;
    invoice_date: string;
    pricing_mode: string;
    gross_subtotal: string;
    product_discount_total: string;
    invoice_discount_amount: string;
    total_tax: string;
    final_total: string;
    paid_amount: string;
    due_amount: string;
    returned_total_amount: string;
    document_status: string;
    payment_status: string;
    return_status: string;
    lines_count: number;
    shop?: { id: number; name: string; code: string } | null;
    warehouse?: { id: number; name: string } | null;
    customer?: { id: number; customer_code: string; name: string; primary_phone?: string | null; is_walk_in: boolean } | null;
    cashier?: { id: number; name: string } | null;
    settlement_snapshot?: { advance_applied_to_invoice: string; payment_allocated_to_invoice: string } | null;
}

interface Props {
    business: { id: number; name: string };
    invoices: {
        data: SaleInvoiceRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number | null;
        to: number | null;
    };
    stats: {
        posted_count: number;
        posted_sales_total: string;
        net_sales_after_returns: string;
        money_received_on_sales: string;
        advance_applied_total: string;
        outstanding_dues: string;
        total_discounts: string;
        total_tax: string;
        returned_total: string;
        total_drafts: number;
        validated_drafts: number;
        cancelled_drafts: number;
        draft_value: string;
    };
    shops: { id: number; name: string; code: string }[];
    warehouses: { id: number; name: string; code: string }[];
    paymentMethods: { id: number; name: string; code: string }[];
    customerGroups: { id: number; name: string }[];
    numberingSettings: {
        draft_prefix: string;
        invoice_prefix: string;
        include_shop_code: boolean;
        include_year: boolean;
        sequence_padding: number;
        scope: 'business' | 'shop';
        reset_yearly: boolean;
    };
    filters: Record<string, any>;
    can: { manage_numbering: boolean; cancel_draft: boolean; view_cost?: boolean };
}

const DOC_STATUS_BADGE: Record<string, string> = {
    draft: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    validated_draft: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    posted: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    cancelled_draft: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

const PAY_STATUS_BADGE: Record<string, string> = {
    paid: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    partially_paid: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    unpaid: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

const TABS = [
    { id: 'all', label: 'All Invoices' },
    { id: 'posted', label: 'Posted' },
    { id: 'drafts', label: 'Drafts' },
    { id: 'paid', label: 'Paid' },
    { id: 'partially_paid', label: 'Partially Paid' },
    { id: 'due', label: 'Due' },
    { id: 'returned', label: 'Returned' },
    { id: 'cancelled', label: 'Cancelled Drafts' },
];

export default function SalesInvoicesIndex({
    business,
    invoices,
    stats,
    shops,
    warehouses,
    paymentMethods,
    customerGroups,
    numberingSettings,
    filters,
    can,
}: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [tab, setTab] = useState(filters.tab ?? 'all');
    const [datePreset, setDatePreset] = useState(filters.date_preset ?? 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
    const [dateTo, setDateTo] = useState(filters.date_to ?? '');
    const [shopFilter, setShopFilter] = useState(filters.shop_id ?? 'all');
    const [warehouseFilter, setWarehouseFilter] = useState(filters.warehouse_id ?? 'all');
    const [paymentStatusFilter, setPaymentStatusFilter] = useState(filters.payment_status ?? 'all');
    const [returnStatusFilter, setReturnStatusFilter] = useState(filters.return_status ?? 'all');
    const [paymentMethodFilter, setPaymentMethodFilter] = useState(filters.payment_method_id ?? 'all');
    const [customerGroupFilter, setCustomerGroupFilter] = useState(filters.customer_group_id ?? 'all');
    const [pricingFilter, setPricingFilter] = useState(filters.pricing_mode ?? 'all');
    const [perPage, setPerPage] = useState(filters.per_page ?? 10);

    const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
    const [secondaryKpisOpen, setSecondaryKpisOpen] = useState(false);
    const [activeInvoiceId, setActiveInvoiceId] = useState<number | null>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [previewInvoice, setPreviewInvoice] = useState<PreviewInvoiceData | null>(null);
    const [numberingOpen, setNumberingOpen] = useState(false);

    const numberingForm = useForm({ ...numberingSettings });

    const reload = (overrides: Record<string, any> = {}) => {
        const nextTab = overrides.tab ?? tab;
        const nextPreset = overrides.date_preset ?? datePreset;
        const params: Record<string, any> = {
            search: (overrides.search ?? search) || undefined,
            tab: nextTab !== 'all' ? nextTab : undefined,
            date_preset: nextPreset !== 'all' ? nextPreset : undefined,
            date_from: (overrides.date_from ?? dateFrom) || undefined,
            date_to: (overrides.date_to ?? dateTo) || undefined,
            shop_id: (overrides.shop_id ?? shopFilter) !== 'all' ? (overrides.shop_id ?? shopFilter) : undefined,
            warehouse_id: (overrides.warehouse_id ?? warehouseFilter) !== 'all' ? (overrides.warehouse_id ?? warehouseFilter) : undefined,
            payment_status: (overrides.payment_status ?? paymentStatusFilter) !== 'all' ? (overrides.payment_status ?? paymentStatusFilter) : undefined,
            return_status: (overrides.return_status ?? returnStatusFilter) !== 'all' ? (overrides.return_status ?? returnStatusFilter) : undefined,
            payment_method_id: (overrides.payment_method_id ?? paymentMethodFilter) !== 'all' ? (overrides.payment_method_id ?? paymentMethodFilter) : undefined,
            customer_group_id: (overrides.customer_group_id ?? customerGroupFilter) !== 'all' ? (overrides.customer_group_id ?? customerGroupFilter) : undefined,
            pricing_mode: (overrides.pricing_mode ?? pricingFilter) !== 'all' ? (overrides.pricing_mode ?? pricingFilter) : undefined,
            per_page: overrides.per_page ?? perPage,
            page: overrides.page ?? 1,
        };
        router.get('/grocery/sales-invoices', params, { preserveState: true, preserveScroll: true, replace: true });
    };

    const columns = useMemo<ColumnDef<SaleInvoiceRow>[]>(
        () => [
            {
                id: 'reference',
                header: 'Invoice / Date',
                cell: ({ row }) => {
                    const inv = row.original;
                    return (
                        <div>
                            <div className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
                                {inv.invoice_number || inv.draft_reference}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                                {new Date(inv.invoice_date).toLocaleString()}
                            </div>
                        </div>
                    );
                },
            },
            {
                id: 'customer',
                header: 'Customer',
                cell: ({ row }) => {
                    const c = row.original.customer;
                    return (
                        <div>
                            <div className="font-medium text-foreground">{c?.name || 'Walk-in Customer'}</div>
                            <div className="text-[11px] text-muted-foreground">
                                {c?.customer_code || 'WALK-IN'}
                                {c?.primary_phone ? ` · ${c.primary_phone}` : ''}
                            </div>
                        </div>
                    );
                },
            },
            {
                id: 'shop',
                header: 'Shop & Cashier',
                cell: ({ row }) => (
                    <div className="text-xs">
                        <div>{row.original.shop?.name ?? '—'}</div>
                        <div className="text-[11px] text-muted-foreground">
                            {row.original.cashier?.name ?? '—'} · {row.original.lines_count} lines
                        </div>
                    </div>
                ),
            },
            {
                id: 'statuses',
                header: 'Document / Payment / Return',
                cell: ({ row }) => {
                    const inv = row.original;
                    return (
                        <div className="flex flex-wrap gap-1">
                            <Badge variant="outline" className={DOC_STATUS_BADGE[inv.document_status] ?? ''}>
                                {inv.document_status.replace(/_/g, ' ')}
                            </Badge>
                            {inv.document_status === 'posted' && (
                                <Badge variant="outline" className={PAY_STATUS_BADGE[inv.payment_status] ?? ''}>
                                    {inv.payment_status.replace(/_/g, ' ')}
                                </Badge>
                            )}
                            {inv.return_status && inv.return_status !== 'none' && (
                                <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                                    {inv.return_status.replace(/_/g, ' ')}
                                </Badge>
                            )}
                        </div>
                    );
                },
            },
            {
                id: 'totals',
                header: () => <div className="text-right">Invoice Total</div>,
                cell: ({ row }) => {
                    const inv = row.original;
                    const disc = Number(inv.product_discount_total) + Number(inv.invoice_discount_amount);
                    return (
                        <div className="text-right font-mono tabular-nums">
                            <div className="font-bold text-foreground">{formatBdt(inv.final_total)}</div>
                            <div className="text-[10px] text-muted-foreground">
                                Disc -{formatBdt(disc)} · Tax {formatBdt(inv.total_tax)}
                            </div>
                        </div>
                    );
                },
            },
            {
                id: 'settlement',
                header: () => <div className="text-right">Paid / Due / Ret.</div>,
                cell: ({ row }) => {
                    const inv = row.original;
                    if (inv.document_status !== 'posted') {
                        return <div className="text-right text-[11px] text-muted-foreground">Draft</div>;
                    }
                    return (
                        <div className="text-right font-mono text-[11px] tabular-nums">
                            <div className="text-emerald-700 dark:text-emerald-400">Paid: {formatBdt(inv.paid_amount)}</div>
                            {Number(inv.due_amount) > 0 && (
                                <div className="font-semibold text-rose-600 dark:text-rose-400">Due: {formatBdt(inv.due_amount)}</div>
                            )}
                            {Number(inv.returned_total_amount) > 0 && (
                                <div className="text-amber-700 dark:text-amber-300">Ret: {formatBdt(inv.returned_total_amount)}</div>
                            )}
                        </div>
                    );
                },
            },
            {
                id: 'actions',
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const inv = row.original;
                    const isDraft = inv.document_status === 'draft' || inv.document_status === 'validated_draft';
                    const canReturn = inv.document_status === 'posted' && inv.return_status !== 'fully_returned';
                    return (
                        <div className="flex justify-end gap-1">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1"
                                onClick={() => {
                                    setActiveInvoiceId(inv.id);
                                    setDetailsOpen(true);
                                }}
                            >
                                <Eye className="h-3.5 w-3.5" /> View
                            </Button>
                            {isDraft && (
                                <Button type="button" size="sm" variant="outline" className="h-8 gap-1" asChild>
                                    <Link href={`/grocery/pos?draft_invoice_id=${inv.id}`}>
                                        <Pencil className="h-3.5 w-3.5" /> Edit
                                    </Link>
                                </Button>
                            )}
                            {canReturn && (
                                <Button type="button" size="sm" variant="outline" className="h-8 gap-1" asChild>
                                    <Link href={`/grocery/sales-returns/create?sale_invoice_id=${inv.id}`}>
                                        <RotateCcw className="h-3.5 w-3.5" /> Return
                                    </Link>
                                </Button>
                            )}
                        </div>
                    );
                },
            },
        ],
        [],
    );

    const exportHref = `/grocery/sales-invoices/export?search=${encodeURIComponent(search)}&tab=${encodeURIComponent(tab)}&date_preset=${encodeURIComponent(datePreset)}&shop_id=${encodeURIComponent(shopFilter)}`;

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Sales Invoices', href: '/grocery/sales-invoices' },
            ]}
        >
            <Head title="Sales Invoices" />

            <div className="space-y-4 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Sales Invoices</h1>
                        <p className="text-sm text-muted-foreground">
                            Manage posted sales, draft invoices, payments, customer dues and sales returns for {business.name}.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {can.manage_numbering && (
                            <Button type="button" variant="outline" size="sm" onClick={() => setNumberingOpen(true)} className="gap-1.5">
                                <Hash className="h-4 w-4" /> Numbering
                            </Button>
                        )}
                        <Button type="button" variant="outline" size="sm" asChild>
                            <a href={exportHref}>
                                <Download className="mr-1.5 h-4 w-4" /> Export CSV
                            </a>
                        </Button>
                        <Button type="button" size="sm" asChild className="bg-emerald-600 text-white hover:bg-emerald-700">
                            <Link href="/grocery/pos">
                                <Plus className="mr-1.5 h-4 w-4" /> New Sales Invoice
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Primary Colorful UI011 KPI Cards */}
                <MetricCardGrid columns={4}>
                    <MetricCard
                        title="Total Posted Sales"
                        value={formatBdt(stats.posted_sales_total)}
                        subtitle={`Net after returns: ${formatBdt(stats.net_sales_after_returns)}`}
                        icon={Coins}
                        color="emerald"
                        index={0}
                    />
                    <MetricCard
                        title="Posted Invoices"
                        value={stats.posted_count}
                        subtitle={`${stats.total_drafts} open draft(s)`}
                        icon={FileText}
                        color="indigo"
                        index={1}
                    />
                    <MetricCard
                        title="Money Received on Sales"
                        value={formatBdt(stats.money_received_on_sales)}
                        subtitle={`Advance applied: ${formatBdt(stats.advance_applied_total)}`}
                        icon={Wallet}
                        color="blue"
                        index={2}
                    />
                    <MetricCard
                        title="Outstanding Dues"
                        value={formatBdt(stats.outstanding_dues)}
                        subtitle="Unpaid posted invoice balance"
                        icon={ShieldAlert}
                        color="rose"
                        index={3}
                    />
                </MetricCardGrid>

                {/* Expandable Secondary Metrics */}
                <div>
                    <button
                        type="button"
                        onClick={() => setSecondaryKpisOpen((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                        {secondaryKpisOpen ? 'Hide Secondary Metrics' : 'Show Discounts, Tax, Returns & Draft Totals'}
                        {secondaryKpisOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                    {secondaryKpisOpen && (
                        <div className="mt-2.5">
                            <MetricCardGrid columns={4}>
                                <MetricCard title="Total Discounts" value={formatBdt(stats.total_discounts)} subtitle="Product + invoice discounts" icon={Tag} color="violet" variant="compact" index={0} />
                                <MetricCard title="Total VAT / Tax" value={formatBdt(stats.total_tax)} subtitle="Included + additional tax" icon={Receipt} color="teal" variant="compact" index={1} />
                                <MetricCard title="Sales Returns" value={formatBdt(stats.returned_total)} subtitle="Posted return entitlement" icon={RotateCcw} color="amber" variant="compact" index={2} />
                                <MetricCard title="Draft Advisory Value" value={formatBdt(stats.draft_value)} subtitle={`${stats.cancelled_drafts} cancelled drafts`} icon={FileText} color="slate" variant="compact" index={3} />
                            </MetricCardGrid>
                        </div>
                    )}
                </div>

                {/* Quick Status Segment Tabs */}
                <div className="flex flex-wrap gap-1.5">
                    {TABS.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                setTab(t.id);
                                reload({ tab: t.id, page: 1 });
                            }}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                tab === t.id
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* Filter Bar */}
                <div className="space-y-2.5 rounded-xl border bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative min-w-[240px] flex-1">
                            <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') reload({ page: 1 });
                                }}
                                placeholder="Search Invoice #, Barcode, Customer Name/Phone, SKU, Payment Ref..."
                                className="h-9 pl-8 text-xs"
                            />
                        </div>
                        <select
                            value={datePreset}
                            onChange={(e) => {
                                setDatePreset(e.target.value);
                                if (e.target.value !== 'custom') reload({ date_preset: e.target.value, page: 1 });
                            }}
                            className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                        >
                            <option value="all">All Time</option>
                            <option value="today">Today</option>
                            <option value="yesterday">Yesterday</option>
                            <option value="this_week">This Week</option>
                            <option value="this_month">This Month</option>
                            <option value="last_month">Last Month</option>
                            <option value="custom">Custom Range</option>
                        </select>
                        <select
                            value={shopFilter}
                            onChange={(e) => {
                                setShopFilter(e.target.value);
                                reload({ shop_id: e.target.value, page: 1 });
                            }}
                            className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                        >
                            <option value="all">All Shops</option>
                            {shops.map((s) => (
                                <option key={s.id} value={String(s.id)}>{s.name}</option>
                            ))}
                        </select>
                        <Button type="button" size="sm" variant="outline" onClick={() => setMoreFiltersOpen((v) => !v)}>
                            {moreFiltersOpen ? 'Less Filters' : 'More Filters'}
                        </Button>
                        <Button type="button" size="sm" onClick={() => reload({ page: 1 })}>
                            Apply
                        </Button>
                    </div>

                    {(datePreset === 'custom' || moreFiltersOpen) && (
                        <div className="grid grid-cols-2 gap-2 border-t pt-2.5 sm:grid-cols-6">
                            {datePreset === 'custom' && (
                                <>
                                    <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 text-xs" />
                                    <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 text-xs" />
                                </>
                            )}
                            <select value={warehouseFilter} onChange={(e) => setWarehouseFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                                <option value="all">All Warehouses</option>
                                {warehouses.map((w) => <option key={w.id} value={String(w.id)}>{w.name}</option>)}
                            </select>
                            <select value={paymentStatusFilter} onChange={(e) => setPaymentStatusFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                                <option value="all">All Payment Status</option>
                                <option value="paid">Paid</option>
                                <option value="partially_paid">Partially Paid</option>
                                <option value="unpaid">Unpaid</option>
                            </select>
                            <select value={returnStatusFilter} onChange={(e) => setReturnStatusFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                                <option value="all">All Return Status</option>
                                <option value="none">No Return</option>
                                <option value="partially_returned">Partially Returned</option>
                                <option value="fully_returned">Fully Returned</option>
                            </select>
                            <select value={paymentMethodFilter} onChange={(e) => setPaymentMethodFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                                <option value="all">All Payment Methods</option>
                                {paymentMethods.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
                            </select>
                            <select value={customerGroupFilter} onChange={(e) => setCustomerGroupFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                                <option value="all">All Customer Groups</option>
                                {customerGroups.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
                            </select>
                            <select value={pricingFilter} onChange={(e) => setPricingFilter(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
                                <option value="all">All Pricing Tiers</option>
                                <option value="automatic">Automatic</option>
                                <option value="retail">Retail</option>
                                <option value="wholesale">Wholesale</option>
                            </select>
                        </div>
                    )}
                </div>

                {/* Single Authoritative Server-Paginated TanStack DataTable */}
                <DataTable
                    tableId="grocery-sales-invoices"
                    columns={columns}
                    data={invoices.data}
                    getRowId={(r: SaleInvoiceRow) => String(r.id)}
                    activeRowId={activeInvoiceId ? String(activeInvoiceId) : null}
                    manualPagination={true}
                    paginationMeta={invoices}
                    onPageChange={(page: number) => reload({ page })}
                    onPerPageChange={(nextPerPage: number) => {
                        setPerPage(nextPerPage);
                        reload({ per_page: nextPerPage, page: 1 });
                    }}
                />
            </div>

            <SalesInvoiceDetailsDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                invoiceId={activeInvoiceId}
                onPreview={(data) => setPreviewInvoice(data)}
                onMutated={() => reload({ page: invoices.current_page })}
            />

            <SalesInvoicePreviewDialog
                open={Boolean(previewInvoice)}
                onOpenChange={(open) => {
                    if (!open) setPreviewInvoice(null);
                }}
                invoice={previewInvoice}
            />

            <FinancialWorkspaceDialog
                open={numberingOpen}
                onOpenChange={setNumberingOpen}
                title="Sales Invoice Numbering Settings"
                subtitle="Configure draft and final invoice prefixes, shop code inclusion, and sequence padding."
                icon={<Hash className="h-5 w-5 text-primary" />}
                isSubmitting={numberingForm.processing}
                footer={
                    <div className="flex w-full justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setNumberingOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={numberingForm.processing}
                            onClick={() =>
                                numberingForm.post('/grocery/sales-invoices/numbering-settings', {
                                    onSuccess: () => setNumberingOpen(false),
                                })
                            }
                        >
                            Save Numbering Settings
                        </Button>
                    </div>
                }
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label>Draft Prefix</Label>
                        <Input value={numberingForm.data.draft_prefix} onChange={(e) => numberingForm.setData('draft_prefix', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Final Invoice Prefix</Label>
                        <Input value={numberingForm.data.invoice_prefix} onChange={(e) => numberingForm.setData('invoice_prefix', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Zero Padding (4–10)</Label>
                        <Input
                            type="number"
                            min={4}
                            max={10}
                            value={numberingForm.data.sequence_padding}
                            onChange={(e) => numberingForm.setData('sequence_padding', Number(e.target.value))}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Numbering Scope</Label>
                        <select
                            value={numberingForm.data.scope}
                            onChange={(e) => numberingForm.setData('scope', e.target.value as 'business' | 'shop')}
                            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                            <option value="business">Business-wide</option>
                            <option value="shop">Per Shop</option>
                        </select>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={numberingForm.data.include_shop_code}
                            onChange={(e) => numberingForm.setData('include_shop_code', e.target.checked)}
                        />
                        Include Shop Code
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={numberingForm.data.include_year}
                            onChange={(e) => numberingForm.setData('include_year', e.target.checked)}
                        />
                        Include Year
                    </label>
                </div>
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
