import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    CheckCircle2,
    Clock,
    CreditCard,
    FileText,
    Plus,
    Receipt,
    RotateCcw,
    Wallet,
    BarChart3,
    FolderTree,
} from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { formatBdt } from '../../components/pos/PosTypes';

interface ExpenseRow {
    id: number;
    expense_no: string;
    title: string;
    expense_date: string;
    payee_name?: string | null;
    total_amount: string | number;
    paid_amount: string | number;
    due_amount: string | number;
    status: 'draft' | 'submitted' | 'approved' | 'posted' | 'reversed' | 'cancelled';
    payment_status: 'unpaid' | 'partially_paid' | 'paid';
    category?: { id: number; name: string } | null;
    shop?: { id: number; name: string } | null;
    warehouse?: { id: number; name: string } | null;
}

interface Props {
    expenses: {
        data: ExpenseRow[];
        current_page: number;
        last_page: number;
        total: number;
    };
    kpis: {
        totalExpense: number;
        totalPaid: number;
        totalDue: number;
        pendingApprovalCount: number;
        draftCount: number;
        thisMonthTotal: number;
    };
    categoryBreakdown: Array<{ name: string; total: string | number }>;
    monthlyTrend: Array<{ month: string; total: string | number; paid: string | number }>;
    categories: Array<{ id: number; name: string; code: string }>;
    accounts: Array<{ id: number; name: string; account_type: string; current_balance: string | number }>;
    filters: {
        search: string;
        status: string;
        payment_status: string;
        category_id: string;
    };
}

