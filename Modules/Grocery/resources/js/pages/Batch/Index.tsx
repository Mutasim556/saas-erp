import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import axios from 'axios';
import {
    AlertTriangle,
    ArrowLeftRight,
    BookOpen,
    Boxes,
    CheckCircle2,
    Clock,
    Eye,
    Filter,
    Layers,
    Lock,
    MoreHorizontal,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    ShieldAlert,
    Unlock,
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

interface BatchItem {
    id: number;
    batch_code: string;
    manufacturer_batch_number: string | null;
    manufacturing_date: string | null;
    expiry_date: string | null;
    status: string;
    balances_count?: number;
    balances_sum_quantity_on_hand: string | null;
    variant: {
        id: number;
        sku: string;
        name: string;
        product?: { id: number; name: string; name_bn?: string | null } | null;
        base_unit?: { id: number; short_name: string } | null;
    } | null;
}

interface Props {
    batches: PaginationMeta & { data: BatchItem[] };
    stats: {
        total: number;
        active: number;
        blocked: number;
        with_stock: number;
        near_expiry: number;
        expired: number;
    };
    variants: { id: number; sku: string; name: string; product?: { id: number; name: string } | null }[];
    warehouses: { id: number; name: string; code?: string | null }[];
    filters: {
        search: string;
        status: string;
        variant_id: string;
        warehouse_id?: string;
        stock_filter?: string;
        per_page?: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Batch Management', href: '/grocery/batches' },
];

function statusBadge(status: string) {
    switch (status) {
        case 'active':
            return <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">Active</Badge>;
        case 'blocked':
            return <Badge variant="outline" className="border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300">Blocked</Badge>;
        default:
            return <Badge variant="secondary" className="capitalize">{status}</Badge>;
    }
}

export default function BatchIndex({ batches, stats, variants, warehouses, filters }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [variantId, setVariantId] = useState(filters.variant_id || 'all');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || 'all');
    const [stockFilter, setStockFilter] = useState(filters.stock_filter || 'all');
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [perPage, setPerPage] = useState<number>(filters.per_page || batches.per_page || 10);
    const { activeRowId, activateRow } = useActiveRow<number>();

    const [detailsOpen, setDetailsOpen] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsData, setDetailsData] = useState<{ batch: any; allocations: any[] } | null>(null);
    const [detailsTab, setDetailsTab] = useState<'overview' | 'balances' | 'movements'>('overview');

    const navigateWith = (page = 1, nextStatus = status, nextPerPage = perPage) => {
        router.get(
            '/grocery/batches',
            {
                search: search || undefined,
                status: nextStatus !== 'all' ? nextStatus : undefined,
                variant_id: variantId !== 'all' ? variantId : undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                stock_filter: stockFilter !== 'all' ? stockFilter : undefined,
                per_page: nextPerPage,
                page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const clearFilters = () => {
        setSearch('');
        setStatus('all');
        setVariantId('all');
        setWarehouseId('all');
        setStockFilter('all');
        router.get('/grocery/batches', { per_page: perPage }, { preserveState: true, replace: true });
    };

    const openDetails = async (id: number) => {
        activateRow(id);
        setDetailsOpen(true);
        setDetailsLoading(true);
        setDetailsData(null);
        setDetailsTab('overview');
        try {
            const res = await axios.get(`/grocery/batches/${id}`);
            setDetailsData(res.data);
        } finally {
            setDetailsLoading(false);
        }
    };

    const activeFilterCount = [
        variantId !== 'all' ? variantId : '',
        warehouseId !== 'all' ? warehouseId : '',
        stockFilter !== 'all' ? stockFilter : '',
    ].filter(Boolean).length;

    const hasAnyFilter = Boolean(search || status !== 'all' || activeFilterCount > 0);

    const columns = useMemo<ColumnDef<BatchItem>[]>(
        () => [
            {
                id: 'batch_code',
                accessorKey: 'batch_code',
                meta: { label: 'Internal Batch' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Batch Code" />,
                cell: ({ row }) => (
                    <button
                        type="button"
                        onClick={() => void openDetails(row.original.id)}
                        className="font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                        {row.original.batch_code}
                    </button>
                ),
            },
            {
                id: 'manufacturer_batch_number',
                accessorKey: 'manufacturer_batch_number',
                meta: { label: 'Mfg Lot #' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Mfg Lot #" />,
                cell: ({ row }) => (
                    <span className="font-mono text-xs">{row.original.manufacturer_batch_number || '—'}</span>
                ),
            },
            {
                id: 'product',
                accessorFn: (r) => r.variant?.product?.name ?? '',
                meta: { label: 'Product / SKU' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Product / Variant" />,
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                    </div>
                ),
            },
            {
                id: 'manufacturing_date',
                accessorKey: 'manufacturing_date',
                meta: { label: 'Mfg Date' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Mfg Date" />,
                cell: ({ row }) => <span className="text-xs">{row.original.manufacturing_date || 'Not Recorded'}</span>,
            },
            {
                id: 'expiry_date',
                accessorKey: 'expiry_date',
                meta: { label: 'Expiry Date' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Expiry Date" />,
                cell: ({ row }) => <span className="text-xs font-medium">{row.original.expiry_date || 'Not Recorded'}</span>,
            },
            {
                id: 'balances_sum_quantity_on_hand',
                accessorKey: 'balances_sum_quantity_on_hand',
                meta: { label: 'Physical Stock' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Physical Stock" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs font-medium">
                        {formatQuantity(row.original.balances_sum_quantity_on_hand ?? 0, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'status',
                accessorKey: 'status',
                meta: { label: 'Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
                cell: ({ row }) => statusBadge(row.original.status),
            },
            {
                id: 'actions',
                enableHiding: false,
                enableSorting: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const b = row.original;
                    return (
                        <div className="flex justify-end gap-1">
                            <Button type="button" variant="ghost" size="icon" title="Details" onClick={() => void openDetails(b.id)}>
                                <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="Edit Metadata" asChild>
                                <Link href={`/grocery/batches/${b.id}/edit`}>
                                    <Pencil className="h-4 w-4" />
                                </Link>
                            </Button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button type="button" variant="ghost" size="icon" title="More Actions">
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => void openDetails(b.id)}>
                                        <Eye className="mr-2 h-4 w-4" /> View Batch Details
                                    </DropdownMenuItem>
                                    {b.status === 'active' ? (
                                        <DropdownMenuItem onClick={() => router.post(`/grocery/batches/${b.id}/block`)}>
                                            <Lock className="mr-2 h-4 w-4 text-rose-600" /> Block Batch
                                        </DropdownMenuItem>
                                    ) : b.status === 'blocked' ? (
                                        <DropdownMenuItem onClick={() => router.post(`/grocery/batches/${b.id}/unblock`)}>
                                            <Unlock className="mr-2 h-4 w-4 text-emerald-600" /> Unblock Batch
                                        </DropdownMenuItem>
                                    ) : null}
                                    <DropdownMenuSeparator />
                                    {b.variant && (
                                        <>
                                            <DropdownMenuItem asChild>
                                                <Link href={`/grocery/stock-ledger?variant_id=${b.variant.id}`}>
                                                    <BookOpen className="mr-2 h-4 w-4" /> View Stock Ledger
                                                </Link>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem asChild>
                                                <Link href={`/grocery/inventory/movements?variant_id=${b.variant.id}`}>
                                                    <ArrowLeftRight className="mr-2 h-4 w-4" /> View Stock Movements
                                                </Link>
                                            </DropdownMenuItem>
                                        </>
                                    )}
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
            <Head title="Batch Management" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Batch Management"
                    description="Track internal batch codes, manufacturer lots, FEFO shelf life, and warehouse custody balances."
                    icon={Layers}
                    accent="indigo"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{stats.total} Batches</Badge>}
                    actions={
                        <Button size="sm" asChild>
                            <Link href="/grocery/batches/create">
                                <Plus className="mr-2 h-4 w-4" /> Register Batch
                            </Link>
                        </Button>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard
                        index={0}
                        title="Total Batches"
                        value={stats.total}
                        subtitle="Registered batch identities"
                        icon={Layers}
                        color="indigo"
                        active={status === 'all'}
                        onClick={() => { setStatus('all'); navigateWith(1, 'all'); }}
                    />
                    <MetricCard
                        index={1}
                        title="Active Batches"
                        value={stats.active}
                        subtitle="Eligible for FEFO allocation"
                        icon={CheckCircle2}
                        color="emerald"
                        active={status === 'active'}
                        onClick={() => { setStatus('active'); navigateWith(1, 'active'); }}
                    />
                    <MetricCard
                        index={2}
                        title="With Stock"
                        value={stats.with_stock}
                        subtitle="Batches holding physical qty"
                        icon={Boxes}
                        color="blue"
                        active={status === 'with_stock'}
                        onClick={() => { setStatus('with_stock'); navigateWith(1, 'with_stock'); }}
                    />
                    <MetricCard
                        index={3}
                        title="Near Expiry"
                        value={stats.near_expiry}
                        subtitle="Expiring within 30 days"
                        icon={Clock}
                        color="amber"
                        active={status === 'near_expiry'}
                        onClick={() => { setStatus('near_expiry'); navigateWith(1, 'near_expiry'); }}
                    />
                    <MetricCard
                        index={4}
                        title="Expired"
                        value={stats.expired}
                        subtitle="Past expiry date"
                        icon={AlertTriangle}
                        color="rose"
                        active={status === 'expired'}
                        onClick={() => { setStatus('expired'); navigateWith(1, 'expired'); }}
                    />
                    <MetricCard
                        index={5}
                        title="Blocked"
                        value={stats.blocked}
                        subtitle="Restricted / quarantined"
                        icon={ShieldAlert}
                        color="violet"
                        active={status === 'blocked'}
                        onClick={() => { setStatus('blocked'); navigateWith(1, 'blocked'); }}
                    />
                </MetricCardGrid>

                <ErpFilterBar>
                    <div className="w-full space-y-3">
                    <div className="flex w-full flex-wrap items-center gap-3">
                        <div className="relative min-w-[240px] flex-1">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search batch code, lot #, product, Bangla name, SKU..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && navigateWith(1)}
                                className="pl-9"
                            />
                        </div>
                        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setShowAdvanced((v) => !v)}>
                            <Filter className="h-3.5 w-3.5" />
                            Advanced Filters
                            {activeFilterCount > 0 && <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{activeFilterCount}</Badge>}
                        </Button>
                        <Button size="sm" onClick={() => navigateWith(1)}>Apply</Button>
                        <Button size="sm" variant="ghost" onClick={clearFilters}>
                            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                    {showAdvanced && (
                        <div className="grid w-full gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="space-y-1">
                                <Label className="text-xs">Product Variant</Label>
                                <Select value={variantId} onValueChange={setVariantId}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Variants</SelectItem>
                                        {variants.map((v) => (
                                            <SelectItem key={v.id} value={String(v.id)}>{v.product?.name} — {v.sku}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Warehouse</Label>
                                <Select value={warehouseId} onValueChange={setWarehouseId}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Warehouses</SelectItem>
                                        {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Stock Availability</Label>
                                <Select value={stockFilter} onValueChange={setStockFilter}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All</SelectItem>
                                        <SelectItem value="positive">Positive Physical Stock</SelectItem>
                                        <SelectItem value="zero">Zero Stock (Metadata Only)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    )}
                    </div>
                </ErpFilterBar>

                {batches.data.length === 0 ? (
                    <EmptyState
                        icon={Layers}
                        title={hasAnyFilter ? 'No batches match the active filters' : 'No Batches Registered Yet'}
                        description={
                            hasAnyFilter
                                ? 'Adjust your search or filter selection to view matching batches.'
                                : 'Registering batch metadata creates a traceable batch identity (it does not create physical stock — stock enters via purchases, opening stock, or transfers).'
                        }
                        action={
                            hasAnyFilter ? (
                                <Button variant="outline" onClick={clearFilters}>Clear Filters</Button>
                            ) : (
                                <Button asChild>
                                    <Link href="/grocery/batches/create">
                                        <Plus className="mr-2 h-4 w-4" /> Register First Batch
                                    </Link>
                                </Button>
                            )
                        }
                    />
                ) : (
                    <DataTable
                        tableId="grocery_batches"
                        columns={columns}
                        data={batches.data}
                        getRowId={(r) => String(r.id)}
                        manualPagination={batches.last_page !== undefined}
                        paginationMeta={batches}
                        onPageChange={(p) => navigateWith(p, status, perPage)}
                        onPerPageChange={(n) => { setPerPage(n); navigateWith(1, status, n); }}
                        defaultColumnPinning={{ left: ['batch_code'], right: ['actions'] }}
                        activeRowId={activeRowId}
                    />
                )}
            </div>

            <FinancialWorkspaceDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                title={`Batch — ${detailsData?.batch?.batch_code || ''}`}
                subtitle={detailsData?.batch ? `${detailsData.batch.variant?.product?.name || ''} • ${detailsData.batch.variant?.sku || ''}` : 'Loading...'}
                icon={<Layers className="h-5 w-5" />}
                isLoading={detailsLoading && !detailsData}
                footer={<Button type="button" variant="outline" onClick={() => setDetailsOpen(false)}>Close</Button>}
            >
                {detailsData?.batch && (
                    <div className="space-y-4 text-sm">
                        <div className="flex flex-wrap gap-1.5 border-b pb-2">
                            {[
                                { key: 'overview', label: 'Overview' },
                                { key: 'balances', label: `Warehouse Balances (${detailsData.batch.balances?.length ?? 0})` },
                                { key: 'movements', label: `Movements (${detailsData.allocations?.length ?? 0})` },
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
                                <div><span className="text-muted-foreground">Internal Code:</span> <span className="font-mono font-semibold">{detailsData.batch.batch_code}</span></div>
                                <div><span className="text-muted-foreground">Mfg Lot #:</span> <span className="font-mono">{detailsData.batch.manufacturer_batch_number || '—'}</span></div>
                                <div><span className="text-muted-foreground">Status:</span> <span className="capitalize font-semibold">{detailsData.batch.status}</span></div>
                                <div><span className="text-muted-foreground">Mfg Date:</span> <span>{detailsData.batch.manufacturing_date || 'Not Recorded'}</span></div>
                                <div><span className="text-muted-foreground">Expiry Date:</span> <span className="font-medium">{detailsData.batch.expiry_date || 'Not Recorded'}</span></div>
                                <div><span className="text-muted-foreground">Created By:</span> <span>{detailsData.batch.creator?.name || 'System'}</span></div>
                            </div>
                        )}

                        {detailsTab === 'balances' && (
                            <div className="overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Warehouse</th>
                                            <th className="px-3 py-2 text-right">Physical Qty</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {(detailsData.batch.balances || []).map((bal: any) => (
                                            <tr key={bal.id}>
                                                <td className="px-3 py-2 font-medium">{bal.warehouse?.name}</td>
                                                <td className="px-3 py-2 text-right font-mono">
                                                    {formatQuantity(bal.quantity_on_hand, bal.base_unit?.short_name)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {detailsTab === 'movements' && (
                            <div className="space-y-2">
                                {(detailsData.allocations || []).length === 0 ? (
                                    <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                                        No stock movements recorded for this batch yet.
                                    </div>
                                ) : (
                                    (detailsData.allocations || []).map((a: any) => (
                                        <div key={a.id} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                                            <div>
                                                <span className="font-medium">{a.stock_movement?.warehouse?.name || 'Warehouse'}</span>
                                                <span className="ml-2 text-muted-foreground">{a.stock_movement?.movement_type}</span>
                                            </div>
                                            <span className="font-mono font-semibold">{formatQuantity(a.quantity, a.base_unit?.short_name)}</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                )}
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
