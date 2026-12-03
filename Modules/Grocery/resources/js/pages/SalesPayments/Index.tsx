import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    ArrowLeftRight,
    Banknote,
    BarChart3,
    CheckCircle2,
    CreditCard,
    Download,
    Eye,
    Printer,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    Wallet,
} from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatBdt } from '../../components/pos/PosTypes';

interface TenderRow {
    id: number;
    method_type_snapshot: string;
    method_name_snapshot: string;
    account_name_snapshot?: string | null;
    tendered_amount: string | number;
    cash_change_amount: string | number;
    net_retained_amount: string | number;
    external_reference?: string | null;
    confirmation_status: string;
}

interface PaymentRow {
    id: number;
    payment_ref: string;
    payment_date: string;
    total_tendered: string | number;
    cash_change_returned: string | number;
    net_total_retained: string | number;
    net_cash_retained: string | number;
    net_electronic_retained: string | number;
    applied_to_current_invoice: string | number;
    applied_to_previous_due: string | number;
    new_advance_created: string | number;
    refund_amount?: number;
    posting_status: string;
    confirmation_status: string;
    shop?: { id: number; name: string; code?: string } | null;
    invoice?: { id: number; draft_reference?: string; invoice_number?: string; final_total?: string | number } | null;
    customer?: { id: number; customer_code?: string; name: string; primary_phone?: string; is_walk_in?: boolean } | null;
    operator?: { id: number; name: string } | null;
    tenders?: TenderRow[];
}

interface Props {
    business: { id: number; name: string };
    payments: {
        data: PaymentRow[];
        current_page: number;
        last_page: number;
        total: number;
    };
    stats: {
        net_received_total: string;
        cash_retained_total: string;
        electronic_retained_total: string;
        confirmed_refunds_total: string;
        net_payment_cash_flow: string;
        confirmed_count: number;
        pending_count: number;
        recovery_count: number;
    };
    method_breakdown: Array<{
        method_name: string;
        method_type: string;
        tx_count: number;
        total_amount: string | number;
    }>;
    shops: Array<{ id: number; name: string; code?: string }>;
    methods: Array<{ id: number; name: string; method_type: string }>;
    accounts: Array<{ id: number; name: string; account_type: string }>;
    filters: Record<string, string>;
}

interface ReconciliationResult {
    checked_count: number;
    matched_count: number;
    missing_posting_count: number;
    discrepancy_count: number;
    recovery_count: number;
    last_checked_at: string;
}

