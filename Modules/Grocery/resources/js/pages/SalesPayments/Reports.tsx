import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Banknote, Building2, CreditCard, Download, RotateCcw, Wallet } from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatBdt } from '../../components/pos/PosTypes';

interface Props {
    business: { id: number; name: string };
    summary: {
        confirmed_receipts: number;
        cash_retained: number;
        non_cash_receipts: number;
        confirmed_refunds: number;
        net_cash_flow: number;
        tx_count: number;
    };
    byMethod: Array<{
        method_name: string;
        method_type: string;
        tx_count: number;
        tendered: string | number;
        change_returned: string | number;
        net_retained: string | number;
    }>;
    byAccount: Array<{
        account_name: string;
        tx_count: number;
        net_retained: string | number;
    }>;
    filters: {
        date_from: string;
        date_to: string;
    };
}

export default function SalesPaymentsReports({ summary, byMethod, byAccount, filters }: Props) {
    const [from, setFrom] = useState(filters.date_from);
    const [to, setTo] = useState(filters.date_to);

    const applyRange = () => {
        router.get('/grocery/sales-payments/reports', { date_from: from, date_to: to }, { preserveState: true, replace: true });
    };

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Sales Payments', href: '/grocery/sales-payments' },
                { title: 'Reports', href: '/grocery/sales-payments/reports' },
            ]}
        >
            <Head title="Sales Payment Reports" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Sales Payment Reports</h1>
                        <p className="text-sm text-muted-foreground">
                            Receipt trends, payment method breakdown, and financial account inflows.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/sales-payments">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                        <Button asChild>
                            <a href={`/grocery/sales-payments/export?date_from=${from}&date_to=${to}`}>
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
                        title="Confirmed Receipts"
                        value={formatBdt(summary.confirmed_receipts)}
                        description="Posted incoming sales payments"
                        icon={Wallet}
                        color="indigo"
                    />
                    <MetricCard
                        title="Cash Retained"
                        value={formatBdt(summary.cash_retained)}
                        description="Cash received after returning change"
                        icon={Banknote}
                        color="emerald"
                    />
                    <MetricCard
                        title="Non-Cash Receipts"
                        value={formatBdt(summary.non_cash_receipts)}
                        description="Bank, mobile, and card receipts"
                        icon={CreditCard}
                        color="blue"
                    />
                    <MetricCard
                        title="Confirmed Refunds"
                        value={formatBdt(summary.confirmed_refunds)}
                        description="Actual outgoing sales refunds"
                        icon={RotateCcw}
                        color="rose"
                    />
                    <MetricCard
                        title="Net Payment Cash Flow"
                        value={formatBdt(summary.net_cash_flow)}
                        description="Confirmed receipts less refunds"
                        icon={Building2}
                        color="violet"
                    />
                    <MetricCard
                        title="Posted Transactions"
                        value={String(summary.tx_count)}
                        description="Total posted payment vouchers"
                        icon={Wallet}
                        color="amber"
                    />
                </MetricCardGrid>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Payment Method Breakdown</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {byMethod.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No posted receipts in this date range.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b text-left text-xs text-muted-foreground">
                                                <th className="py-2 pr-4">Method</th>
                                                <th className="py-2 pr-4">Tx</th>
                                                <th className="py-2 pr-4">Tendered</th>
                                                <th className="py-2 pr-4">Change</th>
                                                <th className="py-2">Net Retained</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {byMethod.map((m) => (
                                                <tr key={m.method_name} className="border-b last:border-0">
                                                    <td className="py-2.5 pr-4 font-medium">
                                                        {m.method_name}{' '}
                                                        <Badge variant="secondary" className="ml-1 text-[10px]">
                                                            {m.method_type}
                                                        </Badge>
                                                    </td>
                                                    <td className="py-2.5 pr-4">{m.tx_count}</td>
                                                    <td className="py-2.5 pr-4">{formatBdt(Number(m.tendered))}</td>
                                                    <td className="py-2.5 pr-4 text-rose-600">{formatBdt(Number(m.change_returned))}</td>
                                                    <td className="py-2.5 font-semibold text-emerald-600">
                                                        {formatBdt(Number(m.net_retained))}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Financial Account Breakdown</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {byAccount.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No account movements in this date range.</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b text-left text-xs text-muted-foreground">
                                                <th className="py-2 pr-4">Account</th>
                                                <th className="py-2 pr-4">Transactions</th>
                                                <th className="py-2">Net Retained</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {byAccount.map((a) => (
                                                <tr key={a.account_name} className="border-b last:border-0">
                                                    <td className="py-2.5 pr-4 font-medium">{a.account_name}</td>
                                                    <td className="py-2.5 pr-4">{a.tx_count}</td>
                                                    <td className="py-2.5 font-semibold">{formatBdt(Number(a.net_retained))}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </GroceryLayout>
    );
}
