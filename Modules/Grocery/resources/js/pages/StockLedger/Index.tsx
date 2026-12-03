import { Head, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { ArrowDownLeft, ArrowUpRight, BookOpen, Boxes, Download, Eye, Filter, Printer, RotateCcw, Wallet } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { ErpFilterBar } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface LedgerRow {
    id: number;
    occurred_at: string | null;
    created_at: string | null;
    movement_type_label: string;
    direction: string;
    warehouse_name: string;
    quantity: string;
    unit_short_name: string;
    stock_in: string;
    stock_out: string;
    running_balance: string;
    source_type: string | null;
    source_id: number | null;
    source_url: string | null;
    actor_name: string;
}

interface Props {
    ledger: {
        opening_balance: string;
        total_in: string;
        total_out: string;
        closing_balance: string;
        rows: LedgerRow[];
        date_from: string;
        date_to: string;
        date_basis: string;
    };
    variants: { id: number; sku: string; name: string; product_name: string; base_unit: string }[];
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string; code: string }[];
    batches: { id: number; batch_code: string; variant_id: number }[];
    movementTypes: { value: string; label: string }[];
    filters: {
        variant_id: string;
        shop_id: string;
        warehouse_id: string;
        batch_id: string;
        date_from: string;
        date_to: string;
        date_basis: string;
        movement_type: string;
        direction: string;
    };
}

const SOURCE_LABELS: Record<string, string> = {
    goods_receipt: 'Goods Receipt',
    purchase_invoice: 'Purchase Invoice',
    purchase_return: 'Purchase Return',
    sale_invoice: 'Sales Invoice',
    sales_return: 'Sales Return',
    opening_stock: 'Opening Stock',
    stock_transfer: 'Stock Transfer',
    stock_adjustment: 'Stock Adjustment',
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Ledger', href: '/grocery/stock-ledger' },
];

