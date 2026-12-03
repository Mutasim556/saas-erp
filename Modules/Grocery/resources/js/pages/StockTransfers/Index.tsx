import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import axios from 'axios';
import {
    AlertTriangle,
    ArrowLeftRight,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    FileText,
    Filter,
    MoreHorizontal,
    PackageCheck,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Send,
    Truck,
    XCircle,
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
import { formatBdt, formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface WarehouseOption {
    id: number;
    name: string;
    code?: string | null;
    shop?: { id: number; name: string } | null;
}

interface Props {
    transfers: PaginationMeta & { data: any[] };
    warehouses: WarehouseOption[];
    kpis: {
        total: number;
        draft: number;
        pending_approval: number;
        approved: number;
        in_transit: number;
        partially_received: number;
        completed: number;
        discrepancies: number;
        rejected_cancelled: number;
    };
    filters: {
        search: string;
        status: string;
        source_warehouse_id?: string;
        destination_warehouse_id?: string;
        date_from?: string;
        date_to?: string;
        per_page?: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory', href: '/grocery/inventory' },
    { title: 'Stock Transfers', href: '/grocery/stock-transfers' },
];

const STATUS_TABS = [
    { key: 'all', label: 'All Transfers' },
    { key: 'draft', label: 'Drafts' },
    { key: 'pending_approval', label: 'Pending Approval' },
    { key: 'approved', label: 'Approved' },
    { key: 'in_transit', label: 'In Transit' },
    { key: 'partially_received', label: 'Partially Received' },
    { key: 'completed', label: 'Completed' },
    { key: 'discrepancies', label: 'Discrepancies' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'cancelled', label: 'Cancelled' },
];

function statusBadgeClass(status?: string | null) {
    switch (status) {
        case 'approved':
        case 'received':
        case 'closed':
        case 'reconciled':
            return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
        case 'submitted':
        case 'pending_approval':
        case 'partially_received':
            return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
        case 'in_transit':
        case 'dispatched':
            return 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300';
        case 'rejected':
        case 'cancelled':
        case 'discrepancy':
            return 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
        default:
            return 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300';
    }
}

export default function StockTransfersIndex({ transfers, warehouses, kpis, filters }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [sourceWh, setSourceWh] = useState(filters.source_warehouse_id || '');
    const [destWh, setDestWh] = useState(filters.destination_warehouse_id || '');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [perPage, setPerPage] = useState<number>(filters.per_page || transfers.per_page || 10);
    const { activeRowId, activateRow } = useActiveRow<number>();

    const [detailsOpen, setDetailsOpen] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsData, setDetailsData] = useState<any>(null);
    const [detailsTab, setDetailsTab] = useState<'overview' | 'products' | 'dispatches' | 'activity'>('overview');

    const navigateWith = (page = 1, nextStatus = status, nextPerPage = perPage) => {
        router.get(
            '/grocery/stock-transfers',
            {
                search: search || undefined,
                status: nextStatus !== 'all' ? nextStatus : undefined,
                source_warehouse_id: sourceWh || undefined,
                destination_warehouse_id: destWh || undefined,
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
        setSourceWh('');
        setDestWh('');
        setDateFrom('');
        setDateTo('');
        router.get('/grocery/stock-transfers', { per_page: perPage }, { preserveState: true, replace: true });
    };

    const openDetails = async (id: number) => {
        activateRow(id);
        setDetailsOpen(true);
        setDetailsLoading(true);
        setDetailsData(null);
        try {
            const res = await axios.get(`/grocery/stock-transfers/${id}`);
            setDetailsData(res.data.transfer);
        } finally {
            setDetailsLoading(false);
        }
    };

    const runAction = async (id: number, action: 'submit' | 'approve' | 'reject' | 'cancel') => {
        activateRow(id);
        await axios.post(`/grocery/stock-transfers/${id}/${action}`);
        router.reload({ only: ['transfers', 'kpis'], preserveScroll: true });
        if (detailsOpen && detailsData?.id === id) {
            void openDetails(id);
        }
    };

    const columns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'transfer_number',
                accessorKey: 'transfer_number',
                meta: { label: 'Transfer #' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Transfer #" />,
                cell: ({ row }) => (
                    <button
                        type="button"
                        onClick={() => void openDetails(row.original.id)}
                        className="font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                        {row.original.transfer_number}
                    </button>
                ),
            },
            {
                id: 'source',
                accessorFn: (r) => r.source_warehouse?.name ?? '—',
                meta: { label: 'Source Warehouse' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Source" />,
                cell: ({ row }) => (
                    <div className="text-xs">
                        <div className="font-medium">{row.original.source_warehouse?.name ?? '—'}</div>
                        <div className="text-muted-foreground">{row.original.source_shop?.name ?? 'Independent'}</div>
                    </div>
                ),
            },
            {
                id: 'destination',
                accessorFn: (r) => r.destination_warehouse?.name ?? '—',
                meta: { label: 'Destination Warehouse' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Destination" />,
                cell: ({ row }) => (
                    <div className="text-xs">
                        <div className="font-medium">{row.original.destination_warehouse?.name ?? '—'}</div>
                        <div className="text-muted-foreground">{row.original.destination_shop?.name ?? 'Independent'}</div>
                    </div>
                ),
            },
            {
                id: 'requested_date',
                accessorKey: 'requested_date',
                meta: { label: 'Requested Date' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Requested" />,
                cell: ({ row }) => <span className="whitespace-nowrap text-xs">{row.original.requested_date}</span>,
            },
            {
                id: 'expected_arrival_date',
                accessorKey: 'expected_arrival_date',
                meta: { label: 'Expected Arrival' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Expected Arrival" />,
                cell: ({ row }) => <span className="whitespace-nowrap text-xs">{row.original.expected_arrival_date || '—'}</span>,
            },
            {
                id: 'items_count',
                accessorKey: 'items_count',
                meta: { label: 'Lines' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Lines" align="right" />,
                cell: ({ row }) => <div className="text-right font-mono">{row.original.items_count ?? 0}</div>,
            },
            {
                id: 'estimated_total_cost',
                accessorKey: 'estimated_total_cost',
                meta: { label: 'Carrying Value' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Carrying Value" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs font-medium">
                        {formatBdt(row.original.estimated_total_cost ?? 0)}
                    </div>
                ),
            },
            {
                id: 'document_status',
                accessorKey: 'document_status',
                meta: { label: 'Request Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Request Status" />,
                cell: ({ row }) => (
                    <Badge variant="outline" className={`capitalize ${statusBadgeClass(row.original.document_status)}`}>
                        {String(row.original.document_status || 'draft').replace(/_/g, ' ')}
                    </Badge>
                ),
            },
            {
                id: 'physical_status',
                accessorKey: 'physical_status',
                meta: { label: 'Physical Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Physical Status" />,
                cell: ({ row }) => (
                    <Badge variant="outline" className={`capitalize ${statusBadgeClass(row.original.physical_status)}`}>
                        {String(row.original.physical_status || 'not_dispatched').replace(/_/g, ' ')}
                    </Badge>
                ),
            },
            {
                id: 'requested_by',
                accessorFn: (r) => r.requested_by?.name ?? 'System',
                meta: { label: 'Requested By' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Requested By" />,
                cell: ({ row }) => <span className="text-xs">{row.original.requested_by?.name ?? 'System'}</span>,
            },
            {
                id: 'actions',
                enableHiding: false,
                enableSorting: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const t = row.original;
                    return (
                        <div className="flex justify-end gap-1">
                            <Button type="button" size="icon" variant="ghost" title="Details" onClick={() => void openDetails(t.id)}>
                                <Eye className="h-4 w-4" />
                            </Button>
                            {t.document_status === 'draft' && (
                                <Button size="icon" variant="ghost" title="Edit Draft" asChild>
                                    <Link href={`/grocery/stock-transfers/${t.id}/edit`}>
                                        <Pencil className="h-4 w-4" />
                                    </Link>
                                </Button>
                            )}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button type="button" size="icon" variant="ghost" title="More Actions">
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => void openDetails(t.id)}>
                                        <Eye className="mr-2 h-4 w-4" /> View Full Details
                                    </DropdownMenuItem>
                                    {t.document_status === 'draft' && (
                                        <DropdownMenuItem onClick={() => void runAction(t.id, 'submit')}>
                                            <Send className="mr-2 h-4 w-4 text-blue-600" /> Submit for Approval
                                        </DropdownMenuItem>
                                    )}
                                    {['draft', 'submitted', 'pending_approval'].includes(t.document_status) && (
                                        <>
                                            <DropdownMenuItem onClick={() => void runAction(t.id, 'approve')}>
                                                <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" /> Approve Request
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => void runAction(t.id, 'reject')}>
                                                <XCircle className="mr-2 h-4 w-4 text-rose-600" /> Reject Request
                                            </DropdownMenuItem>
                                        </>
                                    )}
                                    {['draft', 'submitted', 'pending_approval', 'approved'].includes(t.document_status) &&
                                        t.physical_status !== 'in_transit' &&
                                        t.physical_status !== 'received' && (
                                            <DropdownMenuItem onClick={() => void runAction(t.id, 'cancel')}>
                                                <XCircle className="mr-2 h-4 w-4 text-muted-foreground" /> Cancel Request
                                            </DropdownMenuItem>
                                        )}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={() => {
                                            activateRow(t.id);
                                            window.open(`/grocery/stock-transfers/${t.id}/pdf`, '_blank');
                                        }}
                                    >
                                        <Download className="mr-2 h-4 w-4" /> Download Request PDF
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link href={`/grocery/current-stock?warehouse_id=${t.source_warehouse_id}`}>
                                            <ArrowLeftRight className="mr-2 h-4 w-4" /> View Source Stock
                                        </Link>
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

    const activeFilterCount = [sourceWh, destWh, dateFrom, dateTo].filter(Boolean).length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Transfers" />

            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Stock Transfers"
                    description="Manage multi-warehouse transfer requests, approvals, dispatch custody, and receiving reconciliation."
                    icon={ArrowLeftRight}
                    accent="indigo"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{kpis.total} Requests</Badge>}
                    actions={
                        <div className="flex items-center gap-2">
                            {kpis.discrepancies > 0 && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-rose-500/40 text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                                    onClick={() => {
                                        setStatus('discrepancies');
                                        navigateWith(1, 'discrepancies');
                                    }}
                                >
                                    <AlertTriangle className="mr-1.5 h-4 w-4" />
                                    {kpis.discrepancies} Discrepancies
                                </Button>
                            )}
                            <Button size="sm" asChild>
                                <Link href="/grocery/stock-transfers/create">
                                    <Plus className="mr-2 h-4 w-4" />
                                    New Transfer
                                </Link>
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard
                        index={0}
                        title="Total Requests"
                        value={kpis.total}
                        subtitle="All authorized transfers"
                        icon={ArrowLeftRight}
                        color="indigo"
                        active={status === 'all'}
                        onClick={() => { setStatus('all'); navigateWith(1, 'all'); }}
                    />
                    <MetricCard
                        index={1}
                        title="Draft Requests"
                        value={kpis.draft}
                        subtitle="Editable drafts"
                        icon={FileText}
                        color="slate"
                        active={status === 'draft'}
                        onClick={() => { setStatus('draft'); navigateWith(1, 'draft'); }}
                    />
                    <MetricCard
                        index={2}
                        title="Pending Approval"
                        value={kpis.pending_approval}
                        subtitle="Awaiting authorization"
                        icon={Clock}
                        color="amber"
                        active={status === 'pending_approval'}
                        onClick={() => { setStatus('pending_approval'); navigateWith(1, 'pending_approval'); }}
                    />
                    <MetricCard
                        index={3}
                        title="Approved"
                        value={kpis.approved}
                        subtitle="Awaiting dispatch"
                        icon={CheckCircle2}
                        color="violet"
                        active={status === 'approved'}
                        onClick={() => { setStatus('approved'); navigateWith(1, 'approved'); }}
                    />
                    <MetricCard
                        index={4}
                        title="In Transit"
                        value={kpis.in_transit + kpis.partially_received}
                        subtitle="Dispatched to destination"
                        icon={Truck}
                        color="blue"
                        active={status === 'in_transit'}
                        onClick={() => { setStatus('in_transit'); navigateWith(1, 'in_transit'); }}
                    />
                    <MetricCard
                        index={5}
                        title="Completed"
                        value={kpis.completed}
                        subtitle="Received and closed"
                        icon={PackageCheck}
                        color="emerald"
                        active={status === 'completed'}
                        onClick={() => { setStatus('completed'); navigateWith(1, 'completed'); }}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap items-center gap-1.5 border-b pb-2.5">
                    {STATUS_TABS.map((tab) => {
                        const isActive = status === tab.key;
                        return (
                            <Button
                                key={tab.key}
                                type="button"
                                size="sm"
                                variant={isActive ? 'default' : 'ghost'}
                                className="h-8 rounded-full px-3 text-xs"
                                onClick={() => {
                                    setStatus(tab.key);
                                    navigateWith(1, tab.key);
                                }}
                            >
                                {tab.label}
                                {tab.key === 'discrepancies' && kpis.discrepancies > 0 && (
                                    <Badge variant="destructive" className="ml-1.5 h-4 px-1 text-[10px]">
                                        {kpis.discrepancies}
                                    </Badge>
                                )}
                            </Button>
                        );
                    })}
                </div>

                <ErpFilterBar>
                    <div className="w-full space-y-3">
                    <div className="flex w-full flex-wrap items-center gap-3">
                        <div className="relative min-w-[240px] flex-1">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search transfer #, product, SKU, reason..."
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
                                <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
                                    {activeFilterCount}
                                </Badge>
                            )}
                        </Button>

                        <Button size="sm" onClick={() => navigateWith(1)}>Apply</Button>
                        <Button size="sm" variant="ghost" onClick={clearFilters}>
                            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                    {showAdvanced && (
                        <div className="grid w-full gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="space-y-1">
                                <Label className="text-xs">Source Warehouse</Label>
                                <Select value={sourceWh || 'all'} onValueChange={(v) => setSourceWh(v === 'all' ? '' : v)}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Sources</SelectItem>
                                        {warehouses.map((w) => (
                                            <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Destination Warehouse</Label>
                                <Select value={destWh || 'all'} onValueChange={(v) => setDestWh(v === 'all' ? '' : v)}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Destinations</SelectItem>
                                        {warehouses.map((w) => (
                                            <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">From Date</Label>
                                <Input type="date" className="h-8 text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">To Date</Label>
                                <Input type="date" className="h-8 text-xs" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                            </div>
                        </div>
                    )}
                    </div>
                </ErpFilterBar>

                {transfers.data.length === 0 ? (
                    <EmptyState
                        icon={ArrowLeftRight}
                        title="No stock transfer requests found"
                        description="Create a transfer request to move inventory between warehouses or shops, or adjust your active filters."
                        action={
                            <Button asChild>
                                <Link href="/grocery/stock-transfers/create">
                                    <Plus className="mr-2 h-4 w-4" /> New Transfer
                                </Link>
                            </Button>
                        }
                    />
                ) : (
                    <DataTable
                        tableId="grocery_stock_transfers"
                        columns={columns}
                        data={transfers.data}
                        getRowId={(row) => String(row.id)}
                        manualPagination={transfers.last_page !== undefined}
                        paginationMeta={transfers}
                        onPageChange={(p) => navigateWith(p, status, perPage)}
                        onPerPageChange={(n) => { setPerPage(n); navigateWith(1, status, n); }}
                        defaultColumnVisibility={{ expected_arrival_date: false, requested_by: false }}
                        defaultColumnPinning={{ left: ['transfer_number'], right: ['actions'] }}
                        activeRowId={activeRowId}
                    />
                )}
            </div>

            <FinancialWorkspaceDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                title={`Stock Transfer — ${detailsData?.transfer_number || ''}`}
                subtitle={detailsData ? `${detailsData.source_warehouse?.name} → ${detailsData.destination_warehouse?.name}` : 'Loading...'}
                icon={<ArrowLeftRight className="h-5 w-5" />}
                isLoading={detailsLoading && !detailsData}
                footer={
                    <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex gap-2">
                            {detailsData && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => window.open(`/grocery/stock-transfers/${detailsData.id}/pdf`, '_blank')}
                                >
                                    <Download className="mr-1.5 h-4 w-4" /> Download PDF
                                </Button>
                            )}
                        </div>
                        <Button type="button" variant="outline" onClick={() => setDetailsOpen(false)}>Close</Button>
                    </div>
                }
            >
                {detailsData && (
                    <div className="space-y-4 text-sm">
                        <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-3 lg:grid-cols-6">
                            <div>
                                <span className="text-xs text-muted-foreground">Request Status</span>
                                <div className="font-semibold capitalize">{String(detailsData.document_status || '').replace(/_/g, ' ')}</div>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground">Physical Status</span>
                                <div className="font-semibold capitalize">{String(detailsData.physical_status || 'not_dispatched').replace(/_/g, ' ')}</div>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground">Lines</span>
                                <div className="font-mono font-semibold">{detailsData.items?.length ?? 0}</div>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground">Dispatches</span>
                                <div className="font-mono font-semibold">{detailsData.dispatches?.length ?? 0}</div>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground">Receipts</span>
                                <div className="font-mono font-semibold">{detailsData.receipts?.length ?? 0}</div>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground">Provisional Value</span>
                                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                    {formatBdt(detailsData.estimated_total_cost ?? 0)}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex flex-wrap gap-1.5 border-b pb-2">
                                {[
                                    { key: 'overview', label: 'Overview' },
                                    { key: 'products', label: `Products (${detailsData.items?.length ?? 0})` },
                                    { key: 'dispatches', label: `Dispatches (${detailsData.dispatches?.length ?? 0})` },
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
                                <div className="space-y-3">
                                    <div className="grid grid-cols-2 gap-3 rounded-lg border p-3 text-xs sm:grid-cols-3">
                                        <div><span className="text-muted-foreground">Requested Date:</span> <span className="font-medium">{detailsData.requested_date}</span></div>
                                        <div><span className="text-muted-foreground">Expected Arrival:</span> <span className="font-medium">{detailsData.expected_arrival_date || '—'}</span></div>
                                        <div><span className="text-muted-foreground">Requested By:</span> <span className="font-medium">{detailsData.requested_by?.name || 'System'}</span></div>
                                        <div><span className="text-muted-foreground">Approved By:</span> <span className="font-medium">{detailsData.approved_by?.name || 'Pending'}</span></div>
                                        <div><span className="text-muted-foreground">Reason:</span> <span className="font-medium">{detailsData.transfer_reason || '—'}</span></div>
                                        <div><span className="text-muted-foreground">Reconciliation:</span> <span className="font-medium capitalize">{String(detailsData.reconciliation_status || 'pending').replace(/_/g, ' ')}</span></div>
                                    </div>
                                    {detailsData.notes && (
                                        <div className="rounded-lg border bg-muted/20 p-3 text-xs">
                                            <span className="font-medium text-muted-foreground">Notes: </span>
                                            {detailsData.notes}
                                        </div>
                                    )}
                                </div>
                            )}

                            {detailsTab === 'products' && (
                                <div className="overflow-x-auto rounded-lg border">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Product / SKU</th>
                                                <th className="px-3 py-2 text-right">Requested</th>
                                                <th className="px-3 py-2 text-right">Base Qty</th>
                                                <th className="px-3 py-2 text-right">Provisional Value</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {(detailsData.items || []).map((it: any) => (
                                                <tr key={it.id}>
                                                    <td className="px-3 py-2">
                                                        <div className="font-medium">{it.product?.name}</div>
                                                        <div className="font-mono text-xs text-muted-foreground">{it.variant?.sku}</div>
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono">{formatQuantity(it.requested_quantity)}</td>
                                                    <td className="px-3 py-2 text-right font-mono">
                                                        {formatQuantity(it.base_quantity, it.variant?.base_unit?.short_name)}
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono">{formatBdt(it.provisional_total_cost)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {detailsTab === 'dispatches' && (
                                <div className="space-y-2">
                                    {(detailsData.dispatches || []).length === 0 ? (
                                        <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                                            No dispatches recorded yet. Stock remains at source warehouse until dispatched.
                                        </div>
                                    ) : (
                                        (detailsData.dispatches || []).map((d: any) => (
                                            <div key={d.id} className="flex items-center justify-between rounded-lg border p-3 text-xs">
                                                <div>
                                                    <div className="font-mono font-semibold">{d.dispatch_number}</div>
                                                    <div className="text-muted-foreground">Dispatched: {d.dispatched_at || d.created_at}</div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="capitalize">{d.status}</Badge>
                                                    <Button size="sm" variant="outline" onClick={() => window.open(`/grocery/stock-transfer-dispatches/${d.id}/pdf`, '_blank')}>
                                                        Challan PDF
                                                    </Button>
                                                </div>
                                            </div>
                                        ))
                                    )}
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
                    </div>
                )}
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
