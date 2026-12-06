import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    BarChart3,
    Calendar,
    CheckCircle2,
    Clock,
    FileText,
    History,
    Lock,
    Plus,
    RotateCcw,
    Scale,
    Settings,
    ShieldCheck,
    TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpSectionCard } from '@/components/erp-ui';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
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

interface PeriodRow {
    id: number;
    period_ref: string;
    name: string;
    financial_year?: string | null;
    period_type: string;
    start_date: string;
    end_date: string;
    status: string;
    closing_version: number;
    net_sales_revenue: string;
    net_profit: string;
    closed_at?: string | null;
}

interface Props {
    activeTab: string;
    filters: { per_page: number };
    dashboard: {
        kpis: {
            today_status: string;
            current_month_profit: string;
            open_periods: number;
            pending_approval: number;
            reconciliation_issues: number;
            closed_periods: number;
            total_periods: number;
        };
    };
    periods: PaginationMeta & { data: PeriodRow[] };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery/dashboard' },
    { title: 'Financial Closing', href: '/grocery/financial-closing' },
];

const TABS = [
    { key: 'overview', label: 'Closing Overview', href: '/grocery/financial-closing', icon: BarChart3 },
    { key: 'daily', label: 'Daily Closing', href: '/grocery/financial-closing/daily', icon: Calendar },
    { key: 'monthly', label: 'Monthly Closing', href: '/grocery/financial-closing/monthly', icon: Lock },
    { key: 'annual', label: 'Annual Closing', href: '/grocery/financial-closing/annual', icon: ShieldCheck },
    { key: 'periods', label: 'Financial Periods', href: '/grocery/financial-closing/periods', icon: Clock },
    { key: 'history', label: 'Closing History', href: '/grocery/financial-closing/history', icon: History },
    { key: 'reconciliation', label: 'Reconciliation', href: '/grocery/financial-closing/reconciliation', icon: Scale },
    { key: 'reports', label: 'Reports', href: '/grocery/financial-closing/reports', icon: FileText },
    { key: 'settings', label: 'Settings', href: '/grocery/financial-closing/settings', icon: Settings },
];

