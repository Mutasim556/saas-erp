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
    Receipt,
    Wallet,
    AlertCircle,
    Clock,
    TrendingUp,
    Building2,
    CreditCard,
    CheckCircle2,
    BarChart3,
    Scale,
    Download,
    Eye,
    RefreshCw,
    Search,
    Layers,
} from 'lucide-react';

interface FilterState {
    tab: string;
    period: string;
    from_date: string;
    to_date: string;
    shop_id: number | null;
    warehouse_id: number | null;
    category_id: number | null;
    status: string | null;
    payment_status: string | null;
    search: string;
    page: number;
    per_page: number;
}

interface FilterOptions {
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string }[];
    categories: { id: number; name: string; classification: string }[];
}

interface Props {
    filters: FilterState;
    filterOptions: FilterOptions;
    reportData: Record<string, any>;
}

const TABS = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'register', label: 'Expense Register', icon: Receipt },
    { id: 'categories', label: 'Categories', icon: Layers },
    { id: 'trends', label: 'Monthly Trends', icon: TrendingUp },
    { id: 'shops', label: 'Shops & Warehouses', icon: Building2 },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'outstanding', label: 'Outstanding Dues', icon: AlertCircle },
    { id: 'approvals', label: 'Approvals & Audit', icon: CheckCircle2 },
    { id: 'efficiency', label: 'Cost Efficiency', icon: Wallet },
    { id: 'reconciliation', label: 'Reconciliation', icon: Scale },
];

