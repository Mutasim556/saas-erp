import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Download } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatBdt } from '../../components/pos/PosTypes';

interface WastageReportsProps {
    byReason: Array<{
        reason_name: string;
        line_count: number;
        total_qty: string;
        recovered_qty: string;
        disposed_qty: string;
        total_loss: string;
    }>;
    byWarehouse: Array<{
        warehouse_name: string;
        report_count: number;
        total_qty: string;
        recovered_qty: string;
        disposed_qty: string;
        total_loss: string;
    }>;
    topProducts: Array<{
        product_name: string;
        sku: string;
        total_qty: string;
        disposed_qty: string;
        total_loss: string;
    }>;
}

export default function WastageReports({ byReason, byWarehouse, topProducts }: WastageReportsProps) {
    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Waste Management', href: '/grocery/wastage' },
                { title: 'Wastage Analytics', href: '/grocery/wastage/reports' },
            ]}
        >
            <Head title="Wastage Analytics & Loss Reports" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Wastage Analytics & Loss Reports</h1>
                        <p className="text-sm text-muted-foreground">
                            Posted operational waste breakdown by reason, warehouse, and top-loss products.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <a href="/grocery/wastage/reports?export=csv">
                                <Download className="mr-1.5 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/wastage">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back to Waste Management
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Loss by Waste Reason</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Reason</th>
                                        <th className="px-3 py-2 text-right">Lines</th>
                                        <th className="px-3 py-2 text-right">Disposed</th>
                                        <th className="px-3 py-2 text-right">Loss (BDT)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {byReason.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                                                No posted wastage data yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        byReason.map((r, i) => (
                                            <tr key={i}>
                                                <td className="px-3 py-2 font-medium">{r.reason_name}</td>
                                                <td className="px-3 py-2 text-right">{r.line_count}</td>
                                                <td className="px-3 py-2 text-right">{Number(r.disposed_qty).toFixed(3)}</td>
                                                <td className="px-3 py-2 text-right font-semibold text-rose-600">
                                                    {formatBdt(Number(r.total_loss || 0))}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Loss by Warehouse</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-right">Reports</th>
                                        <th className="px-3 py-2 text-right">Disposed</th>
                                        <th className="px-3 py-2 text-right">Loss (BDT)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {byWarehouse.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                                                No posted wastage data yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        byWarehouse.map((w, i) => (
                                            <tr key={i}>
                                                <td className="px-3 py-2 font-medium">{w.warehouse_name}</td>
                                                <td className="px-3 py-2 text-right">{w.report_count}</td>
                                                <td className="px-3 py-2 text-right">{Number(w.disposed_qty).toFixed(3)}</td>
                                                <td className="px-3 py-2 text-right font-semibold text-rose-600">
                                                    {formatBdt(Number(w.total_loss || 0))}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Top Wasted Products</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2 text-left">Product</th>
                                    <th className="px-3 py-2 text-left">SKU</th>
                                    <th className="px-3 py-2 text-right">Total Qty</th>
                                    <th className="px-3 py-2 text-right">Disposed Qty</th>
                                    <th className="px-3 py-2 text-right">Loss (BDT)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {topProducts.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                                            No posted wastage data yet.
                                        </td>
                                    </tr>
                                ) : (
                                    topProducts.map((p, i) => (
                                        <tr key={i}>
                                            <td className="px-3 py-2 font-medium">{p.product_name}</td>
                                            <td className="px-3 py-2 font-mono text-xs">{p.sku}</td>
                                            <td className="px-3 py-2 text-right">{Number(p.total_qty).toFixed(3)}</td>
                                            <td className="px-3 py-2 text-right">{Number(p.disposed_qty).toFixed(3)}</td>
                                            <td className="px-3 py-2 text-right font-semibold text-rose-600">
                                                {formatBdt(Number(p.total_loss || 0))}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
