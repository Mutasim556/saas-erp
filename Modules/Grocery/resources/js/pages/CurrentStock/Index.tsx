import { Head, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    Activity,
    ArrowLeftRight,
    BookOpen,
    Boxes,
    CheckCircle2,
    ClipboardCheck,
    Download,
    Eye,
    Layers,
    MoreHorizontal,
    PackageX,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { ErpFilterBar } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface StockRow {
    variant_id: number;
    product_name: string;
    product_name_bn: string;
    variant_name: string;
    sku: string;
    category_name: string;
    base_unit: string;
    physical_quantity: string;
    eligible_quantity: string;
    restricted_quantity: string;
    stock_status: string;
    stock_status_label: string;
    batch_count: number;
    earliest_expiry: string | null;
}

interface Props {
    items: StockRow[];
    stats: {
        total_variants: number;
        in_stock: number;
        zero_stock: number;
        not_initialized: number;
        restricted: number;
        with_expired: number;
    };
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string; code: string; shop_id: number | null }[];
    filters: { search: string; shop_id: string; warehouse_id: string; stock_status: string };
    retrievedAt: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Current Stock', href: '/grocery/current-stock' },
];

const stockBadge = (status: string, label: string) => {
    switch (status) {
        case 'in_stock':
            return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">{label}</Badge>;
        case 'restricted':
            return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400">{label}</Badge>;
        case 'fully_restricted':
        case 'zero_stock':
            return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400">{label}</Badge>;
        default:
            return <Badge variant="secondary">{label}</Badge>;
    }
};

