import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    Banknote,
    Building2,
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    CreditCard,
    FileText,
    Plus,
    Printer,
    Receipt,
    RotateCcw,
    ShieldCheck,
    Smartphone,
    Wallet,
    Zap,
} from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

interface ExpenseRow {
    id: number;
    expense_ref: string;
    title: string;
    expense_date: string;
    payee_name?: string | null;
    total_amount: string | number;
    paid_amount: string | number;
    outstanding_amount: string | number;
    status: string;
    payment_status: string;
    shop?: { id: number; name: string } | null;
}

interface Props {
    selectedDate: string;
    expenses: {
        data: ExpenseRow[];
        current_page: number;
        last_page: number;
        total: number;
    };
    kpis: {
        recognizedToday: number;
        confirmedPaymentsToday: number;
        cashPaidToday: number;
        nonCashPaidToday: number;
        outstandingBalance: number;
        pendingApproval: number;
    };
    categories: Array<{
        id: number;
        name: string;
        name_bn?: string | null;
        code: string;
        classification: string;
        color?: string | null;
        requires_approval: boolean;
    }>;
    shops: Array<{ id: number; name: string }>;
    accounts: Array<{ id: number; name: string; account_type: string; current_balance: string | number }>;
    filters: {
        date: string;
        search: string;
        payment_status: string;
        status: string;
    };
}

