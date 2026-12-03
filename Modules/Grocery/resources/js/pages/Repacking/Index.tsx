import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ColumnDef } from '@tanstack/react-table';
import {
    BarChart3,
    CheckCircle,
    Clock,
    Eye,
    Layers,
    PackageOpen,
    Plus,
    RefreshCw,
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
import RepackingDetailsDialog from './RepackingDetailsDialog';
import RepackingTemplatesDialog from './RepackingTemplatesDialog';

interface RepackingIndexProps {
    orders: {
        data: any[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    kpis: {
        total_orders: number;
        in_progress: number;
        pending_approval: number;
        completed_orders: number;
        finished_value: number;
        waste_loss: number;
    };
    warehouses: Array<{ id: number; name: string }>;
    templates: Array<{ id: number; code: string; name: string }>;
    filters: {
        status: string;
        warehouse_id: string;
        template_id: string;
        search: string;
        per_page: number;
    };
}

const STATUS_TABS = [
    { key: 'all', label: 'All Orders' },
    { key: 'draft', label: 'Drafts' },
    { key: 'pending_approval', label: 'Pending Approval' },
    { key: 'approved', label: 'Approved' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'posted', label: 'Completed' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'cancelled', label: 'Cancelled' },
];

export default function RepackingIndex({ orders, kpis, warehouses, templates, filters }: RepackingIndexProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || '');
    const [templateId, setTemplateId] = useState(filters.template_id || '');
    const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [templatesOpen, setTemplatesOpen] = useState(false);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/repacking',
            {
                status: overrides.status ?? filters.status,
                warehouse_id: overrides.warehouse_id ?? warehouseId,
                template_id: overrides.template_id ?? templateId,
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

    const templateOptions = useMemo(
        () => [{ value: '', label: 'All Templates' }, ...templates.map((t) => ({ value: String(t.id), label: `${t.code} — ${t.name}` }))],
        [templates]
    );

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: 'repack_ref',
            header: 'Repacking Ref',
            cell: ({ row }) => (
                <button
                    type="button"
                    className="font-mono text-xs font-semibold text-primary hover:underline"
                    onClick={() => {
                        setSelectedOrderId(row.original.id);
                        setDetailsOpen(true);
                    }}
                >
                    {row.original.repack_ref}
                </button>
            ),
        },
        {
            accessorKey: 'warehouse',
            header: 'Warehouse',
            cell: ({ row }) => row.original.warehouse?.name || '—',
        },
        {
            accessorKey: 'source_lines_count',
            header: 'Inputs',
            cell: ({ row }) => row.original.source_lines_count ?? 0,
        },
        {
            accessorKey: 'output_lines_count',
            header: 'Outputs',
            cell: ({ row }) => row.original.output_lines_count ?? 0,
        },
        {
            accessorKey: 'total_finished_value',
            header: 'Finished Value',
            cell: ({ row }) => (
                <span className="font-semibold text-violet-600">
                    {formatBdt(Number(row.original.total_finished_value || 0))}
                </span>
            ),
        },
        {
            accessorKey: 'total_waste_loss',
            header: 'Waste Loss',
            cell: ({ row }) => (
                <span className="text-rose-600">{formatBdt(Number(row.original.total_waste_loss || 0))}</span>
            ),
        },
        {
            accessorKey: 'repack_date',
            header: 'Date',
            cell: ({ row }) => row.original.repack_date,
        },
        {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => {
                const s = row.original.status;
                const variant = s === 'posted' ? 'default' : s === 'rejected' ? 'destructive' : 'secondary';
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
                        setSelectedOrderId(row.original.id);
                        setDetailsOpen(true);
                    }}
                >
                    <Eye className="mr-1 h-3.5 w-3.5" />
                    Details
                </Button>
            ),
        },
    ];

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Repacking', href: '/grocery/repacking' },
            ]}
        >
            <Head title="Product Repacking & Bulk-to-Retail Conversion" />

            <div className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Product Repacking</h1>
                        <p className="text-sm text-muted-foreground">
                            Convert bulk inventory into retail-ready products with exact quantity reconciliation and acquisition-based costing.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setTemplatesOpen(true)}>
                            <Layers className="mr-1.5 h-4 w-4" />
                            Repacking Templates
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/repacking/reports">
                                <BarChart3 className="mr-1.5 h-4 w-4" />
                                Repacking Reports
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href="/grocery/repacking/create">
                                <Plus className="mr-1.5 h-4 w-4" />
                                New Repacking Order
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid>
                    <MetricCard
                        title="Total Repacking Orders"
                        description="All recorded repacking orders"
                        value={kpis.total_orders}
                        color="indigo"
                        icon={PackageOpen}
                    />
                    <MetricCard
                        title="In Progress"
                        description="Active processing orders"
                        value={kpis.in_progress}
                        color="blue"
                        icon={RefreshCw}
                    />
                    <MetricCard
                        title="Pending Approval"
                        description="Orders awaiting review"
                        value={kpis.pending_approval}
                        color="amber"
                        icon={Clock}
                    />
                    <MetricCard
                        title="Completed Orders"
                        description="Successfully posted repacking"
                        value={kpis.completed_orders}
                        color="emerald"
                        icon={CheckCircle}
                    />
                    <MetricCard
                        title="Finished Inventory Value"
                        description="Carrying value produced within the selected period"
                        value={formatBdt(kpis.finished_value)}
                        color="violet"
                        icon={Wallet}
                    />
                    <MetricCard
                        title="Posted Repacking Waste"
                        description="Actual repacking-related waste loss"
                        value={formatBdt(kpis.waste_loss)}
                        color="rose"
                        icon={Trash2}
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
                        placeholder="Search ref, source or finished product..."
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
                        options={templateOptions}
                        value={templateId}
                        onValueChange={(v) => {
                            setTemplateId(v || '');
                            applyFilters({ template_id: v || '', page: 1 });
                        }}
                        placeholder="All Templates"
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
                                setTemplateId('');
                                router.get('/grocery/repacking');
                            }}
                        >
                            Reset
                        </Button>
                    </div>
                </div>

                <DataTable
                    columns={columns}
                    data={orders.data}
                    manualPagination
                    pageCount={orders.last_page}
                    pageIndex={orders.current_page - 1}
                    pageSize={orders.per_page}
                    totalRecords={orders.total}
                    onPaginationChange={(pageIndex, pageSize) => {
                        applyFilters({ page: pageIndex + 1, per_page: pageSize });
                    }}
                />
            </div>

            <RepackingDetailsDialog
                orderId={selectedOrderId}
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                onUpdated={() => router.reload({ only: ['orders', 'kpis'] })}
            />

            <RepackingTemplatesDialog
                open={templatesOpen}
                onOpenChange={setTemplatesOpen}
                onUpdated={() => router.reload({ only: ['templates'] })}
            />
        </AppLayout>
    );
}