export default function CurrentStockIndex({ items, stats, shops, warehouses, filters, retrievedAt }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [shopId, setShopId] = useState(filters.shop_id);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [stockStatus, setStockStatus] = useState(filters.stock_status);
    const [refreshing, setRefreshing] = useState(false);
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailRow, setDetailRow] = useState<StockRow | null>(null);
    const [detailData, setDetailData] = useState<any | null>(null);
    const [detailTab, setDetailTab] = useState<'overview' | 'warehouses' | 'units' | 'batches' | 'movements'>('overview');

    const visibleWarehouses = shopId === 'all' ? warehouses : warehouses.filter((w) => String(w.shop_id) === shopId);

    const buildContextUrl = (base: string, variantId: number, extraKey = 'warehouse_id') => {
        const p = new URLSearchParams();
        p.set('variant_id', String(variantId));
        if (warehouseId !== 'all') p.set(extraKey, warehouseId);
        return `${base}?${p.toString()}`;
    };

    const applyFilters = (overrideStatus?: string) => {
        const nextStatus = overrideStatus ?? stockStatus;
        if (overrideStatus !== undefined) setStockStatus(overrideStatus);

        router.get(
            '/grocery/current-stock',
            {
                search: search || undefined,
                shop_id: shopId !== 'all' ? shopId : undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                stock_status: nextStatus !== 'all' ? nextStatus : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setShopId('all');
        setWarehouseId('all');
        setStockStatus('all');
        router.get('/grocery/current-stock', {}, { preserveState: true, replace: true });
    };

    const handleRefresh = () => {
        setRefreshing(true);
        router.reload({ onFinish: () => setRefreshing(false) });
    };

    const openDetails = async (row: StockRow) => {
        setActiveRowId(row.variant_id);
        setDetailRow(row);
        setDetailTab('overview');
        setDetailData(null);
        try {
            const res = await fetch(`/grocery/current-stock/${row.variant_id}`, { headers: { Accept: 'application/json' } });
            if (res.ok) setDetailData(await res.json());
        } catch {
            // fallback to row summary
        }
    };

    const exportParams = new URLSearchParams();
    if (search) exportParams.set('search', search);
    if (shopId !== 'all') exportParams.set('shop_id', shopId);
    if (warehouseId !== 'all') exportParams.set('warehouse_id', warehouseId);
    if (stockStatus !== 'all') exportParams.set('stock_status', stockStatus);
    const exportHref = `/grocery/current-stock/export${exportParams.toString() ? `?${exportParams.toString()}` : ''}`;

    const columns: ColumnDef<StockRow>[] = [
        {
            accessorKey: 'product_name',
            header: 'Product / Variant',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.product_name}</div>
                    {row.original.product_name_bn && (
                        <div className="text-xs text-muted-foreground">{row.original.product_name_bn}</div>
                    )}
                    <div className="font-mono text-[11px] text-muted-foreground">{row.original.sku}</div>
                </div>
            ),
        },
        {
            accessorKey: 'category_name',
            header: 'Category',
            cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.category_name || '—'}</span>,
        },
        {
            accessorKey: 'physical_quantity',
            header: () => <div className="text-right">Physical</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono font-medium">
                    {formatQuantity(row.original.physical_quantity, row.original.base_unit)}
                </div>
            ),
        },
        {
            accessorKey: 'eligible_quantity',
            header: () => <div className="text-right">Saleable</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono font-semibold text-emerald-600">
                    {formatQuantity(row.original.eligible_quantity, row.original.base_unit)}
                </div>
            ),
        },
        {
            accessorKey: 'restricted_quantity',
            header: () => <div className="text-right">Restricted</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono text-amber-600">
                    {formatQuantity(row.original.restricted_quantity, row.original.base_unit)}
                </div>
            ),
        },
        {
            accessorKey: 'stock_status',
            header: 'Status',
            cell: ({ row }) => stockBadge(row.original.stock_status, row.original.stock_status_label),
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openDetails(row.original)}>
                        <Eye className="mr-1 h-3.5 w-3.5" /> Details
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={() => setActiveRowId(row.original.variant_id)}>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                            <DropdownMenuItem onClick={() => router.visit(buildContextUrl('/grocery/stock-ledger', row.original.variant_id))}>
                                <BookOpen className="mr-2 h-4 w-4 text-indigo-600" /> View Stock Ledger
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(buildContextUrl('/grocery/inventory/movements', row.original.variant_id))}>
                                <Activity className="mr-2 h-4 w-4 text-blue-600" /> View Stock Movements
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => router.visit(buildContextUrl('/grocery/stock-transfers/create', row.original.variant_id, 'source_warehouse_id'))}>
                                <ArrowLeftRight className="mr-2 h-4 w-4 text-teal-600" /> Create Transfer Request
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(buildContextUrl('/grocery/stock-adjustments/create', row.original.variant_id))}>
                                <ClipboardCheck className="mr-2 h-4 w-4 text-amber-600" /> Create Stock Adjustment
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Current Stock" />

            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Current Stock"
                    description="Authoritative physical, eligible, and restricted stock across business, shop, and warehouse scopes."
                    icon={Boxes}
                    accent="blue"
                    meta={
                        <Badge variant="outline" className="text-xs font-normal">
                            Synced {new Date(retrievedAt).toLocaleTimeString('en-US', { timeZone: 'Asia/Dhaka' })} (Dhaka)
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
                                <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                                Refresh
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a href={exportHref}>
                                    <Download className="mr-2 h-4 w-4" />
                                    Export CSV
                                </a>
                            </Button>
                        </>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
                    <button type="button" className={`rounded-xl text-left ${stockStatus === 'all' ? 'ring-2 ring-indigo-500' : ''}`} onClick={() => applyFilters('all')}>
                        <StatCard title="Catalog Variants" value={stats.total_variants} subtitle="Click to show all" icon={Layers} color="indigo" />
                    </button>
                    <button type="button" className={`rounded-xl text-left ${stockStatus === 'in_stock' ? 'ring-2 ring-emerald-500' : ''}`} onClick={() => applyFilters('in_stock')}>
                        <StatCard title="In Stock" value={stats.in_stock} subtitle="Eligible for sale" icon={CheckCircle2} color="emerald" />
                    </button>
                    <button type="button" className={`rounded-xl text-left ${stockStatus === 'zero_stock' ? 'ring-2 ring-rose-500' : ''}`} onClick={() => applyFilters('zero_stock')}>
                        <StatCard title="Out of Stock" value={stats.zero_stock} subtitle="Confirmed zero balance" icon={PackageX} color="rose" />
                    </button>
                    <button type="button" className={`rounded-xl text-left ${stockStatus === 'restricted' ? 'ring-2 ring-amber-500' : ''}`} onClick={() => applyFilters('restricted')}>
                        <StatCard title="Restricted" value={stats.restricted} subtitle="Expired or quarantined" icon={ShieldAlert} color="amber" />
                    </button>
                    <button type="button" className={`rounded-xl text-left ${stockStatus === 'not_initialized' ? 'ring-2 ring-slate-500' : ''}`} onClick={() => applyFilters('not_initialized')}>
                        <StatCard title="Not Initialized" value={stats.not_initialized} subtitle="No stock movements yet" icon={PackageX} color="slate" />
                    </button>
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search product, Bangla, SKU..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-9"
                            />
                        </div>

                        <Select value={shopId} onValueChange={(v) => { setShopId(v); setWarehouseId('all'); }}>
                            <SelectTrigger><SelectValue placeholder="All Shops" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Shops</SelectItem>
                                {shops.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                            </SelectContent>
                        </Select>

                        <Select value={warehouseId} onValueChange={setWarehouseId}>
                            <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {visibleWarehouses.map((wh) => <SelectItem key={wh.id} value={String(wh.id)}>{wh.name}</SelectItem>)}
                            </SelectContent>
                        </Select>

                        <Select value={stockStatus} onValueChange={setStockStatus}>
                            <SelectTrigger><SelectValue placeholder="All Statuses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="in_stock">In Stock</SelectItem>
                                <SelectItem value="zero_stock">Out of Stock</SelectItem>
                                <SelectItem value="restricted">Restricted</SelectItem>
                                <SelectItem value="not_initialized">Not Initialized</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => applyFilters()}>Apply</Button>
                        <Button variant="ghost" size="sm" onClick={resetFilters}>
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                </ErpFilterBar>

                <DataTable
                    columns={columns}
                    data={items}
                    getRowId={(row) => String(row.variant_id)}
                    activeRowId={activeRowId ? String(activeRowId) : undefined}
                    onRowClick={(row) => setActiveRowId(row.variant_id)}
                />
            </div>

            <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
                <DialogContent className="flex max-h-[90dvh] max-w-4xl flex-col overflow-hidden p-0">
                    <DialogHeader className="bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600 p-5 text-white">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <DialogTitle className="text-lg font-bold text-white">{detailRow?.product_name}</DialogTitle>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/85">
                                    {detailRow?.product_name_bn && <span>{detailRow.product_name_bn}</span>}
                                    <span>•</span>
                                    <span className="font-mono">{detailRow?.sku}</span>
                                    <span>•</span>
                                    <span>{detailRow?.category_name || 'Uncategorized'}</span>
                                </div>
                            </div>
                            <Badge className="bg-white/20 text-white hover:bg-white/30">{detailRow?.stock_status_label}</Badge>
                        </div>
                    </DialogHeader>

                    {detailRow && (
                        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <StatCard title="Physical Stock" value={formatQuantity(detailRow.physical_quantity, detailRow.base_unit)} subtitle="Total on-hand quantity" icon={Boxes} color="indigo" />
                                <StatCard title="Saleable Stock" value={formatQuantity(detailRow.eligible_quantity, detailRow.base_unit)} subtitle="Eligible for POS & transfers" icon={CheckCircle2} color="emerald" />
                                <StatCard title="Restricted Stock" value={formatQuantity(detailRow.restricted_quantity, detailRow.base_unit)} subtitle="Expired or quarantined" icon={ShieldAlert} color="amber" />
                            </div>

                            <div className="flex flex-wrap gap-2 border-b pb-2">
                                {(['overview', 'warehouses', 'units', 'batches', 'movements'] as const).map((t) => (
                                    <Button key={t} size="sm" variant={detailTab === t ? 'default' : 'ghost'} onClick={() => setDetailTab(t)}>
                                        {t === 'units' ? 'Units & Conversions' : t === 'warehouses' ? 'Warehouse Availability' : t === 'batches' ? 'Physical Batches' : t === 'movements' ? 'Stock Movements' : 'Overview'}
                                    </Button>
                                ))}
                            </div>

                            <div className="min-h-[160px] text-sm">
                                {detailTab === 'overview' && (
                                    <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
                                        <div><span className="text-muted-foreground">English Name:</span> <strong>{detailRow.product_name}</strong></div>
                                        <div><span className="text-muted-foreground">Bangla Name:</span> <strong>{detailRow.product_name_bn || '—'}</strong></div>
                                        <div><span className="text-muted-foreground">SKU:</span> <strong className="font-mono">{detailRow.sku}</strong></div>
                                        <div><span className="text-muted-foreground">Category:</span> <strong>{detailRow.category_name || '—'}</strong></div>
                                        <div><span className="text-muted-foreground">Base Unit:</span> <strong>{detailRow.base_unit}</strong></div>
                                        <div><span className="text-muted-foreground">Stock Status:</span> <strong>{detailRow.stock_status_label}</strong></div>
                                    </div>
                                )}
                                {detailTab === 'warehouses' && (
                                    <div className="space-y-2">
                                        {(detailData?.warehouses ?? []).length === 0 ? (
                                            <div className="rounded-lg border p-4 text-muted-foreground">No warehouse breakdown available.</div>
                                        ) : (
                                            detailData.warehouses.map((w: any, i: number) => (
                                                <div key={i} className="flex items-center justify-between rounded-lg border p-3">
                                                    <div>
                                                        <div className="font-medium">{w.warehouse_name ?? w.name}</div>
                                                        <div className="text-xs text-muted-foreground">{w.shop_name ?? 'Warehouse'}</div>
                                                    </div>
                                                    <div className="font-mono font-semibold">{formatQuantity(w.quantity_on_hand ?? w.physical_quantity, detailRow.base_unit)}</div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                                {detailTab === 'units' && (
                                    <div className="rounded-lg border p-4">
                                        <div><strong>Base Inventory Unit:</strong> {detailRow.base_unit}</div>
                                        <div className="mt-1 text-xs text-muted-foreground">Authoritative quantities are stored and reconciled in {detailRow.base_unit}.</div>
                                    </div>
                                )}
                                {detailTab === 'batches' && (
                                    <div className="space-y-2">
                                        {(detailData?.batches ?? []).length === 0 ? (
                                            <div className="rounded-lg border p-4 text-muted-foreground">
                                                No physical batches registered for this variant in the selected scope.
                                            </div>
                                        ) : (
                                            detailData.batches.map((b: any, i: number) => (
                                                <div key={i} className="flex justify-between rounded-lg border p-3">
                                                    <span>{b.batch_code ?? b.id}</span>
                                                    <span className="font-mono">{formatQuantity(b.quantity, detailRow.base_unit)}</span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                                {detailTab === 'movements' && (
                                    <div className="space-y-2">
                                        {(detailData?.movements ?? []).length === 0 ? (
                                            <div className="rounded-lg border p-4 text-muted-foreground">No recent stock movements recorded.</div>
                                        ) : (
                                            detailData.movements.map((m: any, i: number) => (
                                                <div key={i} className="flex justify-between rounded-lg border p-3">
                                                    <span>{m.movement_type}</span>
                                                    <span className="font-mono">{formatQuantity(m.quantity, detailRow.base_unit)}</span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {detailRow && (
                        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => setDetailRow(null)}>Close</Button>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button variant="outline" size="sm" onClick={() => router.visit(buildContextUrl('/grocery/stock-ledger', detailRow.variant_id))}>
                                    <BookOpen className="mr-1.5 h-3.5 w-3.5" /> View Stock Ledger
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => router.visit(buildContextUrl('/grocery/inventory/movements', detailRow.variant_id))}>
                                    <Activity className="mr-1.5 h-3.5 w-3.5" /> View Movements
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => router.visit(buildContextUrl('/grocery/stock-transfers/create', detailRow.variant_id, 'source_warehouse_id'))}>
                                    <ArrowLeftRight className="mr-1.5 h-3.5 w-3.5" /> Transfer
                                </Button>
                                <Button size="sm" onClick={() => router.visit(buildContextUrl('/grocery/stock-adjustments/create', detailRow.variant_id))}>
                                    <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" /> Adjust Stock
                                </Button>
                            </div>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
