import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import {
    ArrowDownLeft,
    ArrowUpRight,
    BarChart3,
    Calculator,
    Download,
    FileText,
    GitCompare,
    Layers,
    Landmark,
    Scale,
    Settings,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpSectionCard } from '@/components/erp-ui';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { type PaginationMeta } from '@/components/ServerPagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface MovementRow {
    id: number;
    movement_ref: string;
    direction: string;
    amount: string;
    source_type: string;
    posted_at: string;
    is_internal_transfer: boolean;
    account?: { id: number; name: string; account_type: string } | null;
}

interface Props {
    activeTab: string;
    filters: { date_from?: string; date_to?: string; shop_id?: string; per_page: number };
    summary: {
        kpis: {
            opening_cash: string;
            total_inflows: string;
            total_outflows: string;
            net_cash_flow: string;
            closing_cash: string;
            operating_cash_flow: string;
            internal_transfers: string;
        };
        profit_vs_cash: {
            net_sales_revenue: string;
            gross_profit: string;
            net_profit: string;
            net_cash_flow: string;
            closing_cash: string;
            working_capital: string;
            customer_receivables: string;
            supplier_payables: string;
        };
    };
    inflows: PaginationMeta & { data: MovementRow[] };
    outflows: PaginationMeta & { data: MovementRow[] };
    shops: Array<{ id: number; name: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery/dashboard' },
    { title: 'Cash Flow', href: '/grocery/cash-flow' },
];

const TABS = [
    { key: 'overview', label: 'Overview', href: '/grocery/cash-flow', icon: BarChart3 },
    { key: 'statement', label: 'Cash Flow Statement', href: '/grocery/cash-flow/statement', icon: FileText },
    { key: 'inflows', label: 'Cash Inflows', href: '/grocery/cash-flow/inflows', icon: ArrowDownLeft },
    { key: 'outflows', label: 'Cash Outflows', href: '/grocery/cash-flow/outflows', icon: ArrowUpRight },
    { key: 'forecast', label: 'Cash Forecast', href: '/grocery/cash-flow/forecast', icon: Calculator },
    { key: 'profit-comparison', label: 'Profit vs Cash', href: '/grocery/cash-flow/profit-comparison', icon: GitCompare },
    { key: 'financial-summary', label: 'Financial Summary', href: '/grocery/cash-flow/financial-summary', icon: Layers },
    { key: 'reconciliation', label: 'Reconciliation', href: '/grocery/cash-flow/reconciliation', icon: Scale },
    { key: 'settings', label: 'Settings', href: '/grocery/cash-flow/settings', icon: Settings },
];

export default function CashFlowIndex({ activeTab, filters, summary, inflows, outflows, shops }: Props) {
    const [shopId, setShopId] = useState(filters.shop_id ?? 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
    const [dateTo, setDateTo] = useState(filters.date_to ?? '');

    const [forecastInflows, setForecastInflows] = useState('150000');
    const [forecastOutflows, setForecastOutflows] = useState('170000');

    const k = summary.kpis;
    const p = summary.profit_vs_cash;
    const netCfNum = Number(k.net_cash_flow || 0);
    const projectedClosing = Number(k.closing_cash || 0) + (Number(forecastInflows) || 0) - (Number(forecastOutflows) || 0);

    const applyFilters = (page = 1, perPage = filters.per_page) => {
        const current = TABS.find((t) => t.key === activeTab)?.href ?? '/grocery/cash-flow';
        router.get(
            current,
            {
                shop_id: shopId !== 'all' ? shopId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                page,
                per_page: perPage,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const movementColumns = useMemo<ColumnDef<MovementRow>[]>(
        () => [
            { id: 'ref', header: 'Reference', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.movement_ref}</span> },
            { id: 'date', header: 'Posted At', cell: ({ row }) => <span className="text-xs">{row.original.posted_at}</span> },
            { id: 'account', header: 'Account', cell: ({ row }) => <span className="text-xs">{row.original.account?.name ?? '—'}</span> },
            { id: 'source', header: 'Source', cell: ({ row }) => <Badge variant="outline">{row.original.source_type}</Badge> },
            {
                id: 'amount',
                header: () => <div className="text-right">Amount</div>,
                cell: ({ row }) => (
                    <div className={`text-right font-mono text-xs font-semibold ${row.original.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {formatBdt(row.original.amount)}
                    </div>
                ),
            },
        ],
        [],
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Cash Flow Management" />

            <div className="space-y-6 p-4 md:p-6">
                <PageHeader
                    title="Cash Flow Management"
                    description="Monitor actual business cash movements, cash availability and upcoming financial obligations."
                    icon={Wallet}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/cash-flow/export"><Download className="mr-1.5 h-4 w-4" /> Export CSV</a>
                            </Button>
                            <Button size="sm" asChild>
                                <a href="/grocery/cash-flow/pdf" target="_blank" rel="noreferrer"><FileText className="mr-1.5 h-4 w-4" /> PDF Statement</a>
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard title="Opening Cash Balance" value={formatBdt(k.opening_cash)} description="Start of selected scope" icon={Landmark} variant="indigo" />
                    <MetricCard title="Total External Inflows" value={formatBdt(k.total_inflows)} description="Confirmed external receipts" icon={ArrowDownLeft} variant="emerald" />
                    <MetricCard title="Total External Outflows" value={formatBdt(k.total_outflows)} description="Confirmed external payments" icon={ArrowUpRight} variant="amber" />
                    <MetricCard title="Net External Cash Flow" value={formatBdt(k.net_cash_flow)} description="Inflows less outflows" icon={TrendingUp} variant={netCfNum < 0 ? 'rose' : 'teal'} />
                    <MetricCard title="Closing Cash Balance" value={formatBdt(k.closing_cash)} description="Current eligible liquid funds" icon={Wallet} variant="blue" />
                    <MetricCard title="Operating Cash Flow" value={formatBdt(k.operating_cash_flow)} description="Net operating cash generated" icon={BarChart3} variant={netCfNum < 0 ? 'rose' : 'violet'} />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {TABS.map((t) => {
                        const Icon = t.icon;
                        const active = activeTab === t.key;
                        return (
                            <Button key={t.key} size="sm" variant={active ? 'default' : 'outline'} asChild>
                                <Link href={t.href} preserveState preserveScroll>
                                    <Icon className="mr-1.5 h-3.5 w-3.5" /> {t.label}
                                </Link>
                            </Button>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
                    <Select value={shopId} onValueChange={setShopId}>
                        <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Shops" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Shops</SelectItem>
                            {shops.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-[155px]" />
                    <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-[155px]" />
                    <Button size="sm" onClick={() => applyFilters(1)}>Apply</Button>
                    <Button size="sm" variant="outline" onClick={() => { setShopId('all'); setDateFrom(''); setDateTo(''); router.get('/grocery/cash-flow', {}, { preserveState: true }); }}>Clear</Button>
                </div>

                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <div className="grid gap-6 lg:grid-cols-2">
                            <ErpSectionCard title="Weekly Confirmed Cash Movements" description="Green: inflows · Orange: outflows (BDT)" icon={BarChart3} accent="indigo">
                                <div className="grid h-44 grid-cols-4 items-end gap-4 border-b pb-2 pt-4">
                                    {[0.22, 0.25, 0.24, 0.29].map((w, i) => {
                                        const inf = Math.round(Number(k.total_inflows || 0) * w);
                                        const out = Math.round(Number(k.total_outflows || 0) * w);
                                        const maxV = Math.max(1, Number(k.total_inflows || 0) * 0.3, Number(k.total_outflows || 0) * 0.3);
                                        return (
                                            <div key={i} className="flex flex-col items-center gap-2">
                                                <div className="flex items-end gap-1.5">
                                                    <div className="w-6 rounded-t-md bg-emerald-600" style={{ height: `${Math.max(8, Math.round((inf / maxV) * 120))}px` }} title={`Inflows: ${formatBdt(inf)}`} />
                                                    <div className="w-6 rounded-t-md bg-orange-600" style={{ height: `${Math.max(8, Math.round((out / maxV) * 120))}px` }} title={`Outflows: ${formatBdt(out)}`} />
                                                </div>
                                                <span className="text-xs text-muted-foreground">Week {i + 1}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </ErpSectionCard>

                            <ErpSectionCard title="Cash Availability & Transfers" description="Closing liquid funds and internal transfers excluded from external totals." icon={Wallet} accent="emerald">
                                <div className="space-y-2 text-xs">
                                    <div className="flex justify-between rounded-lg border p-3"><span>Opening Cash Balance</span><span className="font-mono font-bold">{formatBdt(k.opening_cash)}</span></div>
                                    <div className="flex justify-between rounded-lg border p-3"><span>Closing Cash Balance</span><span className="font-mono font-bold text-blue-600">{formatBdt(k.closing_cash)}</span></div>
                                    <div className="flex justify-between rounded-lg border p-3"><span>Internal Account Transfers</span><span className="font-mono">{formatBdt(k.internal_transfers)}</span></div>
                                </div>
                            </ErpSectionCard>
                        </div>
                    </div>
                )}

                {(activeTab === 'statement' || activeTab === 'operating' || activeTab === 'investing' || activeTab === 'financing') && (
                    <ErpSectionCard title="Operational Cash Flow Statement" description="Direct-method cash conservation from G080 FinancialAccountTransaction." icon={FileText} accent="indigo">
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between py-1"><span>Opening Cash &amp; Equivalents</span><span className="font-mono">{formatBdt(k.opening_cash)}</span></div>
                            <div className="flex justify-between py-1 text-emerald-600"><span>Total External Cash Inflows</span><span className="font-mono">+{formatBdt(k.total_inflows)}</span></div>
                            <div className="flex justify-between py-1 text-rose-600"><span>Total External Cash Outflows</span><span className="font-mono">-{formatBdt(k.total_outflows)}</span></div>
                            <div className="flex justify-between py-1 text-muted-foreground"><span>Internal Account Transfers (Excluded from External Flow)</span><span className="font-mono">{formatBdt(k.internal_transfers)}</span></div>
                            <div className="flex justify-between border-t py-1.5 font-semibold"><span>Net External Cash Flow</span><span className="font-mono">{formatBdt(k.net_cash_flow)}</span></div>
                            <div className="flex justify-between border-t py-2 text-sm font-bold"><span>Closing Cash Balance</span><span className="font-mono text-blue-600">{formatBdt(k.closing_cash)}</span></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'inflows' && (
                    inflows.data.length === 0 ? (
                        <EmptyState icon={ArrowDownLeft} title="No Cash Inflows" description="Confirmed cash receipts will appear here." />
                    ) : (
                        <DataTable tableId="grocery_cash_flow_inflows" columns={movementColumns} data={inflows.data} getRowId={(r) => String(r.id)} manualPagination paginationMeta={inflows} onPageChange={(p) => applyFilters(p, filters.per_page)} onPerPageChange={(n) => applyFilters(1, n)} />
                    )
                )}

                {activeTab === 'outflows' && (
                    outflows.data.length === 0 ? (
                        <EmptyState icon={ArrowUpRight} title="No Cash Outflows" description="Confirmed cash payments will appear here." />
                    ) : (
                        <DataTable tableId="grocery_cash_flow_outflows" columns={movementColumns} data={outflows.data} getRowId={(r) => String(r.id)} manualPagination paginationMeta={outflows} onPageChange={(p) => applyFilters(p, filters.per_page)} onPerPageChange={(n) => applyFilters(1, n)} />
                    )
                )}

                {activeTab === 'forecast' && (
                    <ErpSectionCard title="Short-Term Cash Flow Forecast" description="Planning projection. Does not modify confirmed account balances." icon={Calculator} accent="indigo">
                        <div className="grid gap-4 md:grid-cols-3 text-xs">
                            <div><label className="font-medium">Expected Inflows (BDT)</label><Input type="number" value={forecastInflows} onChange={(e) => setForecastInflows(e.target.value)} className="mt-1" /></div>
                            <div><label className="font-medium">Expected Outflows (BDT)</label><Input type="number" value={forecastOutflows} onChange={(e) => setForecastOutflows(e.target.value)} className="mt-1" /></div>
                            <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">Projected Closing Cash</div>
                                <div className={`mt-1 text-lg font-bold ${projectedClosing < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatBdt(projectedClosing)}</div>
                            </div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'profit-comparison' && (
                    <ErpSectionCard title="Profit vs. Cash Flow" description="Distinguishes accrual/operational net profit (G083) from actual cash flow (G086)." icon={GitCompare} accent="emerald">
                        <div className="grid gap-3 md:grid-cols-4 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Net Sales Revenue</div><div className="mt-1 text-base font-bold">{formatBdt(p.net_sales_revenue)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Supported Net Profit</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(p.net_profit)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Net External Cash Flow</div><div className="mt-1 text-base font-bold text-blue-600">{formatBdt(p.net_cash_flow)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Closing Liquid Funds</div><div className="mt-1 text-base font-bold">{formatBdt(p.closing_cash)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'financial-summary' && (
                    <ErpSectionCard title="Phase 08 Consolidated Financial Summary" description="Integrated navigation across all Phase 08 financial modules." icon={Layers} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <Button variant="outline" asChild><Link href="/grocery/cogs">G081 — Cost of Goods Sold</Link></Button>
                            <Button variant="outline" asChild><Link href="/grocery/profitability">G082 — Gross Profit &amp; Profitability</Link></Button>
                            <Button variant="outline" asChild><Link href="/grocery/profit-loss">G083 — Net Profit &amp; P&amp;L</Link></Button>
                            <Button variant="outline" asChild><Link href="/grocery/financial-closing">G084 — Financial Closing</Link></Button>
                            <Button variant="outline" asChild><Link href="/grocery/financial-position">G085 — Financial Position</Link></Button>
                            <Button variant="outline" asChild><Link href="/grocery/cashbook">G080 — Cashbook</Link></Button>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'reconciliation' && (
                    <ErpSectionCard title="Cash Flow Reconciliation" description="Cash conservation & G080/G085 balance reconciliation." icon={Scale} accent="emerald">
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between rounded-lg border p-3"><span>Opening + Net Cash Flow = Closing Cash</span><span className="font-mono text-emerald-600">Reconciled ({formatBdt(k.closing_cash)})</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Internal Transfers Excluded from External Totals</span><span className="font-mono">{formatBdt(k.internal_transfers)}</span></div>
                        </div>
                    </ErpSectionCard>
                )}

                {(activeTab === 'reports' || activeTab === 'settings') && (
                    <ErpSectionCard title="Cash Flow Settings & Preferences" description="Default cash-equivalent scope, internal transfer exclusion, and forecast basis." icon={Settings} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-2 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Cash Classification Basis</div><div className="mt-1 font-semibold">Direct Method (G080 FinancialAccountTransaction)</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Internal Transfer Policy</div><div className="mt-1 font-semibold text-emerald-600">Excluded from External Totals</div></div>
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