function formatMoney(val: number | string | null | undefined): string {
    const num = Number(val ?? 0);
    return '৳' + num.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ExpenseReportsIndex({ filters, filterOptions, reportData }: Props) {
    const { formatDate, formatDateTime } = useDateTime();
    const [search, setSearch] = useState(filters.search ?? '');

    const navigateWith = (patch: Partial<FilterState>) => {
        const next: Record<string, any> = {
            ...filters,
            ...patch,
        };
        if (patch.tab && patch.tab !== filters.tab) {
            next.page = 1;
        }
        router.get('/grocery/reports/expenses', next, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleReset = () => {
        setSearch('');
        router.get('/grocery/reports/expenses', { tab: filters.tab, period: 'this_month' });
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

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Reports', href: '/grocery/reports/expenses' },
                { title: 'Expense Reports', href: '/grocery/reports/expenses' },
            ]}
        >
            <Head title="Expense Reports & Operating Cost Analytics" />

            <div className="space-y-5 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <Receipt className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight text-foreground">
                                Expense Reports & Operating Cost Analytics
                            </h1>
                            <p className="text-xs text-muted-foreground">
                                Analyze operating expenses, category spend, settlement status, and ledger reconciliation.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigateWith({})}
                        >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(`/grocery/reports/expenses/preview?${buildQueryString()}`, '_blank')}
                        >
                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                            Report Preview
                        </Button>
                        <Button
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={() => {
                                window.location.href = `/grocery/reports/expenses/export?${buildQueryString()}`;
                            }}
                        >
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            Export CSV
                        </Button>
                    </div>
                </div>

                {/* Global Filter Toolbar */}
                <div className="grid grid-cols-1 gap-3 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-6">
                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Period</label>
                        <select
                            className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.period}
                            onChange={(e) => navigateWith({ period: e.target.value, page: 1 })}
                        >
                            <option value="today">Today</option>
                            <option value="this_week">This Week</option>
                            <option value="this_month">This Month</option>
                            <option value="last_30_days">Last 30 Days</option>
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
                            className="h-9"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">To Date</label>
                        <Input
                            type="date"
                            value={filters.to_date}
                            onChange={(e) => navigateWith({ period: 'custom', to_date: e.target.value, page: 1 })}
                            className="h-9"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Shop</label>
                        <select
                            className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.shop_id ?? ''}
                            onChange={(e) =>
                                navigateWith({ shop_id: e.target.value ? Number(e.target.value) : null, page: 1 })
                            }
                        >
                            <option value="">All Shops</option>
                            {filterOptions.shops.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Category</label>
                        <select
                            className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                            value={filters.category_id ?? ''}
                            onChange={(e) =>
                                navigateWith({ category_id: e.target.value ? Number(e.target.value) : null, page: 1 })
                            }
                        >
                            <option value="">All Categories</option>
                            {filterOptions.categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-end gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search ref, title..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        navigateWith({ search, page: 1 });
                                    }
                                }}
                                className="h-9 pl-8"
                            />
                        </div>
                        <Button variant="outline" size="sm" className="h-9" onClick={handleReset}>
                            Reset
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
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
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

                {/* Tab Content */}
                {filters.tab === 'overview' && (
                    <div className="space-y-5">
                        <MetricCardGrid>
                            <MetricCard
                                title="Total Expenses"
                                value={formatMoney(kpis.total_expenses)}
                                subtitle={`${kpis.expense_count ?? 0} expense entries`}
                                icon={Receipt}
                                variant="emerald"
                            />
                            <MetricCard
                                title="Total Paid"
                                value={formatMoney(kpis.total_paid)}
                                subtitle="Settled cash & bank"
                                icon={Wallet}
                                variant="blue"
                            />
                            <MetricCard
                                title="Outstanding Dues"
                                value={formatMoney(kpis.total_outstanding)}
                                subtitle="Unpaid expense obligations"
                                icon={AlertCircle}
                                variant="rose"
                            />
                            <MetricCard
                                title="Pending Approvals"
                                value={String(kpis.pending_approval_count ?? 0)}
                                subtitle={formatMoney(kpis.pending_approval_amount)}
                                icon={Clock}
                                variant="amber"
                            />
                        </MetricCardGrid>

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <div className="rounded-xl border bg-card p-4">
                                <h2 className="mb-3 text-sm font-semibold">Top Expense Categories</h2>
                                {(reportData.top_categories ?? []).length === 0 ? (
                                    <p className="py-8 text-center text-xs text-muted-foreground">
                                        No category spend recorded in this period.
                                    </p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {(reportData.top_categories ?? []).map((cat: any, idx: number) => (
                                            <div
                                                key={idx}
                                                className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-sm"
                                            >
                                                <div>
                                                    <div className="font-medium">{cat.category_name}</div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {cat.classification} · {cat.expense_count} entries
                                                    </div>
                                                </div>
                                                <div className="font-semibold">{formatMoney(cat.total_amount)}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="rounded-xl border bg-card p-4">
                                <h2 className="mb-3 text-sm font-semibold">Daily Expense Trend</h2>
                                {(reportData.daily_trend ?? []).length === 0 ? (
                                    <p className="py-8 text-center text-xs text-muted-foreground">
                                        No daily expense activity in this period.
                                    </p>
                                ) : (
                                    <div className="max-h-72 space-y-2 overflow-y-auto">
                                        {(reportData.daily_trend ?? []).map((d: any) => (
                                            <div
                                                key={d.date}
                                                className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
                                            >
                                                <span className="font-medium">{formatDate(d.date)}</span>
                                                <span className="text-muted-foreground">{d.expense_count} txns</span>
                                                <span className="font-semibold">{formatMoney(d.total_amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {filters.tab === 'register' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Title</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Payee</th>
                                        <th className="px-4 py-3">Shop</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Paid</th>
                                        <th className="px-4 py-3 text-right">Due</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No expense records found for the selected filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        rows.map((r) => (
                                            <tr key={r.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium text-emerald-700 dark:text-emerald-400">
                                                    {r.expense_ref}
                                                </td>
                                                <td className="px-4 py-2.5">{r.title}</td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(r.expense_date)}</td>
                                                <td className="px-4 py-2.5">{r.payee_name || '-'}</td>
                                                <td className="px-4 py-2.5">{r.shop_name || 'Head Office'}</td>
                                                <td className="px-4 py-2.5">
                                                    <Badge variant="outline">{r.status}</Badge>
                                                </td>
                                                <td className="px-4 py-2.5 text-right font-medium">{formatMoney(r.total_amount)}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(r.paid_amount)}</td>
                                                <td className="px-4 py-2.5 text-right text-rose-600">{formatMoney(r.outstanding_amount)}</td>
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

                {filters.tab === 'categories' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Code</th>
                                        <th className="px-4 py-3">Category</th>
                                        <th className="px-4 py-3">Classification</th>
                                        <th className="px-4 py-3 text-right">Expenses</th>
                                        <th className="px-4 py-3 text-right">Lines</th>
                                        <th className="px-4 py-3 text-right">Total Spend</th>
                                        <th className="px-4 py-3 text-right">Share %</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No category breakdown available.
                                            </td>
                                        </tr>
                                    ) : (
                                        rows.map((r, i) => (
                                            <tr key={i} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-mono text-xs">{r.category_code}</td>
                                                <td className="px-4 py-2.5 font-medium">{r.category_name}</td>
                                                <td className="px-4 py-2.5 capitalize">{r.classification}</td>
                                                <td className="px-4 py-2.5 text-right">{r.expense_count}</td>
                                                <td className="px-4 py-2.5 text-right">{r.line_count}</td>
                                                <td className="px-4 py-2.5 text-right font-semibold">{formatMoney(r.total_amount)}</td>
                                                <td className="px-4 py-2.5 text-right">{r.share_pct}%</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {filters.tab === 'trends' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Month</th>
                                        <th className="px-4 py-3 text-right">Entries</th>
                                        <th className="px-4 py-3 text-right">Total Expenses</th>
                                        <th className="px-4 py-3 text-right">Paid</th>
                                        <th className="px-4 py-3 text-right">Outstanding</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {(reportData.monthly ?? []).length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No monthly trend data available.
                                            </td>
                                        </tr>
                                    ) : (
                                        (reportData.monthly ?? []).map((m: any) => (
                                            <tr key={m.month} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{m.month}</td>
                                                <td className="px-4 py-2.5 text-right">{m.expense_count}</td>
                                                <td className="px-4 py-2.5 text-right font-semibold">{formatMoney(m.total_amount)}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(m.paid_amount)}</td>
                                                <td className="px-4 py-2.5 text-right text-rose-600">{formatMoney(m.outstanding_amount)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {filters.tab === 'shops' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Shop</th>
                                        <th className="px-4 py-3">Warehouse</th>
                                        <th className="px-4 py-3 text-right">Entries</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Paid</th>
                                        <th className="px-4 py-3 text-right">Outstanding</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No shop or warehouse expense records found.
                                            </td>
                                        </tr>
                                    ) : (
                                        rows.map((r, i) => (
                                            <tr key={i} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{r.shop_name}</td>
                                                <td className="px-4 py-2.5">{r.warehouse_name}</td>
                                                <td className="px-4 py-2.5 text-right">{r.expense_count}</td>
                                                <td className="px-4 py-2.5 text-right font-semibold">{formatMoney(r.total_amount)}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(r.paid_amount)}</td>
                                                <td className="px-4 py-2.5 text-right text-rose-600">{formatMoney(r.outstanding_amount)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {filters.tab === 'payments' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            {(reportData.by_method ?? []).map((m: any) => (
                                <div key={m.payment_method} className="rounded-xl border bg-card p-3">
                                    <div className="text-xs uppercase text-muted-foreground">{m.payment_method}</div>
                                    <div className="mt-1 text-lg font-bold">{formatMoney(m.total_amount)}</div>
                                    <div className="text-xs text-muted-foreground">{m.payment_count} payments</div>
                                </div>
                            ))}
                        </div>
                        <div className="rounded-xl border bg-card">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-3">Payment Ref</th>
                                            <th className="px-4 py-3">Date</th>
                                            <th className="px-4 py-3">Expense Ref</th>
                                            <th className="px-4 py-3">Payee</th>
                                            <th className="px-4 py-3">Method</th>
                                            <th className="px-4 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {rows.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                    No expense payments recorded in this period.
                                                </td>
                                            </tr>
                                        ) : (
                                            rows.map((r) => (
                                                <tr key={r.id} className="hover:bg-muted/30">
                                                    <td className="px-4 py-2.5 font-medium">{r.payment_ref}</td>
                                                    <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(r.payment_date)}</td>
                                                    <td className="px-4 py-2.5">{r.expense_ref}</td>
                                                    <td className="px-4 py-2.5">{r.payee_name || '-'}</td>
                                                    <td className="px-4 py-2.5 capitalize">{r.payment_method}</td>
                                                    <td className="px-4 py-2.5 text-right font-semibold">{formatMoney(r.amount)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {filters.tab === 'outstanding' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Title</th>
                                        <th className="px-4 py-3">Payee</th>
                                        <th className="px-4 py-3">Due Date</th>
                                        <th className="px-4 py-3 text-right">Days Overdue</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Outstanding</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No outstanding expense obligations.
                                            </td>
                                        </tr>
                                    ) : (
                                        rows.map((r) => (
                                            <tr key={r.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{r.expense_ref}</td>
                                                <td className="px-4 py-2.5">{r.title}</td>
                                                <td className="px-4 py-2.5">{r.payee_name || '-'}</td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">{r.due_date ? formatDate(r.due_date) : '-'}</td>
                                                <td className="px-4 py-2.5 text-right">{r.days_overdue}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(r.total_amount)}</td>
                                                <td className="px-4 py-2.5 text-right font-semibold text-rose-600">
                                                    {formatMoney(r.outstanding_amount)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {filters.tab === 'approvals' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Title</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Created By</th>
                                        <th className="px-4 py-3">Approved By</th>
                                        <th className="px-4 py-3">Approved At</th>
                                        <th className="px-4 py-3 text-right">Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No approval audit records found.
                                            </td>
                                        </tr>
                                    ) : (
                                        rows.map((r) => (
                                            <tr key={r.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{r.expense_ref}</td>
                                                <td className="px-4 py-2.5">{r.title}</td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(r.expense_date)}</td>
                                                <td className="px-4 py-2.5">
                                                    <Badge variant="outline">{r.status}</Badge>
                                                </td>
                                                <td className="px-4 py-2.5">{r.created_by_name || '-'}</td>
                                                <td className="px-4 py-2.5">{r.approved_by_name || '-'}</td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">
                                                    {r.approved_at ? formatDateTime(r.approved_at) : '-'}
                                                </td>
                                                <td className="px-4 py-2.5 text-right font-semibold">{formatMoney(r.total_amount)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {filters.tab === 'efficiency' && (
                    <MetricCardGrid>
                        <MetricCard
                            title="Total Operating Expenses"
                            value={formatMoney(reportData.metrics?.total_expenses)}
                            subtitle="Selected period"
                            icon={Receipt}
                            variant="emerald"
                        />
                        <MetricCard
                            title="Posted Sales Revenue"
                            value={formatMoney(reportData.metrics?.sales_total)}
                            subtitle="Selected period"
                            icon={TrendingUp}
                            variant="blue"
                        />
                        <MetricCard
                            title="Expense / Sales Ratio"
                            value={`${reportData.metrics?.expense_to_sales_pct ?? 0}%`}
                            subtitle="Operating cost burden"
                            icon={Scale}
                            variant="indigo"
                        />
                        <MetricCard
                            title="Expense / Purchase Ratio"
                            value={`${reportData.metrics?.expense_to_purchase_pct ?? 0}%`}
                            subtitle="Overhead vs procurement"
                            icon={Wallet}
                            variant="amber"
                        />
                    </MetricCardGrid>
                )}

                {filters.tab === 'reconciliation' && (
                    <div className="rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Title</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Recorded Paid</th>
                                        <th className="px-4 py-3 text-right">Payment Ledger</th>
                                        <th className="px-4 py-3 text-right">Variance</th>
                                        <th className="px-4 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No records to reconcile.
                                            </td>
                                        </tr>
                                    ) : (
                                        rows.map((r) => (
                                            <tr key={r.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-medium">{r.expense_ref}</td>
                                                <td className="px-4 py-2.5">{r.title}</td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(r.expense_date)}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(r.total_amount)}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(r.recorded_paid)}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(r.payment_ledger_sum)}</td>
                                                <td className="px-4 py-2.5 text-right">{formatMoney(r.variance)}</td>
                                                <td className="px-4 py-2.5">
                                                    <Badge variant={r.is_reconciled ? 'default' : 'destructive'}>
                                                        {r.is_reconciled ? 'Reconciled' : 'Variance'}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