export default function FinancialClosingIndex({ activeTab, filters, dashboard, periods }: Props) {
    const [name, setName] = useState('');
    const [periodType, setPeriodType] = useState<'daily' | 'monthly' | 'annual'>('monthly');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [reopenPeriod, setReopenPeriod] = useState<PeriodRow | null>(null);
    const [reopenReason, setReopenReason] = useState('');

    const k = dashboard.kpis;
    const monthProfit = Number(k.current_month_profit || 0);

    const handleCreatePeriod = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            '/grocery/financial-closing/periods',
            { name, period_type: periodType, start_date: startDate, end_date: endDate },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setName('');
                    setStartDate('');
                    setEndDate('');
                },
            },
        );
    };

    const periodColumns = useMemo<ColumnDef<PeriodRow>[]>(
        () => [
            { id: 'ref', header: 'Reference', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.period_ref}</span> },
            { id: 'name', header: 'Period Name', cell: ({ row }) => <span className="font-medium text-xs">{row.original.name}</span> },
            { id: 'type', header: 'Type', cell: ({ row }) => <Badge variant="outline">{row.original.period_type}</Badge> },
            { id: 'dates', header: 'Dates', cell: ({ row }) => <span className="text-xs">{row.original.start_date} → {row.original.end_date}</span> },
            {
                id: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <Badge variant={row.original.status === 'closed' ? 'default' : 'secondary'}>
                        {row.original.status} (v{row.original.closing_version})
                    </Badge>
                ),
            },
            { id: 'net_profit', header: () => <div className="text-right">Net Profit</div>, cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold">{formatBdt(row.original.net_profit)}</div> },
            {
                id: 'actions',
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => (
                    <div className="flex justify-end gap-1.5">
                        {row.original.status !== 'closed' ? (
                            <Button
                                size="sm"
                                onClick={() => router.post(`/grocery/financial-closing/periods/${row.original.id}/close`, {}, { preserveScroll: true })}
                            >
                                <Lock className="mr-1 h-3.5 w-3.5" /> Close
                            </Button>
                        ) : (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setReopenPeriod(row.original)}
                            >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reopen
                            </Button>
                        )}
                        <Button size="sm" variant="outline" asChild>
                            <a href={`/grocery/financial-closing/periods/${row.original.id}/pdf`} target="_blank" rel="noreferrer">
                                <FileText className="h-3.5 w-3.5" />
                            </a>
                        </Button>
                    </div>
                ),
            },
        ],
        [],
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Financial Closing & Period Management" />

            <div className="space-y-6 p-4 md:p-6">
                <PageHeader
                    title="Financial Closing & Period Management"
                    description="Review business financial performance, reconcile transactions and securely close reporting periods."
                    icon={Lock}
                />

                <MetricCardGrid columns={6}>
                    <MetricCard title="Today's Closing Status" value={k.today_status.toUpperCase()} description="Current business-local day" icon={Calendar} variant="indigo" />
                    <MetricCard title="Current Month Profit" value={formatBdt(k.current_month_profit)} description="Month-to-date net profit" icon={TrendingUp} variant={monthProfit < 0 ? 'rose' : 'emerald'} />
                    <MetricCard title="Open Periods" value={String(k.open_periods)} description="Active & reopened periods" icon={Clock} variant="amber" />
                    <MetricCard title="Pending Financial Reviews" value={String(k.pending_approval)} description="Awaiting approval" icon={CheckCircle2} variant="violet" />
                    <MetricCard title="Reconciliation Issues" value={String(k.reconciliation_issues)} description="Missing cost lines" icon={AlertTriangle} variant="rose" />
                    <MetricCard title="Closed Financial Periods" value={String(k.closed_periods)} description="Locked with snapshots" icon={ShieldCheck} variant="blue" />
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

                {(activeTab === 'overview' || activeTab === 'periods') && (
                    <div className="space-y-6">
                        <ErpSectionCard title="Create Financial Period" description="Define a daily, monthly, or annual period without overlapping dates." icon={Plus} accent="indigo">
                            <form onSubmit={handleCreatePeriod} className="grid gap-3 md:grid-cols-5">
                                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Period name (e.g. Dec 2026)" required />
                                <Select value={periodType} onValueChange={(v) => setPeriodType(v as 'daily' | 'monthly' | 'annual')}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="daily">Daily</SelectItem>
                                        <SelectItem value="monthly">Monthly</SelectItem>
                                        <SelectItem value="annual">Annual</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
                                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
                                <Button type="submit"><Plus className="mr-1.5 h-4 w-4" /> Create Period</Button>
                            </form>
                        </ErpSectionCard>

                        {periods.data.length === 0 ? (
                            <EmptyState icon={Lock} title="No Financial Periods Configured" description="Create a daily, monthly, or annual financial period above to begin closing." />
                        ) : (
                            <DataTable
                                tableId="grocery_financial_periods"
                                columns={periodColumns}
                                data={periods.data}
                                getRowId={(r) => String(r.id)}
                                manualPagination
                                paginationMeta={periods}
                                onPageChange={(p) => router.get('/grocery/financial-closing/periods', { page: p, per_page: filters.per_page }, { preserveState: true })}
                                onPerPageChange={(n) => router.get('/grocery/financial-closing/periods', { page: 1, per_page: n }, { preserveState: true })}
                            />
                        )}
                    </div>
                )}

                {activeTab === 'daily' && (
                    <ErpSectionCard title="Daily Operational Closing" description="Business-local daily closing readiness, cash register reconciliation, and sales cost coverage." icon={Calendar} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Today&apos;s Status</div><div className="mt-1 text-base font-bold uppercase">{k.today_status}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Reconciliation Issues</div><div className="mt-1 text-base font-bold">{k.reconciliation_issues}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Open Periods</div><div className="mt-1 text-base font-bold">{k.open_periods}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'monthly' && (
                    <ErpSectionCard title="Monthly Financial Closing" description="Month-end P&L snapshot, period locking, and balance continuity." icon={Lock} accent="emerald">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Current Month Net Profit</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(k.current_month_profit)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Closed Periods</div><div className="mt-1 text-base font-bold">{k.closed_periods}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Pending Approval</div><div className="mt-1 text-base font-bold">{k.pending_approval}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'annual' && (
                    <ErpSectionCard title="Annual Financial Closing" description="Fiscal year summary, closed monthly periods, and operational annual closing." icon={ShieldCheck} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Total Configured Periods</div><div className="mt-1 text-base font-bold">{k.total_periods}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Closed Periods</div><div className="mt-1 text-base font-bold text-emerald-600">{k.closed_periods}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Open / Reopened Periods</div><div className="mt-1 text-base font-bold">{k.open_periods}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'history' && (
                    <ErpSectionCard title="Closing Version History" description="Immutable closing snapshots and authorized reopening versions." icon={History} accent="indigo">
                        {periods.data.filter((p) => p.closing_version > 0).length === 0 ? (
                            <p className="text-xs text-muted-foreground">No closed financial period snapshots recorded yet.</p>
                        ) : (
                            <div className="space-y-2 text-xs">
                                {periods.data.filter((p) => p.closing_version > 0).map((p) => (
                                    <div key={p.id} className="flex items-center justify-between rounded-lg border p-3">
                                        <div>
                                            <div className="font-medium">{p.period_ref} — {p.name} (v{p.closing_version})</div>
                                            <div className="text-muted-foreground">{p.start_date} → {p.end_date} · Status: {p.status}</div>
                                        </div>
                                        <span className="font-mono font-semibold">{formatBdt(p.net_profit)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ErpSectionCard>
                )}

                {activeTab === 'reconciliation' && (
                    <ErpSectionCard title="Closing Reconciliation & Blockers" description="Diagnostic checks for missing sales costs, inventory layers, and period locks." icon={Scale} accent="emerald">
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between rounded-lg border p-3"><span>Missing Sales Cost Lines</span><span className="font-mono font-bold">{k.reconciliation_issues}</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Closed-Period Backend Lock</span><span className="font-mono text-emerald-600">Active</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Open / Reopened Periods</span><span className="font-mono">{k.open_periods}</span></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'reports' && (
                    <ErpSectionCard title="Closing Reports & Statements" description="Generate printable A4 closing statements for any configured period." icon={FileText} accent="indigo">
                        {periods.data.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No financial periods available to print yet.</p>
                        ) : (
                            <div className="space-y-2 text-xs">
                                {periods.data.map((p) => (
                                    <div key={p.id} className="flex items-center justify-between rounded-lg border p-3">
                                        <span>{p.period_ref} — {p.name} ({p.status})</span>
                                        <Button size="sm" variant="outline" asChild>
                                            <a href={`/grocery/financial-closing/periods/${p.id}/pdf`} target="_blank" rel="noreferrer">
                                                <FileText className="mr-1.5 h-3.5 w-3.5" /> PDF Statement
                                            </a>
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ErpSectionCard>
                )}

                {activeTab === 'settings' && (
                    <ErpSectionCard title="Financial Closing Settings & Policies" description="Business-local timezone, period-lock enforcement, and approval policy." icon={Settings} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-2 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Business Timezone</div><div className="mt-1 font-semibold">Asia/Dhaka</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Backdated Posting Policy</div><div className="mt-1 font-semibold text-emerald-600">Blocked in Closed Periods</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                <FinancialWorkspaceDialog
                    open={reopenPeriod !== null}
                    onOpenChange={(open) => { if (!open) { setReopenPeriod(null); setReopenReason(''); } }}
                    title={reopenPeriod ? `Request Reopening: ${reopenPeriod.period_ref}` : 'Request Reopening'}
                    description="Authorized reopening preserves the original closing snapshot and requires a documented reason."
                    icon={<RotateCcw className="h-5 w-5" />}
                >
                    <div className="space-y-4 text-xs">
                        <Input
                            value={reopenReason}
                            onChange={(e) => setReopenReason(e.target.value)}
                            placeholder="Enter reopening reason..."
                        />
                        <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setReopenPeriod(null)}>Cancel</Button>
                            <Button
                                disabled={reopenReason.trim().length < 3 || !reopenPeriod}
                                onClick={() => {
                                    if (!reopenPeriod) return;
                                    router.post(
                                        `/grocery/financial-closing/periods/${reopenPeriod.id}/reopen`,
                                        { reason: reopenReason },
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                setReopenPeriod(null);
                                                setReopenReason('');
                                            },
                                        },
                                    );
                                }}
                            >
                                Confirm Reopen
                            </Button>
                        </div>
                    </div>
                </FinancialWorkspaceDialog>
            </div>
        </AppLayout>
    );
}
