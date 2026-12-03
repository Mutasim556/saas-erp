import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Download, Printer, RefreshCw, Tag } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface BarcodeReportsProps {
    kpis: {
        labels_generated: number;
        print_requests: number;
        reprint_requests: number;
        active_printers: number;
    };
    jobs: Array<{
        id: number;
        job_ref: string;
        template?: { name: string };
        printer_profile?: { name: string };
        total_products: number;
        total_labels: number;
        reprint_count: number;
        status: string;
    }>;
}

export default function BarcodeLabelsReports({ kpis, jobs }: BarcodeReportsProps) {
    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Barcode Labels', href: '/grocery/barcode-labels' },
                { title: 'Reports', href: '/grocery/barcode-labels/reports' },
            ]}
        >
            <Head title="Barcode Label Reports & Analytics" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Barcode Label Reports & Analytics</h1>
                        <p className="text-sm text-muted-foreground">
                            Label generation history, print requests, reprints, and active printer profiles.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <a href="/grocery/barcode-labels/reports?export=csv">
                                <Download className="mr-1.5 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/barcode-labels">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-4">
                    <MetricCard
                        title="Labels Generated"
                        description="Total labels generated"
                        value={kpis.labels_generated}
                        color="indigo"
                        icon={Tag}
                    />
                    <MetricCard
                        title="Print Requests"
                        description="Total recorded print jobs"
                        value={kpis.print_requests}
                        color="blue"
                        icon={Printer}
                    />
                    <MetricCard
                        title="Reprint Requests"
                        description="Total label reprints"
                        value={kpis.reprint_requests}
                        color="amber"
                        icon={RefreshCw}
                    />
                    <MetricCard
                        title="Active Printer Profiles"
                        description="Configured printers"
                        value={kpis.active_printers}
                        color="violet"
                        icon={Printer}
                    />
                </MetricCardGrid>

                <Card>
                    <CardHeader>
                        <CardTitle>Label Generation History</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2 text-left">Job Ref</th>
                                    <th className="px-3 py-2 text-left">Template</th>
                                    <th className="px-3 py-2 text-right">Products</th>
                                    <th className="px-3 py-2 text-right">Labels</th>
                                    <th className="px-3 py-2 text-right">Reprints</th>
                                    <th className="px-3 py-2 text-left">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {jobs.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                                            No print jobs recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    jobs.map((j) => (
                                        <tr key={j.id}>
                                            <td className="px-3 py-2 font-mono text-xs">{j.job_ref}</td>
                                            <td className="px-3 py-2 text-xs">{j.template?.name || 'Default'}</td>
                                            <td className="px-3 py-2 text-right">{j.total_products}</td>
                                            <td className="px-3 py-2 text-right">{j.total_labels}</td>
                                            <td className="px-3 py-2 text-right">{j.reprint_count}</td>
                                            <td className="px-3 py-2">
                                                <Badge variant="outline" className="text-xs capitalize">
                                                    {j.status.replace('_', ' ')}
                                                </Badge>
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
