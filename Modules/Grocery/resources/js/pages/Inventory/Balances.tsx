import { Head, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { Activity, ArrowLeftRight, BookOpen, Boxes, CheckCircle2, ClipboardCheck, Eye, Filter, Layers, MoreHorizontal, RefreshCw, RotateCcw, Search, ShieldAlert, Warehouse } from 'lucide-react';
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

interface BalanceRow {
    id: number;
    variant_id: number;
    warehouse_id: number;
    warehouse: { id: number; name: string; code: string } | null;
    product_name: string;
    variant_sku: string;
    unit_short_name: string;
    on_hand_quantity: string;
    reserved_quantity: string;
    available_quantity: string;
    last_movement_at: string | null;
}

interface Props {
    balances: { data: BalanceRow[] };
    stats: { balance_records: number; stocked_variants: number; active_warehouses: number; restricted_records: number };
    warehouses: { id: number; name: string }[];
    filters: { search: string; warehouse_id: string; stock_status: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Balances', href: '/grocery/inventory/balances' },
];

export default function StockBalances({ balances, stats, warehouses, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [stockStatus, setStockStatus] = useState(filters.stock_status);
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailRow, setDetailRow] = useState<BalanceRow | null>(null);

    const applyFilters = () => {
        router.get(
            '/grocery/inventory/balances',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                stock_status: stockStatus !== 'all' ? stockStatus : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const columns: ColumnDef<BalanceRow>[] = [
        {
            accessorKey: 'product_name',
            header: 'Product / SKU',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.product_name}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{row.original.variant_sku}</div>
                </div>
            ),
        },
        {
            accessorKey: 'warehouse.name',
            header: 'Warehouse',
            cell: ({ row }) => <span className="text-xs">{row.original.warehouse?.name ?? '—'} ({row.original.warehouse?.code ?? ''})</span>,
        },
        {
            accessorKey: 'on_hand_quantity',
            header: () => <div className="text-right">On-Hand</div>,
            cell: ({ row }) => <div className="text-right font-mono font-medium">{formatQuantity(row.original.on_hand_quantity, row.original.unit_short_name)}</div>,
        },
        {
            accessorKey: 'reserved_quantity',
            header: () => <div className="text-right">Reserved</div>,
            cell: ({ row }) => <div className="text-right font-mono text-muted-foreground">{formatQuantity(row.original.reserved_quantity, row.original.unit_short_name)}</div>,
        },
        {
            accessorKey: 'available_quantity',
            header: () => <div className="text-right">Available</div>,
            cell: ({ row }) => <div className="text-right font-mono font-semibold text-emerald-600">{formatQuantity(row.original.available_quantity, row.original.unit_short_name)}</div>,
        },
        {
            id: 'status',
            header: 'Status',
            cell: ({ row }) => Number(row.original.on_hand_quantity) > 0
                ? <Badge className="bg-emerald-500/15 text-emerald-700">In Stock</Badge>
                : <Badge className="bg-rose-500/15 text-rose-700">Out of Stock</Badge>,
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => { setActiveRowId(row.original.id); setDetailRow(row.original); }}>
                        <Eye className="mr-1 h-3.5 w-3.5" /> Details
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={() => setActiveRowId(row.original.id)}>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/stock-ledger?variant_id=${row.original.variant_id}&warehouse_id=${row.original.warehouse_id}`)}>
                                <BookOpen className="mr-2 h-4 w-4 text-indigo-600" /> View Stock Ledger
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/inventory/movements?variant_id=${row.original.variant_id}&warehouse_id=${row.original.warehouse_id}`)}>
                                <Activity className="mr-2 h-4 w-4 text-blue-600" /> View Stock Movements
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/stock-transfers/create?variant_id=${row.original.variant_id}&source_warehouse_id=${row.original.warehouse_id}`)}>
                                <ArrowLeftRight className="mr-2 h-4 w-4 text-teal-600" /> Create Transfer Request
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/stock-adjustments/create?variant_id=${row.original.variant_id}&warehouse_id=${row.original.warehouse_id}`)}>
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
            <Head title="Stock Balances" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Stock Balances"
                    description="Technical variant-by-warehouse inventory projection and availability breakdown."
                    icon={Boxes}
                    accent="indigo"
                    actions={
                        <Button variant="outline" size="sm" onClick={() => router.reload()}>
                            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
                        </Button>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    <StatCard title="Balance Records" value={stats.balance_records} subtitle="Variant-warehouse projections" icon={Layers} color="indigo" />
                    <StatCard title="Stocked Variants" value={stats.stocked_variants} subtitle="Variants with positive stock" icon={CheckCircle2} color="emerald" />
                    <StatCard title="Active Warehouses" value={stats.active_warehouses} subtitle="Authorized locations" icon={Warehouse} color="blue" />
                    <StatCard title="Restricted Records" value={stats.restricted_records} subtitle="Damaged / expired / quarantined" icon={ShieldAlert} color="amber" />
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-3">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Search product, SKU..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyFilters()} className="pl-9" />
                        </div>
                        <Select value={warehouseId} onValueChange={setWarehouseId}>
                            <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={stockStatus} onValueChange={setStockStatus}>
                            <SelectTrigger><SelectValue placeholder="All Statuses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="in_stock">In Stock</SelectItem>
                                <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={applyFilters}><Filter className="mr-1.5 h-3.5 w-3.5" /> Apply</Button>
                        <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setWarehouseId('all'); setStockStatus('all'); router.get('/grocery/inventory/balances', {}, { preserveState: true, replace: true }); }}>
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                </ErpFilterBar>

                <DataTable
                    columns={columns}
                    data={balances.data}
                    getRowId={(row) => String(row.id)}
                    activeRowId={activeRowId ? String(activeRowId) : undefined}
                    onRowClick={(row) => setActiveRowId(row.id)}
                />
            </div>

            <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
                <DialogContent className="max-w-2xl p-0 overflow-hidden">
                    <DialogHeader className="bg-gradient-to-r from-indigo-600 to-teal-600 p-5 text-white">
                        <DialogTitle className="text-white">{detailRow?.product_name} ({detailRow?.variant_sku})</DialogTitle>
                        <div className="text-xs text-white/85">{detailRow?.warehouse?.name}</div>
                    </DialogHeader>
                    {detailRow && (
                        <div className="grid grid-cols-3 gap-3 p-5">
                            <StatCard title="On-Hand" value={formatQuantity(detailRow.on_hand_quantity, detailRow.unit_short_name)} subtitle="Physical stock" icon={Boxes} color="indigo" />
                            <StatCard title="Reserved" value={formatQuantity(detailRow.reserved_quantity, detailRow.unit_short_name)} subtitle="Committed" icon={ShieldAlert} color="amber" />
                            <StatCard title="Available" value={formatQuantity(detailRow.available_quantity, detailRow.unit_short_name)} subtitle="Saleable" icon={CheckCircle2} color="emerald" />
                        </div>
                    )}
                    {detailRow && (
                        <DialogFooter className="flex justify-between border-t bg-muted/30 px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => setDetailRow(null)}>Close</Button>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" onClick={() => router.visit(`/grocery/stock-ledger?variant_id=${detailRow.variant_id}&warehouse_id=${detailRow.warehouse_id}`)}>
                                    <BookOpen className="mr-1.5 h-3.5 w-3.5" /> View Stock Ledger
                                </Button>
                                <Button size="sm" onClick={() => router.visit(`/grocery/inventory/movements?variant_id=${detailRow.variant_id}&warehouse_id=${detailRow.warehouse_id}`)}>
                                    <Activity className="mr-1.5 h-3.5 w-3.5" /> View Movements
                                </Button>
                            </div>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
