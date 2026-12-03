import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, CheckCircle2, ClipboardList, Eye, Plus, RotateCcw, ShieldAlert, Trash2, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { DamagedStockDetailsDialog } from '../../components/damaged-stock/DamagedStockDetailsDialog';
import { formatBdt } from '../../components/pos/PosTypes';

interface DamageReportRow {
    id: number;
    damage_number: string;
    report_date: string;
    source_type: string;
    document_status: string;
    disposition_status: string;
    total_carrying_value: string;
    total_written_off_value: string;
    lines_count: number;
    warehouse?: { id: number; name: string } | null;
    reported_by?: { id: number; name: string } | null;
}

interface Props {
    reports: {
        data: DamageReportRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from?: number | null;
        to?: number | null;
    };
    kpis: {
        total_reports: number;
        awaiting_inspection: number;
        quarantined: number;
        inspected: number;
        closed: number;
        written_off_value: string;
        unresolved_carrying_value: string;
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
    { key: 'all', label: 'All Reports' },
    { key: 'draft', label: 'Drafts' },
    { key: 'quarantined', label: 'Quarantined' },
    { key: 'inspected', label: 'Inspected' },
    { key: 'approved', label: 'Approved' },
    { key: 'closed', label: 'Closed' },
] as const;

export default function DamagedStockIndex({ reports, kpis, filters, warehouses }: Props) {
    const [tab, setTab] = useState(filters.tab ?? 'all');
    const [search, setSearch] = useState(filters.search ?? '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id ?? 'all');
    const [activeId, setActiveId] = useState<number | null>(null);
    const [detailsId, setDetailsId] = useState<number | null>(null);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/damaged-stock',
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

    const columns = useMemo<ColumnDef<DamageReportRow>[]>(
        () => [
            {
                accessorKey: 'damage_number',
                header: 'Damage Ref',
                cell: ({ row }) => <span className="font-mono font-bold text-rose-700 dark:text-rose-300">{row.original.damage_number}</span>,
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
                accessorKey: 'total_carrying_value',
                header: 'Carrying Value',
                cell: ({ row }) => <span className="font-mono font-semibold">{formatBdt(row.original.total_carrying_value)}</span>,
            },
            {
                accessorKey: 'total_written_off_value',
                header: 'Written Off',
                cell: ({ row }) => <span className="font-mono text-rose-700 dark:text-rose-400">{formatBdt(row.original.total_written_off_value)}</span>,
            },
            {
                id: 'reported_by',
                header: 'Reported By',
                cell: ({ row }) => row.original.reported_by?.name ?? '—',
            },
            {
                accessorKey: 'report_date',
                header: 'Date',
                cell: ({ row }) => <span className="font-mono text-xs">{String(row.original.report_date).slice(0, 10)}</span>,
            },
            {
                accessorKey: 'document_status',
                header: 'Status',
                cell: ({ row }) => <Badge variant="outline" className="capitalize">{String(row.original.document_status).replace(/_/g, ' ')}</Badge>,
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
                { title: 'Damaged Stock', href: '/grocery/damaged-stock' },
            ]}
        >
            <Head title="Damaged Stock Management" />

            <div className="space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">Damaged Stock Management</h1>
                        <p className="text-xs text-muted-foreground">
                            Track damaged inventory, inspections, recovery, supplier returns and authorized losses.
                        </p>
                    </div>
                    <Button type="button" size="sm" asChild className="bg-rose-600 text-white hover:bg-rose-700">
                        <Link href="/grocery/damaged-stock/create">
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> Report Damage
                        </Link>
                    </Button>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard
                        title="Total Damage Reports"
                        value={String(kpis.total_reports)}
                        description="All recorded damage reports"
                        icon={ClipboardList}
                        color="indigo"
                        onClick={() => {
                            setTab('all');
                            applyFilters({ tab: 'all', page: 1 });
                        }}
                    />
                    <MetricCard
                        title="Awaiting Inspection"
                        value={String(kpis.awaiting_inspection)}
                        description="Reports requiring inspection"
                        icon={AlertTriangle}
                        color="amber"
                        onClick={() => {
                            setTab('draft');
                            applyFilters({ tab: 'draft', page: 1 });
                        }}
                    />
                    <MetricCard
                        title="Quarantined Reports"
                        value={String(kpis.quarantined)}
                        description="Reports with restricted stock"
                        icon={ShieldAlert}
                        color="teal"
                        onClick={() => {
                            setTab('quarantined');
                            applyFilters({ tab: 'quarantined', page: 1 });
                        }}
                    />
                    <MetricCard
                        title="Resolved Reports"
                        value={String(kpis.closed)}
                        description="Fully resolved damage reports"
                        icon={CheckCircle2}
                        color="emerald"
                        onClick={() => {
                            setTab('closed');
                            applyFilters({ tab: 'closed', page: 1 });
                        }}
                    />
                    <MetricCard
                        title="Unresolved Carrying Value"
                        value={formatBdt(kpis.unresolved_carrying_value)}
                        description="Known value of unresolved stock"
                        icon={Wallet}
                        color="violet"
                    />
                    <MetricCard
                        title="Posted Damage Loss"
                        value={formatBdt(kpis.written_off_value)}
                        description="Actual posted write-off value"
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
                        placeholder="Search damage ref, product, SKU..."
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
                    tableId="grocery-damaged-stock"
                    columns={columns}
                    data={reports.data}
                    getRowId={(r: DamageReportRow) => String(r.id)}
                    activeRowId={activeId ? String(activeId) : null}
                    manualPagination={true}
                    paginationMeta={{
                        current_page: reports.current_page,
                        last_page: reports.last_page,
                        per_page: reports.per_page,
                        total: reports.total,
                        from: reports.from ?? null,
                        to: reports.to ?? null,
                    }}
                    onPageChange={(page) => applyFilters({ page })}
                    onPerPageChange={(per_page) => applyFilters({ per_page, page: 1 })}
                />
            </div>

            <DamagedStockDetailsDialog
                open={detailsId !== null}
                onOpenChange={(v) => {
                    if (!v) setDetailsId(null);
                }}
                reportId={detailsId}
                onMutated={() => applyFilters({ page: reports.current_page })}
            />
        </AppLayout>
    );
}
