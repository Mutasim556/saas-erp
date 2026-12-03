import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, CreditCard, Download, FileSpreadsheet, Receipt, Wallet } from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatBdt } from '../../components/pos/PosTypes';

interface Props {
    summary: {
        totalExpense: number;
        totalPaid: number;
        totalDue: number;
        expenseCount: number;
        paidCount: number;
        unpaidOrPartialCount: number;
    };
    byCategory: Array<{
        category_name: string;
        expense_type: string;
        count: number;
        total_amount: string | number;
        paid_amount: string | number;
        due_amount: string | number;
    }>;
    filters: {
        from: string;
        to: string;
    };
}

export default function ExpenseReports({ summary, byCategory, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);

    const applyRange = () => {
        router.get('/grocery/expenses/reports', { from, to }, { preserveState: true, replace: true });
    };

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Expenses', href: '/grocery/expenses' },
                { title: 'Reports', href: '/grocery/expenses/reports' },
            ]}
        >
            <Head title="Expense Reports & Analytics" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Expense Reports & Analytics</h1>
                        <p className="text-sm text-muted-foreground">
                            Recognized operating expenses, cash outflows, and category breakdown.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/expenses">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                        <Button asChild>
                            <a href={`/grocery/expenses/reports?from=${from}&to=${to}&export=csv`}>
                                <Download className="mr-2 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardContent className="flex flex-wrap items-end gap-3 pt-6">
                        <div>
                            <label className="mb-1 block text-xs text-muted-foreground">From</label>
                            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs text-muted-foreground">To</label>
                            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                        </div>
                        <Button onClick={applyRange}>Apply Range</Button>
                    </CardContent>
                </Card>

                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-3">
                    <MetricCard
                        title="Total Recognized"
                        value={formatBdt(summary.totalExpense)}
                        description="Posted expenses in range"
                        icon={Receipt}
                        color="indigo"
                    />
                    <MetricCard
                        title="Total Paid"
                        value={formatBdt(summary.totalPaid)}
                        description="Account outflows in range"
                        icon={CheckCircle2}
                        color="emerald"
                    />
                    <MetricCard
                        title="Total Outstanding"
                        value={formatBdt(summary.totalDue)}
                        description="Remaining unpaid obligations"
                        icon={CreditCard}
                        color="rose"
                    />
                    <MetricCard
                        title="Posted Vouchers"
                        value={String(summary.expenseCount)}
                        description="Total posted expense entries"
                        icon={FileSpreadsheet}
                        color="blue"
                    />
                    <MetricCard
                        title="Fully Paid"
                        value={String(summary.paidCount)}
                        description="Settled expense vouchers"
                        icon={Wallet}
                        color="teal"
                    />
                    <MetricCard
                        title="Unpaid / Partial"
                        value={String(summary.unpaidOrPartialCount)}
                        description="Vouchers with remaining due"
                        icon={CreditCard}
                        color="amber"
                    />
                </MetricCardGrid>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Category Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {byCategory.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No posted expenses in the selected date range.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th className="py-2 pr-4">Category</th>
                                            <th className="py-2 pr-4">Type</th>
                                            <th className="py-2 pr-4">Count</th>
                                            <th className="py-2 pr-4">Total</th>
                                            <th className="py-2 pr-4">Paid</th>
                                            <th className="py-2">Due</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {byCategory.map((row) => (
                                            <tr key={row.category_name} className="border-b last:border-0">
                                                <td className="py-3 pr-4 font-medium">{row.category_name}</td>
                                                <td className="py-3 pr-4">
                                                    <Badge variant="secondary">{row.expense_type}</Badge>
                                                </td>
                                                <td className="py-3 pr-4">{row.count}</td>
                                                <td className="py-3 pr-4 font-semibold">
                                                    {formatBdt(Number(row.total_amount))}
                                                </td>
                                                <td className="py-3 pr-4 text-emerald-600 dark:text-emerald-400">
                                                    {formatBdt(Number(row.paid_amount))}
                                                </td>
                                                <td className="py-3 text-rose-600 dark:text-rose-400">
                                                    {formatBdt(Number(row.due_amount))}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </GroceryLayout>
    );
}
