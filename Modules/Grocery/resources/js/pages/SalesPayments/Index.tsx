import { Head, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { Banknote, CheckCircle2, Clock, Download, Eye, Search, Smartphone, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import AppLayout from '@/layouts/app-layout';
import { SalesPaymentDetailsDialog } from '../../components/sales/SalesPaymentDetailsDialog';
import { formatBdt } from '../../components/pos/PosTypes';
import { groceryShellConfig } from '../../config/navigation';

interface Props {
    business: { id: number; name: string };
    payments: { data: any[]; current_page: number; last_page: number; per_page: number; total: number };
    stats: {
        net_received_total: string;
        cash_retained_total: string;
        electronic_retained_total: string;
        confirmed_count: number;
        pending_count: number;
        recovery_count: number;
    };
    shops: any[];
    methods: any[];
    accounts: any[];
    filters: Record<string, any>;
}

export default function SalesPaymentsIndex({ business, payments, stats, shops, methods, accounts, filters }: Props) {
    const [search, setSearch] = useState(String(filters.search ?? ''));
    const [shopFilter, setShopFilter] = useState(String(filters.shop_id ?? 'all'));
    const [methodFilter, setMethodFilter] = useState(String(filters.payment_method_id ?? 'all'));
    const [accountFilter, setAccountFilter] = useState(String(filters.financial_account_id ?? 'all'));
    const [postingFilter, setPostingFilter] = useState(String(filters.posting_status ?? 'all'));
    const [dateFrom, setDateFrom] = useState(String(filters.date_from ?? ''));
    const [dateTo, setDateTo] = useState(String(filters.date_to ?? ''));
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailsId, setDetailsId] = useState<number | null>(null);

    const reload = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/sales-payments',
            {
                search,
                shop_id: shopFilter,
                payment_method_id: methodFilter,
                financial_account_id: accountFilter,
                posting_status: postingFilter,
                date_from: dateFrom,
                date_to: dateTo,
                per_page: filters.per_page ?? 10,
                ...overrides,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const columns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'reference',
                header: 'Payment Ref',
                cell: ({ row }) => (
                    <div>
                        <div className="font-mono text-xs font-bold">{row.original.payment_reference}</div>
                        <div className="text-[11px] text-muted-foreground">
                            Inv: {row.original.invoice?.invoice_number || row.original.invoice?.draft_reference || '—'}
                        </div>
                    </div>
                ),
            },
            {
                id: 'date',
                header: 'Date & Time',
                cell: ({ row }) => (
                    <span className="font-mono text-[11px] text-muted-foreground">
                        {new Date(row.original.payment_date).toLocaleString()}
                    </span>
                ),
            },
            {
                id: 'customer',
                header: 'Customer',
                cell: ({ row }) => (
                    <div>
                        <div className="text-xs font-medium">{row.original.customer?.name ?? 'Walk-in Customer'}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{row.original.customer?.primary_phone || '—'}</div>
                    </div>
                ),
            },
            {
                id: 'methods',
                header: 'Methods / Accounts',
                cell: ({ row }) => (
                    <div className="space-y-0.5 text-[11px]">
                        {(row.original.tenders ?? []).map((t: any) => (
                            <div key={t.id}>
                                <strong>{t.method_name_snapshot}</strong> → {t.account_name_snapshot}
                                {t.external_reference ? ` (${t.external_reference})` : ''}
                            </div>
                        ))}
                    </div>
                ),
            },
            {
                id: 'amounts',
                header: () => <div className="text-right">Net Retained</div>,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs tabular-nums">
                        <div className="font-bold">{formatBdt(row.original.net_total_retained)}</div>
                        {Number(row.original.cash_change_amount) > 0 && (
                            <div className="text-[10px] text-amber-600">Chg: {formatBdt(row.original.cash_change_amount)}</div>
                        )}
                    </div>
                ),
            },
            {
                id: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <div className="flex flex-col gap-1">
                        <Badge variant="outline" className="w-fit text-[10px] capitalize">
                            {String(row.original.posting_status).replace('_', ' ')}
                        </Badge>
                    </div>
                ),
            },
            {
                id: 'actions',
                header: () => <div className="text-right">Action</div>,
                cell: ({ row }) => (
                    <div className="text-right">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 px-2 text-xs"
                            onClick={() => {
                                setActiveRowId(row.original.id);
                                setDetailsId(row.original.id);
                            }}
                        >
                            <Eye className="h-3.5 w-3.5" /> View
                        </Button>
                    </div>
                ),
            },
        ],
        [],
    );

    const exportHref = `/grocery/sales-payments/export?search=${encodeURIComponent(search)}&shop_id=${encodeURIComponent(shopFilter)}&payment_method_id=${encodeURIComponent(methodFilter)}&posting_status=${encodeURIComponent(postingFilter)}`;

    return (
        <AppLayout
            shellConfig={groceryShellConfig}
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Sales Payments', href: '/grocery/sales-payments' },
            ]}
        >
            <Head title="Sales Payments" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Sales Payments &amp; Receipts</h1>
                        <p className="text-sm text-muted-foreground">
                            Audit POS tenders, cash change, electronic references, and receiving account postings for {business.name}.
                        </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" asChild>
                        <a href={exportHref}>
                            <Download className="mr-1.5 h-4 w-4" /> Export CSV
                        </a>
                    </Button>
                </div>

                <MetricCardGrid columns={4}>
                    <MetricCard title="Net Money Received" value={formatBdt(stats.net_received_total)} icon={Wallet} variant="emerald" />
                    <MetricCard title="Cash Retained" value={formatBdt(stats.cash_retained_total)} icon={Banknote} variant="indigo" />
                    <MetricCard title="Mobile / Bank / Card" value={formatBdt(stats.electronic_retained_total)} icon={Smartphone} variant="violet" />
                    <MetricCard
                        title="Confirmed / Recovery"
                        value={`${stats.confirmed_count} / ${stats.recovery_count}`}
                        subtitle={`${stats.pending_count} pending`}
                        icon={stats.recovery_count > 0 ? Clock : CheckCircle2}
                        variant={stats.recovery_count > 0 ? 'amber' : 'teal'}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border bg-card p-3.5">
                    <div className="relative min-w-[200px] flex-1">
                        <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && reload({ page: 1 })}
                            placeholder="Search PAY ref, INV ref, customer, phone, trx ID..."
                            className="h-9 pl-9 text-xs"
                        />
                    </div>
                    <select value={shopFilter} onChange={(e) => { setShopFilter(e.target.value); reload({ shop_id: e.target.value, page: 1 }); }} className="h-9 rounded-md border border-input bg-background px-2 text-xs">
                        <option value="all">All Shops</option>
                        {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <select value={methodFilter} onChange={(e) => { setMethodFilter(e.target.value); reload({ payment_method_id: e.target.value, page: 1 }); }} className="h-9 rounded-md border border-input bg-background px-2 text-xs">
                        <option value="all">All Methods</option>
                        {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                    <select value={accountFilter} onChange={(e) => { setAccountFilter(e.target.value); reload({ financial_account_id: e.target.value, page: 1 }); }} className="h-9 rounded-md border border-input bg-background px-2 text-xs">
                        <option value="all">All Accounts</option>
                        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                    <select value={postingFilter} onChange={(e) => { setPostingFilter(e.target.value); reload({ posting_status: e.target.value, page: 1 }); }} className="h-9 rounded-md border border-input bg-background px-2 text-xs">
                        <option value="all">All Statuses</option>
                        <option value="posted">Posted</option>
                        <option value="recovery_needed">Recovery Needed</option>
                    </select>
                    <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 w-36 text-xs" />
                    <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 w-36 text-xs" />
                    <Button type="button" size="sm" onClick={() => reload({ page: 1 })}>Apply</Button>
                </div>

                <DataTable
                    tableId="grocery-sales-payments"
                    columns={columns}
                    data={payments.data}
                    getRowId={(r) => String(r.id)}
                    activeRowId={activeRowId ? String(activeRowId) : null}
                    serverPagination={{
                        currentPage: payments.current_page,
                        lastPage: payments.last_page,
                        perPage: payments.per_page,
                        total: payments.total,
                        onPageChange: (page) => reload({ page }),
                        onPerPageChange: (per_page) => reload({ per_page, page: 1 }),
                    }}
                />
            </div>

            <SalesPaymentDetailsDialog
                open={Boolean(detailsId)}
                onOpenChange={(o) => !o && setDetailsId(null)}
                paymentId={detailsId}
            />
        </AppLayout>
    );
}
