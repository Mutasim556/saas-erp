import { Head, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, CheckCircle2, FileText, PackageCheck, RotateCcw, Truck } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { StatCard as MetricCard } from '@/components/stat-card';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface CustodyRow {
    id: number;
    custody_status: string;
    dispatched_quantity: string;
    remaining_quantity: string;
    allocated_carrying_value: string;
    remaining_carrying_value: string;
    transfer?: { id: number; transfer_number: string };
    dispatch?: { id: number; dispatch_number: string };
    source_warehouse?: { name: string };
    destination_warehouse?: { name: string };
    variant?: { sku: string; name?: string | null; product?: { name: string } };
}

interface Props {
    custodies: { data: CustodyRow[]; current_page: number; last_page: number; per_page: number; total: number };
    discrepancies: any[];
    kpis: {
        active_shipments: number;
        in_transit_value: string;
        awaiting_receipt: number;
        partially_received: number;
        received_today: number;
        unresolved_discrepancies: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'In-Transit Stock', href: '/grocery/in-transit-stock' },
];

export default function InTransitIndex({ custodies, kpis }: Props) {
    const [activeRowId, setActiveRowId] = useState<number | null>(null);

    const columns: ColumnDef<CustodyRow>[] = [
        {
            accessorKey: 'dispatch.dispatch_number',
            header: 'Dispatch Ref',
            cell: ({ row }) => <span className="font-mono font-medium">{row.original.dispatch?.dispatch_number}</span>,
        },
        {
            accessorKey: 'transfer.transfer_number',
            header: 'Transfer Ref',
            cell: ({ row }) => <span className="font-mono text-xs">{row.original.transfer?.transfer_number}</span>,
        },
        {
            accessorKey: 'variant.product.name',
            header: 'Product',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.variant?.product?.name}</div>
                    <div className="text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                </div>
            ),
        },
        {
            header: 'Route',
            cell: ({ row }) => (
                <span className="text-xs">
                    {row.original.source_warehouse?.name} → {row.original.destination_warehouse?.name}
                </span>
            ),
        },
        {
            accessorKey: 'remaining_quantity',
            header: 'Remaining Qty',
            cell: ({ row }) => <span className="font-mono">{Number(row.original.remaining_quantity).toFixed(2)}</span>,
        },
        {
            accessorKey: 'remaining_carrying_value',
            header: 'Carrying Value',
            cell: ({ row }) => <span className="font-mono">BDT {Number(row.original.remaining_carrying_value).toFixed(2)}</span>,
        },
        {
            accessorKey: 'custody_status',
            header: 'Status',
            cell: ({ row }) => <Badge variant="secondary">{row.original.custody_status}</Badge>,
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    {row.original.dispatch?.id && (
                        <Button
                            variant="ghost"
                            size="icon"
                            title="Dispatch Challan PDF"
                            onClick={() => {
                                setActiveRowId(row.original.id);
                                window.open(`/grocery/stock-transfer-dispatches/${row.original.dispatch?.id}/pdf`, '_blank');
                            }}
                        >
                            <FileText className="h-4 w-4" />
                        </Button>
                    )}
                    {Number(row.original.remaining_quantity) > 0 && (
                        <Button
                            variant="ghost"
                            size="icon"
                            title="Return to Source"
                            onClick={() => {
                                setActiveRowId(row.original.id);
                                router.post(`/grocery/in-transit-custodies/${row.original.id}/return`);
                            }}
                        >
                            <RotateCcw className="h-4 w-4 text-amber-600" />
                        </Button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="In-Transit Stock" />
            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="In-Transit Inventory & Reconciliation"
                    description="Track active stock dispatches, transit custody carrying values, and transfer receiving."
                    icon={Truck}
                    accent="blue"
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <MetricCard title="Active Shipments" value={kpis.active_shipments} description="Posted dispatches" icon={Truck} color="indigo" />
                    <MetricCard title="In-Transit Value" value={`BDT ${Number(kpis.in_transit_value).toFixed(2)}`} description="Carrying value in transit" icon={PackageCheck} color="blue" />
                    <MetricCard title="Awaiting Receipt" value={kpis.awaiting_receipt} description="Unreceived custody lines" icon={PackageCheck} color="violet" />
                    <MetricCard title="Received Today" value={kpis.received_today} description="Posted receipts today" icon={CheckCircle2} color="emerald" />
                    <MetricCard title="Unresolved Discrepancies" value={kpis.unresolved_discrepancies} description="Pending investigation" icon={AlertTriangle} color="rose" />
                </div>

                <DataTable
                    columns={columns}
                    data={custodies.data}
                    getRowId={(row) => String(row.id)}
                    activeRowId={activeRowId ? String(activeRowId) : undefined}
                    onRowClick={(row) => setActiveRowId(row.id)}
                />
            </div>
        </AppLayout>
    );
}