export default function ExpensesIndex({
    expenses,
    kpis,
    categoryBreakdown,
    monthlyTrend,
    categories,
    accounts,
    filters,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [paymentStatus, setPaymentStatus] = useState(filters.payment_status);
    const [categoryId, setCategoryId] = useState(filters.category_id);

    const [payModalExpense, setPayModalExpense] = useState<ExpenseRow | null>(null);
    const [payAccountId, setPayAccountId] = useState<string>(accounts[0] ? String(accounts[0].id) : '');
    const [payMethod, setPayMethod] = useState<string>('cash');
    const [payAmount, setPayAmount] = useState<string>('');
    const [payRef, setPayRef] = useState<string>('');

    const applyFilters = () => {
        router.get(
            '/grocery/expenses',
            { search, status, payment_status: paymentStatus, category_id: categoryId },
            { preserveState: true, replace: true }
        );
    };

    const handlePaySubmit = () => {
        if (!payModalExpense || !payAccountId || !payAmount) return;
        router.post(
            `/grocery/expenses/${payModalExpense.id}/pay`,
            {
                account_id: Number(payAccountId),
                payment_method: payMethod,
                amount: Number(payAmount),
                reference_no: payRef || undefined,
            },
            {
                onSuccess: () => {
                    setPayModalExpense(null);
                    setPayAmount('');
                    setPayRef('');
                },
            }
        );
    };

    const maxCatTotal = useMemo(
        () => Math.max(1, ...categoryBreakdown.map((c) => Number(c.total || 0))),
        [categoryBreakdown]
    );

    const maxTrendTotal = useMemo(
        () => Math.max(1, ...monthlyTrend.map((m) => Number(m.total || 0))),
        [monthlyTrend]
    );

    const columns: ColumnDef<ExpenseRow>[] = [
        {
            accessorKey: 'expense_no',
            header: 'Expense #',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium text-foreground">{row.original.expense_no}</div>
                    <div className="text-xs text-muted-foreground">{row.original.expense_date}</div>
                </div>
            ),
        },
        {
            accessorKey: 'title',
            header: 'Title / Payee',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.title}</div>
                    <div className="text-xs text-muted-foreground">
                        {row.original.payee_name || '—'} · {row.original.category?.name || 'Uncategorized'}
                    </div>
                </div>
            ),
        },
        {
            accessorKey: 'total_amount',
            header: 'Recognized',
            cell: ({ row }) => <span className="font-semibold">{formatBdt(Number(row.original.total_amount))}</span>,
        },
        {
            accessorKey: 'paid_amount',
            header: 'Paid / Due',
            cell: ({ row }) => (
                <div className="text-xs">
                    <div className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Paid: {formatBdt(Number(row.original.paid_amount))}
                    </div>
                    <div className="text-rose-600 dark:text-rose-400">
                        Due: {formatBdt(Number(row.original.due_amount))}
                    </div>
                </div>
            ),
        },
        {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => {
                const s = row.original.status;
                const p = row.original.payment_status;
                return (
                    <div className="flex flex-wrap gap-1">
                        <Badge variant={s === 'posted' ? 'default' : s === 'reversed' ? 'destructive' : 'secondary'}>
                            {s}
                        </Badge>
                        {s === 'posted' && (
                            <Badge
                                variant={
                                    p === 'paid' ? 'default' : p === 'partially_paid' ? 'secondary' : 'destructive'
                                }
                            >
                                {p.replace('_', ' ')}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => {
                const exp = row.original;
                return (
                    <div className="flex items-center gap-1.5">
                        {exp.status === 'submitted' && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => router.post(`/grocery/expenses/${exp.id}/approve`)}
                            >
                                Approve
                            </Button>
                        )}
                        {(exp.status === 'draft' || exp.status === 'approved') && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => router.post(`/grocery/expenses/${exp.id}/post`)}
                            >
                                Post
                            </Button>
                        )}
                        {exp.status === 'posted' && Number(exp.due_amount) > 0 && (
                            <Button
                                size="sm"
                                onClick={() => {
                                    setPayModalExpense(exp);
                                    setPayAmount(String(exp.due_amount));
                                }}
                            >
                                Pay Due
                            </Button>
                        )}
                        {exp.status === 'posted' && (
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    const reason = window.prompt('Reversal reason:');
                                    if (reason) {
                                        router.post(`/grocery/expenses/${exp.id}/reverse`, { reason });
                                    }
                                }}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                        )}
                    </div>
                );
            },
        },
    ];

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Expenses', href: '/grocery/expenses' },
            ]}
        >
            <Head title="Expenses Overview" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Expenses & Financial Outflow</h1>
                        <p className="text-sm text-muted-foreground">
                            Recognize operating expenses, track payments, and manage approvals.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/expenses/categories">
                                <FolderTree className="mr-2 h-4 w-4" />
                                Categories
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href="/grocery/expenses/reports">
                                <BarChart3 className="mr-2 h-4 w-4" />
                                Reports
                            </Link>
                        </Button>
                        <Button asChild>
                            <Link href="/grocery/expenses/create">
                                <Plus className="mr-2 h-4 w-4" />
                                New Expense
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* 6 KPI Cards (3x2 on desktop) */}
                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-3">
                    <MetricCard
                        title="Total Recognized Expense"
                        value={formatBdt(kpis.totalExpense)}
                        description="Posted operating & other expenses"
                        icon={Receipt}
                        color="indigo"
                    />
                    <MetricCard
                        title="Total Paid"
                        value={formatBdt(kpis.totalPaid)}
                        description="Confirmed financial account outflows"
                        icon={CheckCircle2}
                        color="emerald"
                    />
                    <MetricCard
                        title="Outstanding Payable"
                        value={formatBdt(kpis.totalDue)}
                        description="Unpaid & partially paid obligations"
                        icon={CreditCard}
                        color="rose"
                    />
                    <MetricCard
                        title="This Month Expense"
                        value={formatBdt(kpis.thisMonthTotal)}
                        description="Posted expenses in current month"
                        icon={Wallet}
                        color="blue"
                    />
                    <MetricCard
                        title="Pending Approval"
                        value={String(kpis.pendingApprovalCount)}
                        description="Submitted expenses awaiting review"
                        icon={Clock}
                        color="amber"
                    />
                    <MetricCard
                        title="Draft Expenses"
                        value={String(kpis.draftCount)}
                        description="Non-posting saved drafts"
                        icon={FileText}
                        color="slate"
                    />
                </MetricCardGrid>

                {/* Trend & Category Charts */}
                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Expense Trend (Last 6 Months)</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {monthlyTrend.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No posted expense trend data yet.</p>
                            ) : (
                                monthlyTrend.map((m) => (
                                    <div key={m.month} className="space-y-1">
                                        <div className="flex justify-between text-xs">
                                            <span className="font-medium">{m.month}</span>
                                            <span>{formatBdt(Number(m.total))}</span>
                                        </div>
                                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-indigo-600"
                                                style={{
                                                    width: `${Math.min(100, (Number(m.total) / maxTrendTotal) * 100)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Top Expense Categories</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {categoryBreakdown.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No posted category expenses yet.</p>
                            ) : (
                                categoryBreakdown.map((c) => (
                                    <div key={c.name} className="space-y-1">
                                        <div className="flex justify-between text-xs">
                                            <span className="font-medium">{c.name}</span>
                                            <span>{formatBdt(Number(c.total))}</span>
                                        </div>
                                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-emerald-600"
                                                style={{
                                                    width: `${Math.min(100, (Number(c.total) / maxCatTotal) * 100)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Filters */}
                <Card>
                    <CardContent className="pt-6">
                        <div className="grid gap-3 md:grid-cols-5">
                            <Input
                                placeholder="Search expense #, title, payee..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            <SearchableSelect
                                value={status}
                                onValueChange={setStatus}
                                options={[
                                    { value: 'all', label: 'All Statuses' },
                                    { value: 'draft', label: 'Draft' },
                                    { value: 'submitted', label: 'Submitted' },
                                    { value: 'approved', label: 'Approved' },
                                    { value: 'posted', label: 'Posted' },
                                    { value: 'reversed', label: 'Reversed' },
                                ]}
                                placeholder="Status"
                            />
                            <SearchableSelect
                                value={paymentStatus}
                                onValueChange={setPaymentStatus}
                                options={[
                                    { value: 'all', label: 'All Payment Statuses' },
                                    { value: 'unpaid', label: 'Unpaid' },
                                    { value: 'partially_paid', label: 'Partially Paid' },
                                    { value: 'paid', label: 'Paid' },
                                ]}
                                placeholder="Payment Status"
                            />
                            <SearchableSelect
                                value={categoryId}
                                onValueChange={setCategoryId}
                                options={[
                                    { value: 'all', label: 'All Categories' },
                                    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
                                ]}
                                placeholder="Category"
                            />
                            <Button onClick={applyFilters}>Apply Filters</Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Table */}
                <DataTable columns={columns} data={expenses.data} />
            </div>

            {/* Pay Due Dialog */}
            <Dialog open={!!payModalExpense} onOpenChange={(open) => !open && setPayModalExpense(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Record Payment — {payModalExpense?.expense_no}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Paying Account</Label>
                            <SearchableSelect
                                value={payAccountId}
                                onValueChange={setPayAccountId}
                                options={accounts.map((a) => ({
                                    value: String(a.id),
                                    label: `${a.name} (${formatBdt(Number(a.current_balance))})`,
                                }))}
                                placeholder="Select account"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Payment Method</Label>
                            <SearchableSelect
                                value={payMethod}
                                onValueChange={setPayMethod}
                                options={[
                                    { value: 'cash', label: 'Cash' },
                                    { value: 'bank', label: 'Bank' },
                                    { value: 'mobile_banking', label: 'Mobile Banking' },
                                ]}
                                placeholder="Select method"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Amount (BDT)</Label>
                            <Input
                                type="number"
                                step="0.01"
                                value={payAmount}
                                onChange={(e) => setPayAmount(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Reference No (Optional)</Label>
                            <Input value={payRef} onChange={(e) => setPayRef(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setPayModalExpense(null)}>
                            Cancel
                        </Button>
                        <Button onClick={handlePaySubmit}>Confirm Payment</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </GroceryLayout>
    );
}
