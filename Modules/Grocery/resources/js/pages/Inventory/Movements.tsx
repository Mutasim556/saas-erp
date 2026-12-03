import { Head, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { Activity, ArrowDownLeft, ArrowUpRight, BookOpen, Boxes, Eye, Filter, Layers, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { ErpFilterBar } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface MovementRow {
    id: number;
    variant_id: number;
    warehouse_id: number;
    warehouse_name: string;
    product_name: string;
    variant_sku: string;
    movement_type_label: string;
    direction: string;
    quantity: string;
    unit_short_name: string;
    balance_before: string;
    balance_after: string;
    source_type?: string | null;
    source_id?: number | null;
    notes: string | null;
    created_at: string | null;
}

interface Props {
    movements: { data: MovementRow[] };
    stats: { total_movements: number; incoming_movements: number; outgoing_movements: number; affected_variants: number };
    warehouses: { id: number; name: string }[];
    movementTypes: { value: string; label: string }[];
    filters: { search: string; warehouse_id: string; movement_type: string; direction: string; date_from: string; date_to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Movements', href: '/grocery/inventory/movements' },
];

export default function StockMovements({ movements, stats, warehouses, movementTypes, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [movementType, setMovementType] = useState(filters.movement_type);
    const [direction, setDirection] = useState(filters.direction);
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailRow, setDetailRow] = useState<MovementRow | null>(null);

    const applyFilters = (overrideDir?: string) => {
        const nextDir = overrideDir ?? direction;
        if (overrideDir !== undefined) setDirection(overrideDir);
        router.get(
            '/grocery/inventory/movements',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                movement_type: movementType !== 'all' ? movementType : undefined,
                direction: nextDir !== 'all' ? nextDir : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const columns: ColumnDef<MovementRow>[] = [
        {
            accessorKey: 'created_at',
            header: 'Date & Time',
            cell: ({ row }) => (
                <span className="text-xs text-muted-foreground">
                    {row.original.created_at ? new Date(row.original.created_at).toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) : '—'}
                </span>
            ),
        },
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
        { accessorKey: 'warehouse_name', header: 'Warehouse' },
        {
            accessorKey: 'movement_type_label',
            header: 'Type',
            cell: ({ row }) => <Badge variant="outline">{row.original.movement_type_label}</Badge>,
        },
        {
            accessorKey: 'quantity',
            header: () => <div className="text-right">Quantity</div>,
            cell: ({ row }) => (
                <div className={`text-right font-mono font-semibold ${row.original.direction === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {row.original.direction === 'in' ? '+' : '-'}
                    {formatQuantity(row.original.quantity, row.original.unit_short_name)}
                </div>
            ),
        },
        {
            accessorKey: 'balance_before',
            header: () => <div className="text-right">Before</div>,
            cell: ({ row }) => <div className="text-right font-mono text-xs">{formatQuantity(row.original.balance_before, row.original.unit_short_name)}</div>,
        },
        {
            accessorKey: 'balance_after',
            header: () => <div className="text-right">After</div>,
            cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold">{formatQuantity(row.original.balance_after, row.original.unit_short_name)}</div>,
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        setActiveRowId(row.original.id);
                        setDetailRow(row.original);
                    }}
                >
                    <Eye className="mr-1 h-3.5 w-3.5" /> Details
                </Button>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Movements" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Stock Movements"
                    description="Immutable inventory movement ledger with reconstructed before and after balances."
                    icon={Activity}
                    accent="blue"
                    actions={
                        <Button variant="outline" size="sm" onClick={() => router.reload()}>
                            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
                        </Button>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('all')}>
                        <StatCard title="Total Movements" value={stats.total_movements} subtitle="Immutable audit records" icon={Activity} color="indigo" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('in')}>
                        <StatCard title="Incoming Movements" value={stats.incoming_movements} subtitle="Receipts, returns & increases" icon={ArrowDownLeft} color="emerald" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('out')}>
                        <StatCard title="Outgoing Movements" value={stats.outgoing_movements} subtitle="Sales, returns & dispatches" icon={ArrowUpRight} color="rose" />
                    </button>
                    <StatCard title="Affected Variants" value={stats.affected_variants} subtitle="Distinct SKUs with movements" icon={Layers} color="teal" />
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Search product, SKU, notes..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyFilters()} className="pl-9" />
                        </div>
                        <Select value={warehouseId} onValueChange={setWarehouseId}>
                            <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={movementType} onValueChange={setMovementType}>
                            <SelectTrigger><SelectValue placeholder="All Types" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Movement Types</SelectItem>
                                {movementTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={direction} onValueChange={setDirection}>
                            <SelectTrigger><SelectValue placeholder="All Directions" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Directions</SelectItem>
                                <SelectItem value="in">IN</SelectItem>
                                <SelectItem value="out">OUT</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => applyFilters()}><Filter className="mr-1.5 h-3.5 w-3.5" /> Apply</Button>
                        <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setWarehouseId('all'); setMovementType('all'); setDirection('all'); router.get('/grocery/inventory/movements', {}, { preserveState: true, replace: true }); }}>
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                </ErpFilterBar>

                <DataTable
                    columns={columns}
                    data={movements.data}
                    getRowId={(row) => String(row.id)}
                    activeRowId={activeRowId ? String(activeRowId) : undefined}
                    onRowClick={(row) => setActiveRowId(row.id)}
                />
            </div>

            <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
                <DialogContent className="max-w-2xl p-0 overflow-hidden">
                    <DialogHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white">
                        <DialogTitle className="text-white">Movement #{detailRow?.id} — {detailRow?.product_name}</DialogTitle>
                        <div className="text-xs text-white/85">{detailRow?.variant_sku} • {detailRow?.warehouse_name} • {detailRow?.movement_type_label}</div>
                    </DialogHeader>
                    {detailRow && (
                        <div className="space-y-4 p-5 text-sm">
                            <div className="grid grid-cols-3 gap-3">
                                <StatCard title="Before" value={formatQuantity(detailRow.balance_before, detailRow.unit_short_name)} subtitle="Prior balance" icon={Boxes} color="slate" />
                                <StatCard title="Quantity" value={`${detailRow.direction === 'in' ? '+' : '-'}${formatQuantity(detailRow.quantity, detailRow.unit_short_name)}`} subtitle={detailRow.direction.toUpperCase()} icon={Activity} color={detailRow.direction === 'in' ? 'emerald' : 'rose'} />
                                <StatCard title="After" value={formatQuantity(detailRow.balance_after, detailRow.unit_short_name)} subtitle="Resulting balance" icon={Boxes} color="blue" />
                            </div>
                            <div className="rounded-lg border p-3 space-y-1">
                                <div><strong>Source:</strong> {detailRow.source_type ?? '—'} {detailRow.source_id ? `#${detailRow.source_id}` : ''}</div>
                                <div><strong>Notes:</strong> {detailRow.notes ?? '—'}</div>
                            </div>
                        </div>
                    )}
                    {detailRow && (
                        <DialogFooter className="flex justify-between border-t bg-muted/30 px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => setDetailRow(null)}>Close</Button>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" onClick={() => router.visit(`/grocery/stock-ledger?variant_id=${detailRow.variant_id}&warehouse_id=${detailRow.warehouse_id}`)}>
                                    <BookOpen className="mr-1.5 h-3.5 w-3.5" /> View Stock Ledger
                                </Button>
                                <Button size="sm" onClick={() => router.visit(`/grocery/current-stock?search=${encodeURIComponent(detailRow.variant_sku)}`)}>
                                    <Boxes className="mr-1.5 h-3.5 w-3.5" /> View Current Stock
                                </Button>
                            </div>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
