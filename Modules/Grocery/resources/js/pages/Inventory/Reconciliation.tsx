import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface MismatchItem {
    warehouse_id: number;
    product_variant_id: number;
    expected_quantity: string;
    actual_quantity: string;
}

interface MissingBalanceItem {
    warehouse_id: number;
    product_variant_id: number;
    expected_quantity: string;
}

interface ReconciliationReport {
    business_id: number;
    checked_pairs: number;
    missing_balances: MissingBalanceItem[];
    mismatches: MismatchItem[];
    is_consistent: boolean;
}

interface Props {
    report: ReconciliationReport;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Reconciliation', href: '/grocery/inventory/reconciliation' },
];

export default function StockReconciliation({ report }: Props) {
    const [running, setRunning] = useState(false);

    const handleRunReconciliation = () => {
        setRunning(true);
        router.post(
            '/grocery/inventory/reconciliation/run',
            {},
            {
                preserveScroll: true,
                onFinish: () => setRunning(false),
            },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Reconciliation" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Stock Reconciliation</h1>
                        <p className="text-sm text-muted-foreground">
                            Diagnostic verification comparing physical stock balances against the immutable movement ledger.
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/inventory">Back to Overview</Link>
                        </Button>
                        <Button onClick={handleRunReconciliation} disabled={running}>
                            <RefreshCw className={`mr-2 h-4 w-4 ${running ? 'animate-spin' : ''}`} />
                            {running ? 'Running...' : 'Run Reconciliation'}
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Consistency Status</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {report.is_consistent ? (
                                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="h-5 w-5" />
                                    <span className="text-lg font-bold">Consistent</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                                    <AlertTriangle className="h-5 w-5" />
                                    <span className="text-lg font-bold">Discrepancies Found</span>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Checked Pairs</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{report.checked_pairs}</div>
                            <p className="text-xs text-muted-foreground">Variant &times; Warehouse pairs</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Discrepancies</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {report.missing_balances.length + report.mismatches.length}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {report.missing_balances.length} missing, {report.mismatches.length} mismatched
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {report.is_consistent ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <CheckCircle2 className="mb-3 h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                            <p className="text-base font-semibold">All stock balances match the movement ledger</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {report.checked_pairs === 0
                                    ? 'No stock movements or balances exist yet for this business.'
                                    : `Verified ${report.checked_pairs} variant-warehouse pairs with zero discrepancies.`}
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-6">
                        {report.mismatches.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">Quantity Mismatches</CardTitle>
                                    <CardDescription>
                                        Pairs where the balance projection differs from the sum of movements
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="border-b text-xs text-muted-foreground uppercase">
                                            <tr>
                                                <th className="px-3 py-2 font-medium">Warehouse ID</th>
                                                <th className="px-3 py-2 font-medium">Variant ID</th>
                                                <th className="px-3 py-2 text-right font-medium">Expected (Ledger)</th>
                                                <th className="px-3 py-2 text-right font-medium">Actual (Balance)</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {report.mismatches.map((item, idx) => (
                                                <tr key={idx}>
                                                    <td className="px-3 py-2">{item.warehouse_id}</td>
                                                    <td className="px-3 py-2">{item.product_variant_id}</td>
                                                    <td className="px-3 py-2 text-right font-medium">
                                                        {item.expected_quantity}
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-semibold text-rose-600 dark:text-rose-400">
                                                        {item.actual_quantity}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}

                        {report.missing_balances.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">Missing Balance Records</CardTitle>
                                    <CardDescription>
                                        Pairs with ledger movements but no corresponding balance row
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="border-b text-xs text-muted-foreground uppercase">
                                            <tr>
                                                <th className="px-3 py-2 font-medium">Warehouse ID</th>
                                                <th className="px-3 py-2 font-medium">Variant ID</th>
                                                <th className="px-3 py-2 text-right font-medium">Expected Quantity</th>
                                                <th className="px-3 py-2 font-medium">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {report.missing_balances.map((item, idx) => (
                                                <tr key={idx}>
                                                    <td className="px-3 py-2">{item.warehouse_id}</td>
                                                    <td className="px-3 py-2">{item.product_variant_id}</td>
                                                    <td className="px-3 py-2 text-right font-medium">
                                                        {item.expected_quantity}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <Badge variant="destructive">Missing</Badge>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
