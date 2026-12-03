import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    BarChart3,
    CheckCircle2,
    ClipboardList,
    Eye,
    Plus,
    RotateCcw,
    Settings2,
    Trash2,
    Wallet,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatBdt } from '../../components/pos/PosTypes';
import WastageDetailsDialog from './WastageDetailsDialog';
import WasteReasonsDialog from './WasteReasonsDialog';

interface WastageIndexProps {
    reports: {
        data: any[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number | null;
        to: number | null;
    };
    kpis: {
        total_reports: number;
        pending_approval: number;
        restricted_qty: number;
        recovered_qty: number;
        disposed_qty: number;
        total_loss_value: number;
    };
    warehouses: Array<{ id: number; name: string }>;
    reasons: Array<{ id: number; code: string; name: string; name_bn?: string }>;
    filters: {
        status: string;
        warehouse_id: string;
        waste_reason_id: string;
        search: string;
        per_page: number;
    };
}

const STATUS_TABS = [
    { key: 'all', label: 'All Reports' },
    { key: 'draft', label: 'Drafts' },
    { key: 'pending_approval', label: 'Pending Approval' },
    { key: 'approved', label: 'Approved' },
    { key: 'posted', label: 'Posted' },
    { key: 'rejected', label: 'Rejected' },
];

export default function WastageIndex({ reports, kpis, warehouses, reasons, filters }: WastageIndexProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || '');
    const [reasonId, setReasonId] = useState(filters.waste_reason_id || '');
    const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [reasonsOpen, setReasonsOpen] = useState(false);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/wastage',
            {
                status: overrides.status ?? filters.status,
                warehouse_id: overrides.warehouse_id ?? warehouseId,
                waste_reason_id: overrides.waste_reason_id ?? reasonId,
                search: overrides.search ?? search,
                per_page: overrides.per_page ?? filters.per_page,
                page: overrides.page ?? 1,
            },
            { preserveState: true, replace: true }
        );
    };

    const warehouseOptions = useMemo(
        () => [{ value: '', label: 'All Warehouses' }, ...warehouses.map((w) => ({ value: String(w.id), label: w.name }))],
        [warehouses]
    );

    const reasonOptions = useMemo(
        () => [
            { value: '', label: 'All Waste Reasons' },
            ...reasons.map((r) => ({ value: String(r.id), label: r.name_bn ? `${r.name} (${r.name_bn})` : r.name })),
        ],
        [reasons]
    );

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: 'waste_ref',
            header: 'Waste Ref',
            cell: ({ row }) => (
                <button
                    type="button"
                    className="font-mono text-xs font-semibold text-primary hover:underline"
                    onClick={() => {
                        setSelectedReportId(row.original.id);
                        setDetailsOpen(true);
                    }}
                >
                    {row.original.waste_ref}
                </button>
            ),
        },
        {
            accessorKey: 'warehouse',
            header: 'Warehouse',
            cell: ({ row }) => row.original.warehouse?.name || '—',
        },
        {
            accessorKey: 'waste_mode',
            header: 'Mode',
            cell: ({ row }) => (
                <Badge variant="outline" className="text-xs">
                    {row.original.waste_mode === 'existing_physical_waste' ? 'Restricted Waste' : 'Confirmed Loss'}
                </Badge>
            ),
        },
        {
            accessorKey: 'lines_count',
            header: 'Lines',
            cell: ({ row }) => row.original.lines_count ?? 0,
        },
        {
            accessorKey: 'total_quantity',
            header: 'Total Qty',
            cell: ({ row }) => Number(row.original.total_quantity || 0).toFixed(3),
        },
        {
            accessorKey: 'total_loss_value',
            header: 'Loss Value',
            cell: ({ row }) => (
                <span className="font-medium text-rose-600">{formatBdt(Number(row.original.total_loss_value || 0))}</span>
            ),
        },
        {
            accessorKey: 'report_date',
            header: 'Date',
            cell: ({ row }) => row.original.report_date,
        },
        {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => {
                const s = row.original.status;
                const variant =
                    s === 'posted' ? 'default' : s === 'rejected' ? 'destructive' : 'secondary';
                return (
                    <Badge variant={variant} className="capitalize text-xs">
                        {s.replace('_', ' ')}
                    </Badge>
                );
            },
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                        setSelectedReportId(row.original.id);
                        setDetailsOpen(true);
                    }}
                >
                    <Eye className="mr-1 h-3.5 w-3.5" />
                    View
                </Button>
            ),
        },
    ];

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Waste Management', href: '/grocery/wastage' },
            ]}
        >
            <Head title="Waste Management & Operational Losses" />

            <div className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Waste Management & Inventory Losses</h1>
                        <p className="text-sm text-muted-foreground">
                            Track operational spoilage, shrinkage, restricted waste recovery, and confirmed physical losses.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setReasonsOpen(true)}>
                            <Settings2 className="mr-1.5 h-4 w-4" />
                            Waste Reasons
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/wastage/reports">
                                <BarChart3 className="mr-1.5 h-4 w-4" />
                                Wastage Analytics
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href="/grocery/wastage/create">
                                <Plus className="mr-1.5 h-4 w-4" />
                                Record Waste
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid>
                    <MetricCard
                        title="Total Reports"
                        description="All recorded waste & loss reports"
                        value={kpis.total_reports}
                        color="indigo"
                        icon={ClipboardList}
                    />
                    <MetricCard
                        title="Pending Approval"
                        description="Draft & awaiting manager review"
                        value={kpis.pending_approval}
                        color="amber"
                        icon={AlertTriangle}
                    />
                    <MetricCard
                        title="Restricted Waste Qty"
                        description="Currently held in wastage quarantine"
                        value={kpis.restricted_qty.toFixed(3)}
                        color="blue"
                        icon={Trash2}
                    />
                    <MetricCard
                        title="Recovered Qty"
                        description="Returned to saleable inventory"
                        value={kpis.recovered_qty.toFixed(3)}
                        color="emerald"
                        icon={RotateCcw}
                    />
                    <MetricCard
                        title="Disposed Qty"
                        description="Confirmed & posted physical loss"
                        value={kpis.disposed_qty.toFixed(3)}
                        color="slate"
                        icon={CheckCircle2}
                    />
                    <MetricCard
                        title="Total Loss Value"
                        description="Posted acquisition-cost wastage loss"
                        value={formatBdt(kpis.total_loss_value)}
                        color="rose"
                        icon={Wallet}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-1.5">
                    {STATUS_TABS.map((tab) => (
                        <Button
                            key={tab.key}
                            size="sm"
                            variant={filters.status === tab.key ? 'default' : 'outline'}
                            onClick={() => applyFilters({ status: tab.key, page: 1 })}
                        >
                            {tab.label}
                        </Button>
                    ))}
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-lg border bg-card p-3 sm:grid-cols-4">
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyFilters({ page: 1 })}
                        placeholder="Search waste ref, product, SKU..."
                    />
                    <SearchableSelect
                        options={warehouseOptions}
                        value={warehouseId}
                        onValueChange={(v) => {
                            setWarehouseId(v || '');
                            applyFilters({ warehouse_id: v || '', page: 1 });
                        }}
                        placeholder="All Warehouses"
                    />
                    <SearchableSelect
                        options={reasonOptions}
                        value={reasonId}
                        onValueChange={(v) => {
                            setReasonId(v || '');
                            applyFilters({ waste_reason_id: v || '', page: 1 });
                        }}
                        placeholder="All Waste Reasons"
                    />
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => applyFilters({ page: 1 })}>
                            Apply
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setSearch('');
                                setWarehouseId('');
                                setReasonId('');
                                router.get('/grocery/wastage');
                            }}
                        >
                            Reset
                        </Button>
                    </div>
                </div>

                <DataTable
                    columns={columns}
                    data={reports.data}
                    manualPagination
                    pageCount={reports.last_page}
                    pageIndex={reports.current_page - 1}
                    pageSize={reports.per_page}
                    totalRecords={reports.total}
                    onPaginationChange={(pageIndex, pageSize) => {
                        applyFilters({ page: pageIndex + 1, per_page: pageSize });
                    }}
                />
            </div>

            <WastageDetailsDialog
                reportId={selectedReportId}
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                onUpdated={() => router.reload({ only: ['reports', 'kpis'] })}
            />

            <WasteReasonsDialog
                open={reasonsOpen}
                onOpenChange={setReasonsOpen}
                onUpdated={() => router.reload({ only: ['reasons'] })}
            />
        </AppLayout>
    );
}