export default function StockLedgerIndex({
    ledger,
    variants,
    warehouses,
    movementTypes,
    filters,
}: Props) {
    const [variantId, setVariantId] = useState(filters.variant_id);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [movementType, setMovementType] = useState(filters.movement_type);
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailRow, setDetailRow] = useState<LedgerRow | null>(null);

    const selectedVariant = variants.find((v) => String(v.id) === variantId);
    const unit = selectedVariant?.base_unit ?? '';

    const applyFilters = () => {
        router.get(
            '/grocery/stock-ledger',
            {
                variant_id: variantId || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                movement_type: movementType !== 'all' ? movementType : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setWarehouseId('all');
        setMovementType('all');
        router.get('/grocery/stock-ledger', { variant_id: variantId || undefined }, { preserveState: true, replace: true });
    };

    const queryParams = new URLSearchParams();
    if (variantId) queryParams.set('variant_id', variantId);
    if (warehouseId !== 'all') queryParams.set('warehouse_id', warehouseId);
    if (dateFrom) queryParams.set('date_from', dateFrom);
    if (dateTo) queryParams.set('date_to', dateTo);
    if (movementType !== 'all') queryParams.set('movement_type', movementType);
    const qs = queryParams.toString() ? `?${queryParams.toString()}` : '';

    const columns: ColumnDef<LedgerRow>[] = [
        {
            accessorKey: 'occurred_at',
            header: 'Date & Time',
            cell: ({ row }) => (
                <span className="text-xs text-muted-foreground">
                    {row.original.occurred_at ? new Date(row.original.occurred_at).toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) : '—'}
                </span>
            ),
        },
        {
            accessorKey: 'movement_type_label',
            header: 'Movement Type',
            cell: ({ row }) => <Badge variant="outline">{row.original.movement_type_label}</Badge>,
        },
        {
            accessorKey: 'warehouse_name',
            header: 'Warehouse',
        },
        {
            accessorKey: 'source_type',
            header: 'Source Document',
            cell: ({ row }) => {
                const label = row.original.source_type ? (SOURCE_LABELS[row.original.source_type] ?? row.original.source_type) : '—';
                return (
                    <span className="text-xs font-medium">
                        {label} {row.original.source_id ? `#${row.original.source_id}` : ''}
                    </span>
                );
            },
        },
        {
            accessorKey: 'stock_in',
            header: () => <div className="text-right">Stock In</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono text-emerald-600">
                    {Number(row.original.stock_in) > 0 ? `+${formatQuantity(row.original.stock_in, unit)}` : '—'}
                </div>
            ),
        },
        {
            accessorKey: 'stock_out',
            header: () => <div className="text-right">Stock Out</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono text-rose-600">
                    {Number(row.original.stock_out) > 0 ? `-${formatQuantity(row.original.stock_out, unit)}` : '—'}
                </div>
            ),
        },
        {
            accessorKey: 'running_balance',
            header: () => <div className="text-right">Running Balance</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono font-semibold">
                    {formatQuantity(row.original.running_balance, unit)}
                </div>
            ),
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
            <Head title="Stock Ledger" />

            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Stock Ledger"
                    description={selectedVariant ? `${selectedVariant.product_name} (${selectedVariant.sku}) • ${ledger.date_from} to ${ledger.date_to}` : 'Chronological inventory statement'}
                    icon={BookOpen}
                    accent="indigo"
                    actions={
                        <>
                            <Button variant="outline" size="sm" onClick={() => window.open(`/grocery/stock-ledger/pdf${qs}`, '_blank')}>
                                <Printer className="mr-2 h-4 w-4" /> Print Statement
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a href={`/grocery/stock-ledger/export${qs}`}>
                                    <Download className="mr-2 h-4 w-4" /> Export CSV
                                </a>
                            </Button>
                        </>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    <StatCard title="Opening Balance" value={formatQuantity(ledger.opening_balance, unit)} subtitle="Brought forward before start date" icon={Wallet} color="indigo" />
                    <StatCard title="Total Stock In" value={`+${formatQuantity(ledger.total_in, unit)}`} subtitle="Receipts, returns & increases" icon={ArrowDownLeft} color="emerald" />
                    <StatCard title="Total Stock Out" value={`-${formatQuantity(ledger.total_out, unit)}`} subtitle="Sales, returns & dispatches" icon={ArrowUpRight} color="rose" />
                    <StatCard title="Closing Balance" value={formatQuantity(ledger.closing_balance, unit)} subtitle="Opening + In − Out" icon={Boxes} color="blue" />
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        <Select value={variantId} onValueChange={setVariantId}>
                            <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                            <SelectContent>
                                {variants.map((v) => (
                                    <SelectItem key={v.id} value={String(v.id)}>
                                        {v.product_name} ({v.sku})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={warehouseId} onValueChange={setWarehouseId}>
                            <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                            </SelectContent>
                        </Select>

                        <Select value={movementType} onValueChange={setMovementType}>
                            <SelectTrigger><SelectValue placeholder="All Movement Types" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Movement Types</SelectItem>
                                {movementTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                            </SelectContent>
                        </Select>

                        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={applyFilters}>
                            <Filter className="mr-1.5 h-3.5 w-3.5" /> Apply
                        </Button>
                        <Button variant="ghost" size="sm" onClick={resetFilters}>
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                </ErpFilterBar>

                <DataTable
                    columns={columns}
                    data={ledger.rows}
                    getRowId={(row) => String(row.id)}
                    activeRowId={activeRowId ? String(activeRowId) : undefined}
                    onRowClick={(row) => setActiveRowId(row.id)}
                />
            </div>

            <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Movement #{detailRow?.id} — {detailRow?.movement_type_label}</DialogTitle>
                    </DialogHeader>
                    {detailRow && (
                        <div className="space-y-2 text-sm">
                            <div><strong>Warehouse:</strong> {detailRow.warehouse_name}</div>
                            <div><strong>Direction:</strong> {detailRow.direction.toUpperCase()}</div>
                            <div><strong>Quantity:</strong> {formatQuantity(detailRow.quantity, unit)}</div>
                            <div><strong>Running Balance:</strong> {formatQuantity(detailRow.running_balance, unit)}</div>
                            <div><strong>Source:</strong> {detailRow.source_type ? (SOURCE_LABELS[detailRow.source_type] ?? detailRow.source_type) : '—'} {detailRow.source_id ? `#${detailRow.source_id}` : ''}</div>
                            <div><strong>Recorded By:</strong> {detailRow.actor_name}</div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