export default function SalesPaymentsIndex({
    payments,
    stats,
    method_breakdown,
    shops,
    methods,
    accounts,
    filters,
}: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [shopId, setShopId] = useState(filters.shop_id || 'all');
    const [methodId, setMethodId] = useState(filters.payment_method_id || 'all');
    const [accountId, setAccountId] = useState(filters.financial_account_id || 'all');
    const [postingStatus, setPostingStatus] = useState(filters.posting_status || 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');

    const [selectedRowId, setSelectedRowId] = useState<number | null>(null);
    const [detailsPayment, setDetailsPayment] = useState<PaymentRow | null>(null);
    const [detailsTab, setDetailsTab] = useState<'overview' | 'tenders' | 'allocation'>('overview');

    const [reconOpen, setReconOpen] = useState(false);
    const [reconLoading, setReconLoading] = useState(false);
    const [reconResult, setReconResult] = useState<ReconciliationResult | null>(null);

    const applyFilters = (overrides?: Record<string, string>) => {
        router.get(
            '/grocery/sales-payments',
            {
                search: overrides?.search ?? search,
                shop_id: overrides?.shop_id ?? shopId,
                payment_method_id: overrides?.payment_method_id ?? methodId,
                financial_account_id: overrides?.financial_account_id ?? accountId,
                posting_status: overrides?.posting_status ?? postingStatus,
                date_from: overrides?.date_from ?? dateFrom,
                date_to: overrides?.date_to ?? dateTo,
            },
            { preserveState: true, replace: true }
        );
    };

    const clearFilters = () => {
        setSearch('');
        setShopId('all');
        setMethodId('all');
        setAccountId('all');
        setPostingStatus('all');
        setDateFrom('');
        setDateTo('');
        router.get('/grocery/sales-payments', {}, { preserveState: true, replace: true });
    };

    const runReconciliation = async () => {
        setReconOpen(true);
        setReconLoading(true);
        try {
            const res = await fetch('/grocery/sales-payments/reconciliation', {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                setReconResult(await res.json());
            }
        } finally {
            setReconLoading(false);
        }
    };

    const totalBreakdownAmount = useMemo(
        () => Math.max(1, method_breakdown.reduce((sum, m) => sum + Number(m.total_amount || 0), 0)),
        [method_breakdown]
    );

    const columns: ColumnDef<PaymentRow>[] = [
        {
            accessorKey: 'payment_ref',
            header: 'Payment',
            cell: ({ row }) => {
                const p = row.original;
                return (
                    <div>
                        <div className="font-semibold text-foreground">{p.payment_ref}</div>
                        <div className="text-xs text-muted-foreground">
                            {p.invoice?.invoice_number || p.invoice?.draft_reference || '—'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                            {p.customer?.name || 'Walk-in Customer'}
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: 'payment_date',
            header: 'Date',
            cell: ({ row }) => <span className="text-xs">{row.original.payment_date}</span>,
        },
        {
            id: 'method',
            header: 'Method & Account',
            cell: ({ row }) => {
                const tenders = row.original.tenders || [];
                const first = tenders[0];
                return (
                    <div className="text-xs">
                        <div className="font-medium">
                            {first ? first.method_name_snapshot : '—'}
                            {tenders.length > 1 && ` (+${tenders.length - 1})`}
                        </div>
                        <div className="text-muted-foreground">{first?.account_name_snapshot || '—'}</div>
                    </div>
                );
            },
        },
        {
            accessorKey: 'net_total_retained',
            header: 'Retained',
            cell: ({ row }) => (
                <div className="text-right">
                    <div className="font-semibold">{formatBdt(Number(row.original.net_total_retained))}</div>
                    {Number(row.original.cash_change_returned) > 0 && (
                        <div className="text-[11px] text-muted-foreground">
                            Change: {formatBdt(Number(row.original.cash_change_returned))}
                        </div>
                    )}
                    {Number(row.original.refund_amount || 0) > 0 && (
                        <div className="text-[11px] font-medium text-rose-600">
                            Refund: -{formatBdt(Number(row.original.refund_amount))}
                        </div>
                    )}
                </div>
            ),
        },
        {
            accessorKey: 'posting_status',
            header: 'Status',
            cell: ({ row }) => {
                const s = row.original.posting_status;
                return (
                    <Badge
                        variant={
                            s === 'posted' ? 'default' : s === 'recovery_needed' ? 'destructive' : 'secondary'
                        }
                    >
                        {s.replace('_', ' ')}
                    </Badge>
                );
            },
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => {
                const p = row.original;
                return (
                    <div className="flex items-center gap-1">
                        <Button
                            size="icon"
                            variant="ghost"
                            title="Payment Details"
                            onClick={() => {
                                setSelectedRowId(p.id);
                                setDetailsTab('overview');
                                setDetailsPayment(p);
                            }}
                        >
                            <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                            size="icon"
                            variant="ghost"
                            title="Print Receipt"
                            onClick={() => {
                                setSelectedRowId(p.id);
                                setDetailsTab('tenders');
                                setDetailsPayment(p);
                            }}
                        >
                            <Printer className="h-4 w-4" />
                        </Button>
                    </div>
                );
            },
        },
    ];

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Sales Payments & Receipts', href: '/grocery/sales-payments' },
            ]}
        >
            <Head title="Sales Payments & Receipts" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Page Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                            <Wallet className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Sales Payments & Receipts</h1>
                            <p className="text-sm text-muted-foreground">
                                Monitor sales receipts, payment methods, customer settlements, refunds, and reconciliation.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" onClick={() => router.reload()}>
                            <RefreshCw className="mr-2 h-4 w-4" />
                            Refresh
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href="/grocery/sales-payments/reports">
                                <BarChart3 className="mr-2 h-4 w-4" />
                                Payment Reports
                            </Link>
                        </Button>
                        <Button variant="outline" onClick={runReconciliation}>
                            <ShieldCheck className="mr-2 h-4 w-4" />
                            Reconciliation
                        </Button>
                        <Button variant="outline" asChild>
                            <a href="/grocery/sales-payments/export">
                                <Download className="mr-2 h-4 w-4" />
                                Export
                            </a>
                        </Button>
                    </div>
                </div>

                {/* 6 Colorful KPI Cards (3x2) */}
                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-3">
                    <MetricCard
                        title="Confirmed Receipts"
                        value={formatBdt(Number(stats.net_received_total))}
                        description="Posted incoming sales payment amounts"
                        icon={Wallet}
                        color="indigo"
                    />
                    <MetricCard
                        title="Cash Retained"
                        value={formatBdt(Number(stats.cash_retained_total))}
                        description="Cash received after returning change"
                        icon={Banknote}
                        color="emerald"
                    />
                    <MetricCard
                        title="Non-Cash Receipts"
                        value={formatBdt(Number(stats.electronic_retained_total))}
                        description="Confirmed bank, mobile, and card receipts"
                        icon={CreditCard}
                        color="blue"
                    />
                    <MetricCard
                        title="Confirmed Refunds"
                        value={formatBdt(Number(stats.confirmed_refunds_total))}
                        description="Actual outgoing sales refunds"
                        icon={RotateCcw}
                        color="rose"
                    />
                    <MetricCard
                        title="Net Payment Cash Flow"
                        value={formatBdt(Number(stats.net_payment_cash_flow))}
                        description="Confirmed receipts less outgoing refunds"
                        icon={ArrowLeftRight}
                        color="violet"
                    />
                    <MetricCard
                        title="Pending / Recovery"
                        value={`${stats.pending_count} / ${stats.recovery_count}`}
                        description="Transactions awaiting confirmation or recovery"
                        icon={AlertTriangle}
                        color="amber"
                    />
                </MetricCardGrid>

                {/* Payment Method Breakdown */}
                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-foreground">Payment method breakdown</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Card>
                            <CardContent className="space-y-2 pt-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                                        <Banknote className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <div className="font-semibold text-sm">Cash</div>
                                        <div className="text-xs text-muted-foreground">
                                            {method_breakdown.find((m) => m.method_type === 'cash')?.tx_count ?? 0} posted receipt
                                        </div>
                                    </div>
                                </div>
                                <div className="text-xl font-bold">{formatBdt(Number(stats.cash_retained_total))}</div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                    <div
                                        className="h-full rounded-full bg-emerald-600"
                                        style={{
                                            width: `${
                                                Number(stats.net_received_total) > 0
                                                    ? Math.min(100, Math.round((Number(stats.cash_retained_total) / Number(stats.net_received_total)) * 100))
                                                    : 0
                                            }%`,
                                        }}
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardContent className="space-y-2 pt-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                                        <CreditCard className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <div className="font-semibold text-sm">Non-Cash</div>
                                        <div className="text-xs text-muted-foreground">Combined receipt amount</div>
                                    </div>
                                </div>
                                <div className="text-xl font-bold">{formatBdt(Number(stats.electronic_retained_total))}</div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                    <div
                                        className="h-full rounded-full bg-sky-600"
                                        style={{
                                            width: `${
                                                Number(stats.net_received_total) > 0
                                                    ? Math.min(100, Math.round((Number(stats.electronic_retained_total) / Number(stats.net_received_total)) * 100))
                                                    : 0
                                            }%`,
                                        }}
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Status Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {[
                        { id: 'all', label: 'All Transactions' },
                        { id: 'posted', label: 'Posted Receipts' },
                        { id: 'recovery_needed', label: 'Recovery Required' },
                        { id: 'reversed', label: 'Reversed' },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                                setPostingStatus(tab.id);
                                applyFilters({ posting_status: tab.id });
                            }}
                            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                                postingStatus === tab.id
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:bg-muted'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Search & Filters */}
                <Card>
                    <CardContent className="pt-6">
                        <div className="grid gap-3 md:grid-cols-12">
                            <div className="md:col-span-3">
                                <Input
                                    placeholder="Search PAY, INV, customer..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <div className="md:col-span-2">
                                <SearchableSelect
                                    value={shopId}
                                    onValueChange={setShopId}
                                    options={[
                                        { value: 'all', label: 'All Shops' },
                                        ...shops.map((s) => ({ value: String(s.id), label: s.name })),
                                    ]}
                                    placeholder="All Shops"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <SearchableSelect
                                    value={methodId}
                                    onValueChange={setMethodId}
                                    options={[
                                        { value: 'all', label: 'All Methods' },
                                        ...methods.map((m) => ({ value: String(m.id), label: m.name })),
                                    ]}
                                    placeholder="All Methods"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <SearchableSelect
                                    value={accountId}
                                    onValueChange={setAccountId}
                                    options={[
                                        { value: 'all', label: 'All Accounts' },
                                        ...accounts.map((a) => ({ value: String(a.id), label: a.name })),
                                    ]}
                                    placeholder="All Accounts"
                                />
                            </div>
                            <div className="flex items-center gap-2 md:col-span-3">
                                <Button onClick={() => applyFilters()}>Apply Filters</Button>
                                <Button variant="outline" onClick={clearFilters}>Clear</Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* DataTable */}
                <DataTable
                    columns={columns}
                    data={payments.data}
                    getRowId={(row) => String(row.id)}
                    activeRowId={selectedRowId ? String(selectedRowId) : undefined}
                />
            </div>

            {/* Payment Details Modal */}
            <Dialog open={!!detailsPayment} onOpenChange={(open) => !open && setDetailsPayment(null)}>
                <DialogContent className="max-h-[90dvh] max-w-4xl overflow-y-auto p-0">
                    <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-4 text-white">
                        <DialogTitle className="text-lg font-semibold text-white">
                            Payment Details — {detailsPayment?.payment_ref}
                        </DialogTitle>
                        <p className="text-xs text-indigo-100">
                            Invoice: {detailsPayment?.invoice?.invoice_number || detailsPayment?.invoice?.draft_reference || '—'} ·{' '}
                            {detailsPayment?.customer?.name || 'Walk-in Customer'} · {detailsPayment?.payment_date}
                        </p>
                    </div>

                    {detailsPayment && (
                        <div className="space-y-4 p-6">
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                <div className="rounded-xl border p-3">
                                    <div className="text-xs text-muted-foreground">Total Tendered</div>
                                    <div className="mt-1 text-lg font-bold">{formatBdt(Number(detailsPayment.total_tendered))}</div>
                                </div>
                                <div className="rounded-xl border p-3">
                                    <div className="text-xs text-muted-foreground">Cash Change</div>
                                    <div className="mt-1 text-lg font-bold text-rose-600">
                                        {formatBdt(Number(detailsPayment.cash_change_returned))}
                                    </div>
                                </div>
                                <div className="rounded-xl border p-3">
                                    <div className="text-xs text-muted-foreground">Net Money Retained</div>
                                    <div className="mt-1 text-lg font-bold text-emerald-600">
                                        {formatBdt(Number(detailsPayment.net_total_retained))}
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-2 border-b pb-2">
                                {[
                                    { id: 'overview', label: 'Overview' },
                                    { id: 'tenders', label: 'Payment Methods' },
                                    { id: 'allocation', label: 'Invoice Allocation' },
                                ].map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setDetailsTab(t.id as 'overview' | 'tenders' | 'allocation')}
                                        className={`rounded-md px-3 py-1 text-sm font-medium ${
                                            detailsTab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                                        }`}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>

                            {detailsTab === 'overview' && (
                                <div className="grid gap-2 text-sm sm:grid-cols-2">
                                    <div><span className="text-muted-foreground">Shop:</span> {detailsPayment.shop?.name || '—'}</div>
                                    <div><span className="text-muted-foreground">Cashier:</span> {detailsPayment.operator?.name || '—'}</div>
                                    <div><span className="text-muted-foreground">Posting Status:</span> {detailsPayment.posting_status}</div>
                                    <div><span className="text-muted-foreground">Confirmation:</span> {detailsPayment.confirmation_status}</div>
                                </div>
                            )}

                            {detailsTab === 'tenders' && (
                                <div className="space-y-4">
                                    {Number(detailsPayment.total_tendered) > 0 && (
                                        <div className="space-y-2 rounded-xl border p-4 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Cash tendered</span>
                                                <span className="font-medium">{formatBdt(Number(detailsPayment.total_tendered))}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Change returned</span>
                                                <span className="font-medium text-rose-600">
                                                    -{formatBdt(Number(detailsPayment.cash_change_returned))}
                                                </span>
                                            </div>
                                            <div className="flex justify-between border-t pt-2 font-semibold">
                                                <span>Net cash retained</span>
                                                <span className="text-emerald-600">{formatBdt(Number(detailsPayment.net_total_retained))}</span>
                                            </div>
                                            {(() => {
                                                const tot = Number(detailsPayment.total_tendered) || 1;
                                                const retPct = Math.round((Number(detailsPayment.net_total_retained) / tot) * 10000) / 100;
                                                const chgPct = Math.round((Number(detailsPayment.cash_change_returned) / tot) * 10000) / 100;
                                                return (
                                                    <div className="space-y-1 pt-1">
                                                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                                                            <div className="bg-emerald-600" style={{ width: `${retPct}%` }} />
                                                            <div className="bg-amber-500" style={{ width: `${chgPct}%` }} />
                                                        </div>
                                                        <div className="flex justify-between text-xs text-muted-foreground">
                                                            <span>Retained {retPct}%</span>
                                                            <span>Change {chgPct}%</span>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    )}
                                    {(detailsPayment.tenders || []).map((t) => (
                                        <div key={t.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                                            <div>
                                                <div className="font-medium">{t.method_name_snapshot}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    Account: {t.account_name_snapshot || '—'} · Ref: {t.external_reference || '—'}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-semibold">{formatBdt(Number(t.net_retained_amount))}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    Tendered: {formatBdt(Number(t.tendered_amount))}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {detailsTab === 'allocation' && (
                                <div className="grid gap-2 text-sm sm:grid-cols-3">
                                    <div className="rounded-lg border p-3">
                                        <div className="text-xs text-muted-foreground">Current Invoice</div>
                                        <div className="mt-1 font-semibold">{formatBdt(Number(detailsPayment.applied_to_current_invoice || 0))}</div>
                                    </div>
                                    <div className="rounded-lg border p-3">
                                        <div className="text-xs text-muted-foreground">Previous Due</div>
                                        <div className="mt-1 font-semibold">{formatBdt(Number(detailsPayment.applied_to_previous_due || 0))}</div>
                                    </div>
                                    <div className="rounded-lg border p-3">
                                        <div className="text-xs text-muted-foreground">New Advance</div>
                                        <div className="mt-1 font-semibold">{formatBdt(Number(detailsPayment.new_advance_created || 0))}</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter className="border-t px-6 py-4">
                        <Button variant="outline" onClick={() => setDetailsPayment(null)}>
                            Close
                        </Button>
                        {detailsPayment?.invoice?.id && (
                            <Button variant="outline" asChild>
                                <Link href={`/grocery/sales-invoices?search=${encodeURIComponent(detailsPayment.invoice.invoice_number || String(detailsPayment.invoice.id))}`}>
                                    View Invoice
                                </Link>
                            </Button>
                        )}
                        <Button
                            onClick={() => {
                                if (!detailsPayment) return;
                                const win = window.open('', '_blank', 'width=420,height=650');
                                if (!win) return;
                                const tendersHtml = (detailsPayment.tenders || [])
                                    .map(
                                        (t) =>
                                            `<div style="display:flex;justify-content:space-between;margin:4px 0;"><span>${t.method_name_snapshot}</span><span>${formatBdt(Number(t.net_retained_amount))}</span></div>`
                                    )
                                    .join('');
                                win.document.write(`<!doctype html><html><head><title>Receipt ${detailsPayment.payment_ref}</title></head><body style="font-family:sans-serif;padding:20px;max-width:360px;margin:auto;">
                                    <h2 style="text-align:center;margin:0 0 4px;">PAYMENT RECEIPT</h2>
                                    <p style="text-align:center;color:#666;font-size:12px;margin:0 0 16px;">${detailsPayment.payment_ref}</p>
                                    <hr/>
                                    <p style="font-size:12px;"><strong>Invoice:</strong> ${detailsPayment.invoice?.invoice_number || detailsPayment.invoice?.draft_reference || '—'}<br/>
                                    <strong>Customer:</strong> ${detailsPayment.customer?.name || 'Walk-in Customer'}<br/>
                                    <strong>Date:</strong> ${detailsPayment.payment_date}</p>
                                    <hr/>
                                    <div style="font-size:13px;">${tendersHtml}</div>
                                    <hr/>
                                    <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:14px;">
                                        <span>Net Retained</span><span>${formatBdt(Number(detailsPayment.net_total_retained))}</span>
                                    </div>
                                    <script>window.onload=function(){window.print();}</script>
                                </body></html>`);
                                win.document.close();
                            }}
                        >
                            <Printer className="mr-2 h-4 w-4" />
                            Print Receipt
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Reconciliation Modal */}
            <Dialog open={reconOpen} onOpenChange={setReconOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                            Payment Reconciliation Diagnostic
                        </DialogTitle>
                    </DialogHeader>
                    {reconLoading ? (
                        <p className="py-4 text-sm text-muted-foreground">Running reconciliation checks...</p>
                    ) : reconResult ? (
                        <div className="space-y-3 text-sm">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Checked Transactions</div>
                                    <div className="text-lg font-bold">{reconResult.checked_count}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Matched</div>
                                    <div className="text-lg font-bold text-emerald-600">{reconResult.matched_count}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Discrepancies</div>
                                    <div className="text-lg font-bold text-rose-600">{reconResult.discrepancy_count}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Recovery Required</div>
                                    <div className="text-lg font-bold text-amber-600">{reconResult.recovery_count}</div>
                                </div>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Last checked: {reconResult.last_checked_at}
                            </p>
                        </div>
                    ) : null}
                    <DialogFooter>
                        <Button onClick={() => setReconOpen(false)}>Close</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </GroceryLayout>
    );
}
