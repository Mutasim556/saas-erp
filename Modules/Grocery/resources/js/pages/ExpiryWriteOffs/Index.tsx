import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, CalendarClock, CalendarX, CheckCircle2, ClipboardList, Clock, Eye, Plus, Trash2, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { ExpiryWriteOffDetailsDialog } from '../../components/expiry-write-offs/ExpiryWriteOffDetailsDialog';
import { formatBdt } from '../../components/pos/PosTypes';

interface ExpiryWriteOffRow {
    id: number;
    write_off_number: string;
    request_date: string;
    document_status: string;
    approval_status: string;
    disposal_status: string;
    total_provisional_value: string;
    total_posted_loss: string;
    lines_count: number;
    warehouse?: { id: number; name: string } | null;
    requested_by?: { id: number; name: string } | null;
}

interface Props {
    writeOffs: {
        data: ExpiryWriteOffRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from?: number | null;
        to?: number | null;
    };
    kpis: {
        total_requests: number;
        pending_approval: number;
        approved: number;
        completed: number;
        total_posted_loss: string;
        restricted_expired_locations: number;
    };
    filters: {
        tab: string;
        search: string;
        warehouse_id: string;
        per_page: number;
    };
    warehouses: Array<{ id: number; name: string }>;
}

const TABS = [
    { key: 'all', label: 'All Requests' },
    { key: 'draft', label: 'Drafts' },
    { key: 'approved', label: 'Approved' },
    { key: 'posted', label: 'Completed' },
    { key: 'rejected', label: 'Rejected' },
] as const;

