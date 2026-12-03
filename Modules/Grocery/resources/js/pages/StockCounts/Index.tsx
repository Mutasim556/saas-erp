import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import axios from 'axios';
import {
    CheckCircle2,
    ClipboardCheck,
    ClipboardList,
    Clock,
    Download,
    Eye,
    Filter,
    MoreHorizontal,
    Play,
    Plus,
    RefreshCw,
    RotateCcw,
    Search,
    Target,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable, DataTableColumnHeader, useActiveRow } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar } from '@/components/erp-ui';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { type PaginationMeta } from '@/components/ServerPagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface CountRow {
    id: number;
    count_number: string;
    title: string;
    count_method: string;
    movement_policy?: string;
    is_blind: boolean;
    scheduled_date: string;
    document_status: string;
    items_count: number;
    counted_items_count?: number;
    discrepancy_items_count?: number;
    recount_items_count?: number;
    warehouse?: { id: number; name: string; code?: string | null };
    created_by?: { id: number; name: string } | null;
}

interface Props {
    counts: PaginationMeta & { data: CountRow[] };
    warehouses: { id: number; name: string; code?: string | null }[];
    kpis: {
        total_counts: number;
        draft?: number;
        in_progress: number;
        pending_review: number;
        recount_required: number;
        completed: number;
        accuracy?: number | null;
    };
    filters: {
        search: string;
        status: string;
        warehouse_id?: string;
        count_method?: string;
        is_blind?: string;
        date_from?: string;
        date_to?: string;
        per_page?: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Physical Stock Counts', href: '/grocery/stock-counts' },
];

const STATUS_TABS = [
    { key: 'all', label: 'All Counts' },
    { key: 'draft', label: 'Drafts' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'pending_review', label: 'Pending Review' },
    { key: 'recount_required', label: 'Recount Required' },
    { key: 'completed', label: 'Completed' },
];

function statusClass(status: string) {
    switch (status) {
        case 'completed':
            return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
        case 'in_progress':
            return 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300';
        case 'pending_review':
            return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
        case 'recount_required':
            return 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
        default:
            return 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300';
    }
}

export default function StockCountsIndex({ counts, warehouses, kpis, filters }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || '');
    const [method, setMethod] = useState(filters.count_method || 'all');
    const [isBlind, setIsBlind] = useState(filters.is_blind || 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [perPage, setPerPage] = useState<number>(filters.per_page || counts.per_page || 10);
    const { activeRowId, activateRow } = useActiveRow<number>();

    const [detailsOpen, setDetailsOpen] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsData, setDetailsData] = useState<any>(null);
    const [detailsTab, setDetailsTab] = useState<'overview' | 'items' | 'activity'>('overview');