export default function DailyExpenseRegister({
    selectedDate,
    expenses,
    kpis,
    categories,
    shops,
    accounts,
    filters,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [paymentStatus, setPaymentStatus] = useState(filters.payment_status);

    // Quick Expense Modal
    const [quickOpen, setQuickOpen] = useState(false);
    const [qCategoryId, setQCategoryId] = useState<string>(categories[0] ? String(categories[0].id) : '');
    const [qTitle, setQTitle] = useState('');
    const [qAmount, setQAmount] = useState('');
    const [qPayee, setQPayee] = useState('');
    const [qShopId, setQShopId] = useState<string>(shops[0] ? String(shops[0].id) : '');
    const [qPayMode, setQPayMode] = useState<'paid' | 'partial' | 'unpaid'>('paid');
    const [qPaidAmount, setQPaidAmount] = useState('');
    const [qMethod, setQMethod] = useState<'cash' | 'bank' | 'mobile_banking'>('cash');
    const [qAccountId, setQAccountId] = useState<string>(accounts[0] ? String(accounts[0].id) : '');
    const [qSubmitting, setQSubmitting] = useState(false);

    // Pay Due Modal
    const [payModalExpense, setPayModalExpense] = useState<ExpenseRow | null>(null);
    const [payAmount, setPayAmount] = useState('');
    const [payAccountId, setPayAccountId] = useState<string>(accounts[0] ? String(accounts[0].id) : '');
    const [payMethod, setPayMethod] = useState('cash');

    // Daily Statement & Reconciliation Modals
    const [statementOpen, setStatementOpen] = useState(false);
    const [statementData, setStatementData] = useState<{
        date: string;
        recognized_total: number;
        payments_total: number;
        recognized_expenses: Array<{ expense_ref: string; title: string; total_amount: string | number }>;
        confirmed_payments: Array<{ payment_ref: string; expense_ref: string; payment_method: string; amount: string | number }>;
        generated_at: string;
    } | null>(null);

    const [reconOpen, setReconOpen] = useState(false);
    const [reconData, setReconData] = useState<{
        status: string;
        checked_count: number;
        matched_count: number;
        discrepancy_count: number;
        checked_at: string;
    } | null>(null);

    const navigateDate = (newDate: string) => {
        router.get(
            '/grocery/expenses/daily-register',
            { date: newDate, search, payment_status: paymentStatus },
            { preserveState: true, replace: true }
        );
    };

    const shiftDate = (days: number) => {
        const d = new Date(`${selectedDate}T00:00:00`);
        d.setDate(d.getDate() + days);
        navigateDate(d.toISOString().slice(0, 10));
    };

    const parsedAmount = Number(qAmount) || 0;
    const proposedPayment = useMemo(() => {
        if (qPayMode === 'unpaid') return 0;
        if (qPayMode === 'paid') return parsedAmount;
        return Math.max(0, Math.min(Number(qPaidAmount) || 0, parsedAmount));
    }, [qPayMode, parsedAmount, qPaidAmount]);

    const submitQuickExpense = (action: 'draft' | 'post', keepOpen = false) => {
        if (!qTitle.trim() || parsedAmount <= 0 || !qCategoryId) return;
        setQSubmitting(true);
        router.post(
            '/grocery/expenses',
            {
                title: qTitle.trim(),
                category_id: Number(qCategoryId),
                expense_date: selectedDate,
                shop_id: qShopId ? Number(qShopId) : null,
                payee_name: qPayee.trim() || null,
                action,
                lines: [{ description: qTitle.trim(), quantity: 1, unit_amount: parsedAmount }],
                payments:
                    proposedPayment > 0 && qAccountId
                        ? [{ account_id: Number(qAccountId), payment_method: qMethod, amount: proposedPayment }]
                        : [],
            },
            {
                onSuccess: () => {
                    setQTitle('');
                    setQAmount('');
                    setQPaidAmount('');
                    setQPayee('');
                    if (!keepOpen) setQuickOpen(false);
                },
                onFinish: () => setQSubmitting(false),
            }
        );
    };

    const openStatement = async () => {
        setStatementOpen(true);
        const res = await fetch(`/grocery/expenses/daily-statement?date=${selectedDate}`);
        if (res.ok) setStatementData(await res.json());
    };

    const openReconciliation = async () => {
        setReconOpen(true);
        const res = await fetch('/grocery/expenses/reconciliation');
        if (res.ok) setReconData(await res.json());
    };

    const columns: ColumnDef<ExpenseRow>[] = [
        {
            accessorKey: 'expense_ref',
            header: 'Expense #',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.expense_ref}</div>
                    <div className="text-xs text-muted-foreground">{row.original.expense_date}</div>
                </div>
            ),
        },
        {
            accessorKey: 'title',
            header: 'Description / Payee',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.title}</div>
                    <div className="text-xs text-muted-foreground">{row.original.payee_name || '—'}</div>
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
                    <div className="text-emerald-600">Paid: {formatBdt(Number(row.original.paid_amount))}</div>
                    <div className="text-rose-600">Due: {formatBdt(Number(row.original.outstanding_amount))}</div>
                </div>
            ),
        },
        {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => (
                <div className="flex flex-wrap gap-1">
                    <Badge variant={row.original.status === 'posted' ? 'default' : 'secondary'}>
                        {row.original.status}
                    </Badge>
                    {row.original.status === 'posted' && (
                        <Badge
                            variant={
                                row.original.payment_status === 'paid'
                                    ? 'default'
                                    : row.original.payment_status === 'partially_paid'
                                    ? 'secondary'
                                    : 'destructive'
                            }
                        >
                            {row.original.payment_status.replace('_', ' ')}
                        </Badge>
                    )}
                </div>
            ),
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => {
                const exp = row.original;
                return (
                    <div className="flex items-center gap-1.5">
                        {exp.status === 'posted' && Number(exp.outstanding_amount) > 0 && (
                            <Button
                                size="sm"
                                onClick={() => {
                                    setPayModalExpense(exp);
                                    setPayAmount(String(exp.outstanding_amount));
                                }}
                            >
                                Pay Due
                            </Button>
                        )}
                        {exp.status === 'draft' && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => router.post(`/grocery/expenses/${exp.id}/post`)}
                            >
                                Post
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
                { title: 'Daily Register', href: '/grocery/expenses/daily-register' },
            ]}
        >
            <Head title="Daily Expense Register" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Daily Expense Register</h1>
                        <p className="text-sm text-muted-foreground">
                            Record and monitor daily business expenses, payments, and outstanding obligations.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" onClick={openStatement}>
                            <FileText className="mr-2 h-4 w-4" />
                            Daily Statement
                        </Button>
                        <Button variant="outline" onClick={openReconciliation}>
                            <ShieldCheck className="mr-2 h-4 w-4" />
                            Reconciliation
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href="/grocery/expenses/create">Detailed Expense</Link>
                        </Button>
                        <Button onClick={() => setQuickOpen(true)}>
                            <Zap className="mr-2 h-4 w-4" />
                            Quick Expense
                        </Button>
                    </div>
                </div>

                {/* Date Navigation */}
                <Card>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" onClick={() => shiftDate(-1)}>
                                <ChevronLeft className="mr-1 h-4 w-4" />
                                Previous Day
                            </Button>
                            <Input
                                type="date"
                                value={selectedDate}
                                onChange={(e) => navigateDate(e.target.value)}
                                className="w-40"
                            />
                            <Button variant="outline" size="sm" onClick={() => shiftDate(1)}>
                                Next Day
                                <ChevronRight className="ml-1 h-4 w-4" />
                            </Button>
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => navigateDate(new Date().toISOString().slice(0, 10))}
                            >
                                <Calendar className="mr-1 h-4 w-4" />
                                Today
                            </Button>
                        </div>
                        <div className="flex items-center gap-2">
                            <Input
                                placeholder="Search ref, title, payee..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-56"
                            />
                            <Button
                                onClick={() =>
                                    router.get(
                                        '/grocery/expenses/daily-register',
                                        { date: selectedDate, search, payment_status: paymentStatus },
                                        { preserveState: true, replace: true }
                                    )
                                }
                            >
                                Apply
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* 6 Colorful KPI Cards */}
                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-3">
                    <MetricCard
                        title="Today's Recognized Expenses"
                        value={formatBdt(kpis.recognizedToday)}
                        description="Expenses posted for the selected date"
                        icon={Receipt}
                        color="indigo"
                    />
                    <MetricCard
                        title="Confirmed Payments"
                        value={formatBdt(kpis.confirmedPaymentsToday)}
                        description="Actual expense payments on selected date"
                        icon={CheckCircle2}
                        color="emerald"
                    />
                    <MetricCard
                        title="Cash Expenses Paid"
                        value={formatBdt(kpis.cashPaidToday)}
                        description="Confirmed cash outflows on selected date"
                        icon={Banknote}
                        color="blue"
                    />
                    <MetricCard
                        title="Non-Cash Payments"
                        value={formatBdt(kpis.nonCashPaidToday)}
                        description="Bank & mobile banking payments"
                        icon={CreditCard}
                        color="violet"
                    />
                    <MetricCard
                        title="Outstanding Expense Balance"
                        value={formatBdt(kpis.outstandingBalance)}
                        description="Cumulative unsettled obligations"
                        icon={Wallet}
                        color="rose"
                    />
                    <MetricCard
                        title="Pending Approval"
                        value={String(kpis.pendingApproval)}
                        description="Documents awaiting authorization"
                        icon={Clock}
                        color="amber"
                    />
                </MetricCardGrid>

                {/* Status Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {[
                        { id: 'all', label: 'All Expenses' },
                        { id: 'paid', label: 'Paid' },
                        { id: 'unpaid', label: 'Unpaid' },
                        { id: 'partially_paid', label: 'Partial' },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                                setPaymentStatus(tab.id);
                                router.get(
                                    '/grocery/expenses/daily-register',
                                    { date: selectedDate, search, payment_status: tab.id },
                                    { preserveState: true, replace: true }
                                );
                            }}
                            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                                paymentStatus === tab.id
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:bg-muted'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* DataTable */}
                <DataTable columns={columns} data={expenses.data} />
            </div>

            {/* Quick Expense Entry Modal */}
            <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
                <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto p-0">
                    <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-4 text-white">
                        <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-white">
                            <Zap className="h-5 w-5" />
                            Quick Expense Entry
                        </DialogTitle>
                        <p className="text-xs text-indigo-100">Record a daily operating expense for {selectedDate}</p>
                    </div>

                    <div className="space-y-5 p-6">
                        {/* Category Shortcuts */}
                        <div className="space-y-2">
                            <Label>Frequently used categories</Label>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                {categories.slice(0, 6).map((cat, idx) => {
                                    const tileColors = [
                                        'bg-sky-600 hover:bg-sky-700',
                                        'bg-amber-600 hover:bg-amber-700',
                                        'bg-violet-600 hover:bg-violet-700',
                                        'bg-orange-600 hover:bg-orange-700',
                                        'bg-indigo-600 hover:bg-indigo-700',
                                        'bg-slate-600 hover:bg-slate-700',
                                    ];
                                    const active = qCategoryId === String(cat.id);
                                    return (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => setQCategoryId(String(cat.id))}
                                            className={`flex flex-col items-center justify-center gap-1 rounded-xl px-3 py-3 text-xs font-semibold text-white transition ${
                                                tileColors[idx % tileColors.length]
                                            } ${active ? 'ring-2 ring-offset-2 ring-foreground' : 'opacity-90'}`}
                                        >
                                            <Receipt className="h-4 w-4" />
                                            <span className="truncate max-w-full">{cat.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Category *</Label>
                                <SearchableSelect
                                    value={qCategoryId}
                                    onValueChange={setQCategoryId}
                                    options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                                    placeholder="Select category"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Expense Amount (BDT) *</Label>
                                <Input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    className="text-lg font-bold"
                                    placeholder="0.00"
                                    value={qAmount}
                                    onChange={(e) => setQAmount(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Description *</Label>
                                <Input
                                    placeholder="e.g. Local delivery charge"
                                    value={qTitle}
                                    onChange={(e) => setQTitle(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Payee (Optional)</Label>
                                <Input
                                    placeholder="e.g. Rider / Vendor"
                                    value={qPayee}
                                    onChange={(e) => setQPayee(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Payment Status & Method */}
                        <div className="space-y-3 border-t pt-4">
                            <Label>Payment Option</Label>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'paid', label: 'Fully Paid' },
                                    { id: 'partial', label: 'Partially Paid' },
                                    { id: 'unpaid', label: 'Unpaid' },
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setQPayMode(m.id as 'paid' | 'partial' | 'unpaid')}
                                        className={`rounded-lg border py-2 text-sm font-medium ${
                                            qPayMode === m.id ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'
                                        }`}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>

                            {qPayMode !== 'unpaid' && (
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="space-y-1.5">
                                        <Label>Method</Label>
                                        <SearchableSelect
                                            value={qMethod}
                                            onValueChange={(v) => setQMethod(v as 'cash' | 'bank' | 'mobile_banking')}
                                            options={[
                                                { value: 'cash', label: 'Cash' },
                                                { value: 'bank', label: 'Bank' },
                                                { value: 'mobile_banking', label: 'Mobile Banking' },
                                            ]}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Paying Account</Label>
                                        <SearchableSelect
                                            value={qAccountId}
                                            onValueChange={setQAccountId}
                                            options={accounts.map((a) => ({
                                                value: String(a.id),
                                                label: `${a.name} (${formatBdt(Number(a.current_balance))})`,
                                            }))}
                                        />
                                    </div>
                                    {qPayMode === 'partial' && (
                                        <div className="space-y-1.5">
                                            <Label>Paid Amount</Label>
                                            <Input
                                                type="number"
                                                value={qPaidAmount}
                                                onChange={(e) => setQPaidAmount(e.target.value)}
                                            />
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Live Summary */}
                        <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted/40 p-3 text-sm">
                            <div>
                                <div className="text-xs text-muted-foreground">Total Expense</div>
                                <div className="font-bold">{formatBdt(parsedAmount)}</div>
                            </div>
                            <div>
                                <div className="text-xs text-muted-foreground">Proposed Payment</div>
                                <div className="font-bold text-emerald-600">{formatBdt(proposedPayment)}</div>
                            </div>
                            <div>
                                <div className="text-xs text-muted-foreground">Outstanding</div>
                                <div className="font-bold text-rose-600">
                                    {formatBdt(Math.max(0, parsedAmount - proposedPayment))}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end text-xs">
                            <Link
                                href="/grocery/expenses/create"
                                className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                                Open Detailed Form →
                            </Link>
                        </div>
                    </div>

                    <DialogFooter className="border-t px-6 py-4">
                        <Button variant="outline" onClick={() => setQuickOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="outline"
                            disabled={qSubmitting || !qTitle.trim() || parsedAmount <= 0}
                            onClick={() => submitQuickExpense('draft')}
                        >
                            Save Draft
                        </Button>
                        <Button
                            variant="outline"
                            disabled={qSubmitting || !qTitle.trim() || parsedAmount <= 0}
                            onClick={() => submitQuickExpense('post', true)}
                        >
                            Save & Record Another
                        </Button>
                        <Button
                            disabled={qSubmitting || !qTitle.trim() || parsedAmount <= 0}
                            onClick={() => submitQuickExpense('post', false)}
                        >
                            Review & Post
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Pay Due Modal */}
            <Dialog open={!!payModalExpense} onOpenChange={(open) => !open && setPayModalExpense(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Record Payment — {payModalExpense?.expense_ref}</DialogTitle>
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
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Amount (BDT)</Label>
                            <Input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setPayModalExpense(null)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={() => {
                                if (!payModalExpense) return;
                                router.post(
                                    `/grocery/expenses/${payModalExpense.id}/pay`,
                                    {
                                        account_id: Number(payAccountId),
                                        payment_method: payMethod,
                                        amount: Number(payAmount),
                                        payment_date: selectedDate,
                                    },
                                    { onSuccess: () => setPayModalExpense(null) }
                                );
                            }}
                        >
                            Confirm Payment
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Daily Statement Modal */}
            <Dialog open={statementOpen} onOpenChange={setStatementOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Daily Expense Statement — {selectedDate}</DialogTitle>
                    </DialogHeader>
                    {statementData ? (
                        <div className="space-y-4 text-sm">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Recognized Expenses</div>
                                    <div className="text-lg font-bold">{formatBdt(statementData.recognized_total)}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-xs text-muted-foreground">Confirmed Payments</div>
                                    <div className="text-lg font-bold text-emerald-600">
                                        {formatBdt(statementData.payments_total)}
                                    </div>
                                </div>
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Generated: {statementData.generated_at}
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">Loading statement...</p>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setStatementOpen(false)}>
                            Close
                        </Button>
                        <Button onClick={() => window.print()}>
                            <Printer className="mr-2 h-4 w-4" />
                            Print
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Reconciliation Modal */}
            <Dialog open={reconOpen} onOpenChange={setReconOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Daily Expense Reconciliation</DialogTitle>
                    </DialogHeader>
                    {reconData ? (
                        <div className="space-y-3 text-sm">
                            <div className="flex items-center justify-between">
                                <span>Status</span>
                                <Badge>{reconData.status}</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                                <span>Checked Posted Expenses</span>
                                <span className="font-semibold">{reconData.checked_count}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span>Matched</span>
                                <span className="font-semibold text-emerald-600">{reconData.matched_count}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span>Discrepancies</span>
                                <span className="font-semibold text-rose-600">{reconData.discrepancy_count}</span>
                            </div>
                            <div className="text-xs text-muted-foreground">Checked at: {reconData.checked_at}</div>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">Running reconciliation...</p>
                    )}
                    <DialogFooter>
                        <Button onClick={() => setReconOpen(false)}>Close</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </GroceryLayout>
    );
}