export default function ExpiryWriteOffsIndex({ writeOffs, kpis, filters, warehouses }: Props) {
    const [tab, setTab] = useState(filters.tab ?? 'all');
    const [search, setSearch] = useState(filters.search ?? '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id ?? 'all');
    const [activeId, setActiveId] = useState<number | null>(null);
    const [detailsId, setDetailsId] = useState<number | null>(null);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/expiry-write-offs',
            {
                tab: overrides.tab ?? tab,
                search: overrides.search ?? search,
                warehouse_id: overrides.warehouse_id ?? warehouseId,
                per_page: overrides.per_page ?? filters.per_page,
                page: overrides.page ?? 1,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const columns = useMemo<ColumnDef<ExpiryWriteOffRow>[]>(
        () => [
            {
                accessorKey: 'write_off_number',
                header: 'Write-off Ref',
                cell: ({ row }) => <span className="font-mono font-bold text-rose-700 dark:text-rose-300">{row.original.write_off_number}</span>,
            },
            {
                id: 'warehouse',
                header: 'Warehouse',
                cell: ({ row }) => row.original.warehouse?.name ?? '—',
            },
            {
                accessorKey: 'lines_count',
                header: 'Lines',
                cell: ({ row }) => <span className="font-mono">{row.original.lines_count}</span>,
            },
            {
                accessorKey: 'total_provisional_value',
                header: 'Provisional Value',
                cell: ({ row }) => <span className="font-mono">{formatBdt(row.original.total_provisional_value)}</span>,
            },
            {
                accessorKey: 'total_posted_loss',
                header: 'Posted Loss',
                cell: ({ row }) => <span className="font-mono font-bold text-rose-700 dark:text-rose-400">{formatBdt(row.original.total_posted_loss)}</span>,
            },
            {
                accessorKey: 'request_date',
                header: 'Date',
                cell: ({ row }) => <span className="font-mono text-xs">{String(row.original.request_date).slice(0, 10)}</span>,
            },
            {
                accessorKey: 'approval_status',
                header: 'Status',
                cell: ({ row }) => (
                    <div className="flex flex-col gap-1">
                        <Badge variant="outline" className="w-fit capitalize">{row.original.approval_status}</Badge>
                        <span className="text-[10px] capitalize text-muted-foreground">{String(row.original.disposal_status).replace(/_/g, ' ')}</span>
                    </div>
                ),
            },
            {
                id: 'actions',
                header: 'Actions',
                cell: ({ row }) => (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setActiveId(row.original.id);
                            setDetailsId(row.original.id);
                        }}
                    >
                        <Eye className="mr-1 h-3.5 w-3.5" /> Details
                    </Button>
                ),
            },
        ],
        [],
    );

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Expired Stock & Write-offs', href: '/grocery/expiry-write-offs' },
            ]}
        >
            <Head title="Expired Stock & Write-offs" />

            <div className="space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">Expired Stock & Write-offs</h1>
                        <p className="text-xs text-muted-foreground">
                            Manage expired inventory, supplier returns, disposal approvals and acquisition-based stock losses.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" variant="outline" asChild>
                            <Link href="/grocery/expiry">View Expiry Monitoring</Link>
                        </Button>
                        <Button type="button" size="sm" asChild className="bg-rose-600 text-white hover:bg-rose-700">
                            <Link href="/grocery/expiry-write-offs/create">
                                <Plus className="mr-1.5 h-3.5 w-3.5" /> New Write-off Request
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard
                        title="Expired Batch Locations"
                        value={String(kpis.restricted_expired_locations)}
                        description="Expired inventory locations"
                        icon={CalendarX}
                        color="indigo"
                    />
                    <MetricCard
                        title="Total Write-off Requests"
                        value={String(kpis.total_requests)}
                        description="All recorded requests"
                        icon={ClipboardList}
                        color="blue"
                        onClick={() => {
                            setTab('all');
                            applyFilters({ tab: 'all', page: 1 });
                        }}
                    />
                    <MetricCard
                        title="Pending Approval"
                        value={String(kpis.pending_approval)}
                        description="Requests awaiting authorization"
                        icon={Clock}
                        color="amber"
                        onClick={() => {
                            setTab('draft');
                            applyFilters({ tab: 'draft', page: 1 });
                        }}
                    />
                    <MetricCard
                        title="Completed Write-offs"
                        value={String(kpis.completed)}
                        description="Successfully posted write-offs"
                        icon={CheckCircle2}
                        color="emerald"
                        onClick={() => {
                            setTab('posted');
                            applyFilters({ tab: 'posted', page: 1 });
                        }}
                    />
                    <MetricCard
                        title="Unresolved Carrying Value"
                        value={formatBdt(kpis.total_posted_loss)}
                        description="Known value awaiting resolution"
                        icon={Wallet}
                        color="violet"
                    />
                    <MetricCard
                        title="Posted Expiry Loss"
                        value={formatBdt(kpis.total_posted_loss)}
                        description="Actual acquisition value written off"
                        icon={Trash2}
                        color="rose"
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap items-center gap-1.5">
                    {TABS.map((t) => (
                        <Button
                            key={t.key}
                            type="button"
                            size="sm"
                            variant={tab === t.key ? 'default' : 'outline'}
                            className="h-8 text-xs"
                            onClick={() => {
                                setTab(t.key);
                                applyFilters({ tab: t.key, page: 1 });
                            }}
                        >
                            {t.label}
                        </Button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyFilters({ search, page: 1 })}
                        placeholder="Search write-off ref, product, SKU..."
                        className="h-8 max-w-xs text-xs"
                    />
                    <select
                        value={warehouseId}
                        onChange={(e) => {
                            setWarehouseId(e.target.value);
                            applyFilters({ warehouse_id: e.target.value, page: 1 });
                        }}
                        className="h-8 rounded-md border bg-background px-2 text-xs"
                    >
                        <option value="all">All Warehouses</option>
                        {warehouses.map((w) => (
                            <option key={w.id} value={String(w.id)}>{w.name}</option>
                        ))}
                    </select>
                    <Button type="button" size="sm" variant="secondary" className="h-8 text-xs" onClick={() => applyFilters({ page: 1 })}>
                        Apply
                    </Button>
                </div>

                <DataTable
                    tableId="grocery-expiry-write-offs"
                    columns={columns}
                    data={writeOffs.data}
                    getRowId={(r: ExpiryWriteOffRow) => String(r.id)}
                    activeRowId={activeId ? String(activeId) : null}
                    manualPagination={true}
                    paginationMeta={{
                        current_page: writeOffs.current_page,
                        last_page: writeOffs.last_page,
                        per_page: writeOffs.per_page,
                        total: writeOffs.total,
                        from: writeOffs.from ?? null,
                        to: writeOffs.to ?? null,
                    }}
                    onPageChange={(page) => applyFilters({ page })}
                    onPerPageChange={(per_page) => applyFilters({ per_page, page: 1 })}
                />
            </div>

            <ExpiryWriteOffDetailsDialog
                open={detailsId !== null}
                onOpenChange={(v) => {
                    if (!v) setDetailsId(null);
                }}
                writeOffId={detailsId}
                onMutated={() => applyFilters({ page: writeOffs.current_page })}
            />
        </AppLayout>
    );
}