    const navigateWith = (page = 1, nextStatus = status, nextPerPage = perPage) => {
        router.get(
            '/grocery/stock-counts',
            {
                search: search || undefined,
                status: nextStatus !== 'all' ? nextStatus : undefined,
                warehouse_id: warehouseId || undefined,
                count_method: method !== 'all' ? method : undefined,
                is_blind: isBlind !== 'all' ? isBlind : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                per_page: nextPerPage,
                page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const clearFilters = () => {
        setSearch('');
        setStatus('all');
        setWarehouseId('');
        setMethod('all');
        setIsBlind('all');
        setDateFrom('');
        setDateTo('');
        router.get('/grocery/stock-counts', { per_page: perPage }, { preserveState: true, replace: true });
    };

    const openDetails = async (id: number) => {
        activateRow(id);
        setDetailsOpen(true);
        setDetailsLoading(true);
        setDetailsData(null);
        setDetailsTab('overview');
        try {
            const res = await axios.get(`/grocery/stock-counts/${id}`);
            setDetailsData(res.data.stockCount);
        } finally {
            setDetailsLoading(false);
        }
    };

    const activeFilterCount = [warehouseId, method !== 'all' ? method : '', isBlind !== 'all' ? isBlind : '', dateFrom, dateTo].filter(Boolean).length;
    const hasAnyFilter = Boolean(search || status !== 'all' || activeFilterCount > 0);

    const columns = useMemo<ColumnDef<CountRow>[]>(
        () => [
            {
                id: 'count_number',
                accessorKey: 'count_number',
                meta: { label: 'Count Ref' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Count Ref" />,
                cell: ({ row }) => (
                    <button
                        type="button"
                        onClick={() => void openDetails(row.original.id)}
                        className="font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                        {row.original.count_number}
                    </button>
                ),
            },
            {
                id: 'title',
                accessorKey: 'title',
                meta: { label: 'Title' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Count Title" />,
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.title}</div>
                        <div className="text-xs text-muted-foreground">{row.original.scheduled_date}</div>
                    </div>
                ),
            },
            {
                id: 'warehouse',
                accessorFn: (r) => r.warehouse?.name ?? '—',
                meta: { label: 'Warehouse' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Warehouse" />,
                cell: ({ row }) => <span className="text-xs font-medium">{row.original.warehouse?.name ?? '—'}</span>,
            },
            {
                id: 'count_method',
                accessorKey: 'count_method',
                meta: { label: 'Method & Policy' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Method" />,
                cell: ({ row }) => (
                    <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="outline" className="capitalize text-xs">
                            {row.original.count_method.replace(/_/g, ' ')}
                        </Badge>
                        {row.original.is_blind && <Badge variant="secondary" className="text-xs">Blind</Badge>}
                    </div>
                ),
            },
            {
                id: 'progress',
                meta: { label: 'Counting Progress' },
                header: 'Progress',
                cell: ({ row }) => {
                    const total = row.original.items_count || 0;
                    const counted = row.original.counted_items_count ?? 0;
                    const pct = total > 0 ? Math.round((counted / total) * 100) : 0;
                    return (
                        <div className="w-36 space-y-1">
                            <div className="flex justify-between text-[11px] text-muted-foreground">
                                <span>{counted} of {total}</span>
                                <span className="font-mono font-medium text-foreground">{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div className="h-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
                            </div>
                        </div>
                    );
                },
            },
            {
                id: 'discrepancy_items_count',
                accessorKey: 'discrepancy_items_count',
                meta: { label: 'Discrepancies' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Discrepancies" align="right" />,
                cell: ({ row }) => {
                    const d = row.original.discrepancy_items_count ?? 0;
                    return (
                        <div className="text-right font-mono text-xs">
                            {d > 0 ? <Badge variant="destructive">{d}</Badge> : <span className="text-muted-foreground">0</span>}
                        </div>
                    );
                },
            },
            {
                id: 'document_status',
                accessorKey: 'document_status',
                meta: { label: 'Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
                cell: ({ row }) => (
                    <Badge variant="outline" className={`capitalize ${statusClass(row.original.document_status)}`}>
                        {row.original.document_status.replace(/_/g, ' ')}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                enableHiding: false,
                enableSorting: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const c = row.original;
                    return (
                        <div className="flex justify-end gap-1">
                            <Button type="button" variant="ghost" size="icon" title="Details" onClick={() => void openDetails(c.id)}>
                                <Eye className="h-4 w-4" />
                            </Button>
                            {c.document_status === 'draft' && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Start Count"
                                    onClick={() => {
                                        activateRow(c.id);
                                        router.post(`/grocery/stock-counts/${c.id}/start`);
                                    }}
                                >
                                    <Play className="h-4 w-4 text-emerald-600" />
                                </Button>
                            )}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button type="button" variant="ghost" size="icon" title="More Actions">
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => void openDetails(c.id)}>
                                        <Eye className="mr-2 h-4 w-4" /> View Summary Details
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() => {
                                            activateRow(c.id);
                                            router.visit(`/grocery/stock-counts/${c.id}`);
                                        }}
                                    >
                                        <ClipboardCheck className="mr-2 h-4 w-4 text-indigo-600" /> Open Counting Workspace
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={() => {
                                            activateRow(c.id);
                                            window.open(`/grocery/stock-counts/${c.id}/pdf`, '_blank');
                                        }}
                                    >
                                        <Download className="mr-2 h-4 w-4" /> Download Count Sheet PDF
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    );
                },
            },
        ],
        [activateRow],
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Physical Stock Counts" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Physical Stock Counts"
                    description="Schedule cycle counts, enforce blind verification, reconcile movement timing, and generate G069 adjustments."
                    icon={ClipboardList}
                    accent="indigo"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{kpis.total_counts} Sessions</Badge>}
                    actions={
                        <Button size="sm" asChild>
                            <Link href="/grocery/stock-counts/create">
                                <Plus className="mr-2 h-4 w-4" /> New Stock Count
                            </Link>
                        </Button>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard
                        index={0}
                        title="Total Counts"
                        value={kpis.total_counts}
                        subtitle="All authorized stock count sessions"
                        icon={ClipboardList}
                        color="indigo"
                        active={status === 'all'}
                        onClick={() => { setStatus('all'); navigateWith(1, 'all'); }}
                    />
                    <MetricCard
                        index={1}
                        title="In Progress"
                        value={kpis.in_progress}
                        subtitle="Counting sessions currently underway"
                        icon={Clock}
                        color="blue"
                        active={status === 'in_progress'}
                        onClick={() => { setStatus('in_progress'); navigateWith(1, 'in_progress'); }}
                    />
                    <MetricCard
                        index={2}
                        title="Pending Review"
                        value={kpis.pending_review}
                        subtitle="Submitted counts awaiting verification"
                        icon={Eye}
                        color="amber"
                        active={status === 'pending_review'}
                        onClick={() => { setStatus('pending_review'); navigateWith(1, 'pending_review'); }}
                    />
                    <MetricCard
                        index={3}
                        title="Recount Required"
                        value={kpis.recount_required}
                        subtitle="Sessions requiring additional verification"
                        icon={RefreshCw}
                        color="rose"
                        active={status === 'recount_required'}
                        onClick={() => { setStatus('recount_required'); navigateWith(1, 'recount_required'); }}
                    />
                    <MetricCard
                        index={4}
                        title="Completed"
                        value={kpis.completed}
                        subtitle="Fully reconciled stock counts"
                        icon={CheckCircle2}
                        color="emerald"
                        active={status === 'completed'}
                        onClick={() => { setStatus('completed'); navigateWith(1, 'completed'); }}
                    />
                    <MetricCard
                        index={5}
                        title="Count Accuracy"
                        value={kpis.accuracy !== null && kpis.accuracy !== undefined ? `${kpis.accuracy}%` : 'Not Available'}
                        subtitle={kpis.completed > 0 ? 'Matched lines in completed counts' : 'Awaiting first completed count'}
                        icon={Target}
                        color="teal"
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap items-center gap-1.5 border-b pb-2.5">
                    {STATUS_TABS.map((tab) => (
                        <Button
                            key={tab.key}
                            type="button"
                            size="sm"
                            variant={status === tab.key ? 'default' : 'ghost'}
                            className="h-8 rounded-full px-3 text-xs"
                            onClick={() => {
                                setStatus(tab.key);
                                navigateWith(1, tab.key);
                            }}
                        >
                            {tab.label}
                        </Button>
                    ))}
                </div>

                <ErpFilterBar>
                    <div className="w-full space-y-3">
                    <div className="flex w-full flex-wrap items-center gap-3">
                        <div className="relative min-w-[240px] flex-1">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search count reference, title, notes..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && navigateWith(1)}
                                className="pl-9"
                            />
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1.5"
                            onClick={() => setShowAdvanced((v) => !v)}
                        >
                            <Filter className="h-3.5 w-3.5" />
                            Advanced Filters
                            {activeFilterCount > 0 && (
                                <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{activeFilterCount}</Badge>
                            )}
                        </Button>
                        <Button size="sm" onClick={() => navigateWith(1)}>Apply</Button>
                        <Button size="sm" variant="ghost" onClick={clearFilters}>
                            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                    {showAdvanced && (
                        <div className="grid w-full gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-5">
                            <div className="space-y-1">
                                <Label className="text-xs">Warehouse</Label>
                                <Select value={warehouseId || 'all'} onValueChange={(v) => setWarehouseId(v === 'all' ? '' : v)}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Warehouses</SelectItem>
                                        {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Counting Method</Label>
                                <Select value={method} onValueChange={setMethod}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Methods</SelectItem>
                                        <SelectItem value="full_warehouse">Full Warehouse</SelectItem>
                                        <SelectItem value="cycle_count">Cycle Count</SelectItem>
                                        <SelectItem value="category">Category</SelectItem>
                                        <SelectItem value="brand">Brand</SelectItem>
                                        <SelectItem value="selected_products">Selected Products</SelectItem>
                                        <SelectItem value="batch_wise">Batch Wise</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Blind Policy</Label>
                                <Select value={isBlind} onValueChange={setIsBlind}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All</SelectItem>
                                        <SelectItem value="1">Blind Count Only</SelectItem>
                                        <SelectItem value="0">Open Count Only</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Scheduled From</Label>
                                <Input type="date" className="h-8 text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Scheduled To</Label>
                                <Input type="date" className="h-8 text-xs" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                            </div>
                        </div>
                    )}
                    </div>
                </ErpFilterBar>

                {counts.data.length === 0 ? (
                    <EmptyState
                        icon={ClipboardCheck}
                        title={hasAnyFilter ? 'No stock counts match the active filters' : 'No Physical Stock Counts Yet'}
                        description={
                            hasAnyFilter
                                ? 'Adjust your search or status filter to view matching stock count sessions.'
                                : 'Start a physical warehouse or cycle count session to verify inventory custody and reconcile discrepancies.'
                        }
                        action={
                            hasAnyFilter ? (
                                <Button variant="outline" onClick={clearFilters}>Clear All Filters</Button>
                            ) : (
                                <Button asChild>
                                    <Link href="/grocery/stock-counts/create">
                                        <Plus className="mr-2 h-4 w-4" /> Create First Stock Count
                                    </Link>
                                </Button>
                            )
                        }
                    />
                ) : (
                    <DataTable
                        tableId="grocery_stock_counts"
                        columns={columns}
                        data={counts.data}
                        getRowId={(r) => String(r.id)}
                        manualPagination={counts.last_page !== undefined}
                        paginationMeta={counts}
                        onPageChange={(p) => navigateWith(p, status, perPage)}
                        onPerPageChange={(n) => { setPerPage(n); navigateWith(1, status, n); }}
                        defaultColumnPinning={{ left: ['count_number'], right: ['actions'] }}
                        activeRowId={activeRowId}
                    />
                )}
            </div>

            <FinancialWorkspaceDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                title={`Stock Count — ${detailsData?.count_number || ''}`}
                subtitle={detailsData ? `${detailsData.title} • ${detailsData.warehouse?.name || ''}` : 'Loading...'}
                icon={<ClipboardCheck className="h-5 w-5" />}
                isLoading={detailsLoading && !detailsData}
                footer={
                    <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex gap-2">
                            {detailsData && (
                                <>
                                    <Button size="sm" variant="outline" onClick={() => window.open(`/grocery/stock-counts/${detailsData.id}/pdf`, '_blank')}>
                                        <Download className="mr-1.5 h-4 w-4" /> Count Sheet PDF
                                    </Button>
                                    <Button size="sm" onClick={() => router.visit(`/grocery/stock-counts/${detailsData.id}`)}>
                                        <ClipboardCheck className="mr-1.5 h-4 w-4" /> Open Workspace
                                    </Button>
                                </>
                            )}
                        </div>
                        <Button type="button" variant="outline" onClick={() => setDetailsOpen(false)}>Close</Button>
                    </div>
                }
            >
                {detailsData && (
                    <div className="space-y-4 text-sm">
                        <div className="flex flex-wrap gap-1.5 border-b pb-2">
                            {[
                                { key: 'overview', label: 'Overview' },
                                { key: 'items', label: `Count Lines (${detailsData.items?.length ?? 0})` },
                                { key: 'activity', label: `History (${detailsData.audit_logs?.length ?? 0})` },
                            ].map((t) => (
                                <Button
                                    key={t.key}
                                    type="button"
                                    size="sm"
                                    variant={detailsTab === t.key ? 'default' : 'ghost'}
                                    className="h-7 px-3 text-xs"
                                    onClick={() => setDetailsTab(t.key as any)}
                                >
                                    {t.label}
                                </Button>
                            ))}
                        </div>

                        {detailsTab === 'overview' && (
                            <div className="grid grid-cols-2 gap-3 rounded-lg border p-3 text-xs sm:grid-cols-3">
                                <div><span className="text-muted-foreground">Status:</span> <span className="font-semibold capitalize">{String(detailsData.document_status).replace(/_/g, ' ')}</span></div>
                                <div><span className="text-muted-foreground">Method:</span> <span className="font-medium capitalize">{String(detailsData.count_method).replace(/_/g, ' ')}</span></div>
                                <div><span className="text-muted-foreground">Movement Policy:</span> <span className="font-medium capitalize">{String(detailsData.movement_policy).replace(/_/g, ' ')}</span></div>
                                <div><span className="text-muted-foreground">Blind Policy:</span> <span className="font-medium">{detailsData.is_blind ? 'Blind Count Enabled' : 'Open Count'}</span></div>
                                <div><span className="text-muted-foreground">Scheduled Date:</span> <span className="font-medium">{detailsData.scheduled_date}</span></div>
                                <div><span className="text-muted-foreground">Created By:</span> <span className="font-medium">{detailsData.created_by?.name || 'System'}</span></div>
                            </div>
                        )}

                        {detailsTab === 'items' && (
                            <div className="overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Product / SKU</th>
                                            {(!detailsData.is_blind || !['draft', 'scheduled', 'in_progress'].includes(detailsData.document_status)) && (
                                                <th className="px-3 py-2 text-right">Expected</th>
                                            )}
                                            <th className="px-3 py-2 text-right">Counted</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(detailsData.items || []).slice(0, 50).map((it: any) => (
                                            <tr key={it.id}>
                                                <td className="px-3 py-2">
                                                    <div className="font-medium">{it.variant?.product?.name}</div>
                                                    <div className="font-mono text-xs text-muted-foreground">{it.variant?.sku}</div>
                                                </td>
                                                {(!detailsData.is_blind || !['draft', 'scheduled', 'in_progress'].includes(detailsData.document_status)) && (
                                                    <td className="px-3 py-2 text-right font-mono">
                                                        {formatQuantity(it.expected_quantity_snapshot, it.variant?.base_unit?.short_name)}
                                                    </td>
                                                )}
                                                <td className="px-3 py-2 text-right font-mono">
                                                    {it.counted_quantity === null ? 'Uncounted' : formatQuantity(it.counted_quantity, it.variant?.base_unit?.short_name)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {detailsTab === 'activity' && (
                            <div className="space-y-2">
                                {(detailsData.audit_logs || []).map((log: any) => (
                                    <div key={log.id} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                                        <div>
                                            <span className="font-semibold capitalize">{String(log.event || '').replace(/_/g, ' ')}</span>
                                            <span className="ml-2 text-muted-foreground">by {log.actor?.name || 'System'}</span>
                                        </div>
                                        <span className="text-muted-foreground">{log.created_at}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
