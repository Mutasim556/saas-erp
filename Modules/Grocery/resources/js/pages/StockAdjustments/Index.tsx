import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, ClipboardCheck, Clock, FileText, Plus, RotateCcw, Send } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { PageHeader } from '@/components/page-header';
import { StatCard as MetricCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface AdjustmentRow {
    id: number;
    adjustment_number: string;
    adjustment_date: string;
    adjustment_mode: string;
    document_status: string;
    approval_status: string;
    items_count: number;
    total_positive_value: string;
    total_negative_value: string;
    net_value_change: string;
    warehouse?: { name: string };
    reason?: { name: string };
    reason_text?: string | null;
}

interface Props {
    adjustments: { data: AdjustmentRow[] };
    kpis: {
        total_adjustments: number;
        positive_value: string;
        negative_value: string;
        pending_approvals: number;
        posted_adjustments: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Stock Adjustments', href: '/grocery/stock-adjustments' },
];

export default function StockAdjustmentsIndex({ adjustments, kpis }: Props) {
    const [activeRowId, setActiveRowId] = useState<number | null>(null);

    const columns: ColumnDef<AdjustmentRow>[] = [
        {
            accessorKey: 'adjustment_number',
            header: 'Adjustment Ref',
            cell: ({ row }) => <span className="font-mono font-medium">{row.original.adjustment_number}</span>,
        },
        {
            accessorKey: 'adjustment_date',
            header: 'Date',
        },
        {
            accessorKey: 'warehouse.name',
            header: 'Warehouse',
        },
        {
            accessorKey: 'items_count',
            header: 'Lines',
            cell: ({ row }) => <Badge variant="outline">{row.original.items_count}</Badge>,
        },
        {
            accessorKey: 'net_value_change',
            header: 'Net Value (BDT)',
            cell: ({ row }) => <span className="font-mono">{Number(row.original.net_value_change).toFixed(2)}</span>,
        },
        {
            accessorKey: 'document_status',
            header: 'Status',
            cell: ({ row }) => <Badge variant="secondary">{row.original.document_status}</Badge>,
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    {row.original.document_status === 'draft' && (
                        <Button
                            variant="ghost"
                            size="icon"
                            title="Submit"
                            onClick={() => {
                                setActiveRowId(row.original.id);
                                router.post(`/grocery/stock-adjustments/${row.original.id}/submit`);
                            }}
                        >
                            <Send className="h-4 w-4 text-blue-600" />
                        </Button>
                    )}
                    {row.original.approval_status === 'pending_approval' && (
                        <Button
                            variant="ghost"
                            size="icon"
                            title="Approve"
                            onClick={() => {
                                setActiveRowId(row.original.id);
                                router.post(`/grocery/stock-adjustments/${row.original.id}/approve`);
                            }}
                        >
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        </Button>
                    )}
                    {row.original.approval_status === 'approved' && row.original.document_status !== 'posted' && (
                        <Button
                            variant="ghost"
                            size="icon"
                            title="Post"
                            onClick={() => {
                                setActiveRowId(row.original.id);
                                router.post(`/grocery/stock-adjustments/${row.original.id}/post`);
                            }}
                        >
                            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
                        </Button>
                    )}
                    {row.original.document_status === 'posted' && (
                        <Button
                            variant="ghost"
                            size="icon"
                            title="Reverse"
                            onClick={() => {
                                setActiveRowId(row.original.id);
                                router.post(`/grocery/stock-adjustments/${row.original.id}/reverse`);
                            }}
                        >
                            <RotateCcw className="h-4 w-4 text-amber-600" />
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        size="icon"
                        title="Download PDF"
                        onClick={() => {
                            setActiveRowId(row.original.id);
                            window.open(`/grocery/stock-adjustments/${row.original.id}/pdf`, '_blank');
                        }}
                    >
                        <FileText className="h-4 w-4" />
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Adjustments" />
            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Stock Adjustments & Corrections"
                    description="Manage physical counts, positive/negative adjustments, approvals, and valuation."
                    icon={ClipboardCheck}
                    accent="indigo"
                    actions={
                        <Button asChild size="sm">
                            <Link href="/grocery/stock-adjustments/create">
                                <Plus className="mr-1.5 h-4 w-4" /> New Adjustment
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <MetricCard title="Total Adjustments" value={kpis.total_adjustments} description="All adjustment documents" icon={ClipboardCheck} color="indigo" />
                    <MetricCard title="Positive Value" value={`BDT ${Number(kpis.positive_value).toFixed(2)}`} description="Posted stock increases" icon={ArrowUpRight} color="emerald" />
                    <MetricCard title="Negative Value" value={`BDT ${Number(kpis.negative_value).toFixed(2)}`} description="Posted stock decreases" icon={ArrowDownRight} color="rose" />
                    <MetricCard title="Pending Approvals" value={kpis.pending_approvals} description="Awaiting manager review" icon={Clock} color="amber" />
                    <MetricCard title="Posted Documents" value={kpis.posted_adjustments} description="Completed postings" icon={CheckCircle2} color="blue" />
                </div>

                <DataTable
                    columns={columns}
                    data={adjustments.data}
                    getRowId={(row) => String(row.id)}
                    activeRowId={activeRowId ? String(activeRowId) : undefined}
                    onRowClick={(row) => setActiveRowId(row.id)}
                />
            </div>
        </AppLayout>
    );
}
