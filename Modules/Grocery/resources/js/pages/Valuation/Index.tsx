import { Head, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    Activity,
    AlertTriangle,
    BookOpen,
    Boxes,
    CheckCircle2,
    Coins,
    Download,
    Eye,
    Filter,
    Layers,
    MoreHorizontal,
    Printer,
    RefreshCw,
    RotateCcw,
    Search,
    Settings2,
} from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatBdt, formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface Props {
    balances: any[];
    stats: {
        known_inventory_value: string;
        fully_valued: number;
        partially_valued: number;
        unvalued: number;
        active_layers: number;
        discrepancies: number;
    };
    layers: any[];
    movements: any[];
    warehouses: { id: number; name: string; code: string }[];
    costingMethod: string;
    hasValuedHistory: boolean;
    filters: { warehouse_id: string; search: string; completeness: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Inventory Valuation', href: '/grocery/valuation' },
];

const completenessLabel = (status: string) => {
    switch (status) {
        case 'fully_valued':
            return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">Fully Valued</Badge>;
        case 'partially_valued':
            return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400">Partially Valued</Badge>;
        default:
            return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400">Missing Cost</Badge>;
    }
};

export default function ValuationIndex({
    balances,
    stats,
    layers,
    movements,
    warehouses,
    costingMethod,
    hasValuedHistory,
    filters,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'layers' | 'ledger' | 'settings'>('overview');
    const [method, setMethod] = useState(costingMethod);
    const [search, setSearch] = useState(filters.search || '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || 'all');
    const [completeness, setCompleteness] = useState(filters.completeness || 'all');
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailRow, setDetailRow] = useState<any | null>(null);
    const [detailTab, setDetailTab] = useState<'overview' | 'layers' | 'reconciliation'>('overview');

    const applyFilters = (overrideCompleteness?: string) => {
        const nextComp = overrideCompleteness ?? completeness;
        if (overrideCompleteness !== undefined) setCompleteness(overrideCompleteness);
        router.get(
            '/grocery/valuation',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                completeness: nextComp !== 'all' ? nextComp : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setWarehouseId('all');
        setCompleteness('all');
        router.get('/grocery/valuation', {}, { preserveState: true, replace: true });
    };

    const saveMethod = () => {
        router.post('/grocery/valuation/settings', { costing_method: method });
    };

    const overviewColumns: ColumnDef<any>[] = [
        {
            accessorKey: 'variant.product.name',
            header: 'Product / Variant',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                    {row.original.variant?.product?.name_bn && (
                        <div className="text-xs text-muted-foreground">{row.original.variant.product.name_bn}</div>
                    )}
                    <div className="font-mono text-[11px] text-muted-foreground">{row.original.variant?.sku}</div>
                </div>
            ),
        },
        {
            accessorKey: 'warehouse.name',
            header: 'Warehouse',
            cell: ({ row }) => <span className="text-xs">{row.original.warehouse?.name ?? '—'}</span>,
        },
        {
            accessorKey: 'physical_quantity',
            header: () => <div className="text-right">Physical</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono">
                    {formatQuantity(row.original.physical_quantity, row.original.variant?.base_unit?.short_name)}
                </div>
            ),
        },
        {
            accessorKey: 'valued_quantity',
            header: () => <div className="text-right">Valued</div>,
            cell: ({ row }) => (
                <div className="text-right font-mono">
                    {formatQuantity(row.original.valued_quantity, row.original.variant?.base_unit?.short_name)}
                </div>
            ),
        },
        {
            accessorKey: 'quantity_discrepancy',
            header: () => <div className="text-right">Diff</div>,
            cell: ({ row }) => {
                const diff = Number(row.original.quantity_discrepancy ?? 0);
                return (
                    <div className={`text-right font-mono ${diff !== 0 ? 'font-semibold text-rose-600' : 'text-muted-foreground'}`}>
                        {diff === 0 ? '0' : formatQuantity(diff, row.original.variant?.base_unit?.short_name)}
                    </div>
                );
            },
        },
        {
            accessorKey: 'weighted_average_cost',
            header: () => <div className="text-right">Avg Cost</div>,
            cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.weighted_average_cost)}</div>,
        },
        {
            accessorKey: 'known_inventory_value',
            header: () => <div className="text-right">Carrying Value</div>,
            cell: ({ row }) => <div className="text-right font-mono font-semibold text-emerald-600">{formatBdt(row.original.known_inventory_value)}</div>,
        },
        {
            accessorKey: 'cost_completeness_status',
            header: 'Completeness',
            cell: ({ row }) => completenessLabel(row.original.cost_completeness_status),
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            setActiveRowId(row.original.id);
                            setDetailRow(row.original);
                            setDetailTab('overview');
                        }}
                    >
                        <Eye className="mr-1 h-3.5 w-3.5" /> Details
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={() => setActiveRowId(row.original.id)}>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onClick={() => { setSearch(row.original.variant?.sku ?? ''); setTab('layers'); }}>
                                <Layers className="mr-2 h-4 w-4 text-indigo-600" /> View Cost Layers
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => { setSearch(row.original.variant?.sku ?? ''); setTab('ledger'); }}>
                                <Activity className="mr-2 h-4 w-4 text-blue-600" /> View Valuation Ledger
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/stock-ledger?variant_id=${row.original.variant_id}&warehouse_id=${row.original.warehouse_id}`)}>
                                <BookOpen className="mr-2 h-4 w-4 text-emerald-600" /> View Stock Ledger
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/current-stock?search=${encodeURIComponent(row.original.variant?.sku ?? '')}`)}>
                                <Boxes className="mr-2 h-4 w-4 text-teal-600" /> View Current Stock
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ),
        },
    ];

    const layerColumns: ColumnDef<any>[] = [
        { accessorKey: 'id', header: 'Layer #', cell: ({ row }) => <span className="font-mono">L-{row.original.id}</span> },
        { accessorKey: 'variant.product.name', header: 'Product', cell: ({ row }) => row.original.variant?.product?.name ?? '—' },
        { accessorKey: 'warehouse.name', header: 'Warehouse', cell: ({ row }) => row.original.warehouse?.name ?? '—' },
        { accessorKey: 'remaining_quantity', header: () => <div className="text-right">Remaining Qty</div>, cell: ({ row }) => <div className="text-right font-mono">{formatQuantity(row.original.remaining_quantity)}</div> },
        { accessorKey: 'unit_cost', header: () => <div className="text-right">Unit Cost</div>, cell: ({ row }) => <div className="text-right font-mono">{formatBdt(row.original.unit_cost)}</div> },
        { accessorKey: 'remaining_value', header: () => <div className="text-right">Remaining Value</div>, cell: ({ row }) => <div className="text-right font-mono font-semibold text-emerald-600">{formatBdt(row.original.remaining_value)}</div> },
    ];

    const ledgerColumns: ColumnDef<any>[] = [
        { accessorKey: 'created_at', header: 'Date', cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.created_at ? new Date(row.original.created_at).toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) : '—'}</span> },
        { accessorKey: 'variant.product.name', header: 'Product', cell: ({ row }) => row.original.variant?.product?.name ?? '—' },
        { accessorKey: 'warehouse.name', header: 'Warehouse', cell: ({ row }) => row.original.warehouse?.name ?? '—' },
        { accessorKey: 'movement_type', header: 'Type', cell: ({ row }) => <Badge variant="outline">{row.original.movement_type}</Badge> },
        { accessorKey: 'quantity_change', header: () => <div className="text-right">Qty Change</div>, cell: ({ row }) => <div className="text-right font-mono">{formatQuantity(row.original.quantity_change)}</div> },
        { accessorKey: 'value_change', header: () => <div className="text-right">Value Change</div>, cell: ({ row }) => <div className="text-right font-mono font-semibold">{formatBdt(row.original.value_change)}</div> },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inventory Valuation" />

            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Inventory Valuation"
                    description="Authoritative FIFO & moving weighted average cost-layer valuation and quantity reconciliation."
                    icon={Coins}
                    accent="emerald"
                    actions={
                        <>
                            <Button variant="outline" size="sm" onClick={() => router.reload()}>
                                <RefreshCw className="mr-2 h-4 w-4" /> Refresh
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => window.open('/grocery/valuation/pdf', '_blank')}>
                                <Printer className="mr-2 h-4 w-4" /> Print Report
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/valuation/export">
                                    <Download className="mr-2 h-4 w-4" /> Export CSV
                                </a>
                            </Button>
                        </>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
                    <button type="button" className="rounded-xl text-left" onClick={() => setTab('overview')}>
                        <StatCard title="Known Inventory Value" value={formatBdt(stats.known_inventory_value)} subtitle="Total established carrying value" icon={Coins} color="emerald" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('fully_valued')}>
                        <StatCard title="Fully Valued Pools" value={stats.fully_valued} subtitle="Complete acquisition provenance" icon={CheckCircle2} color="blue" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('partially_valued')}>
                        <StatCard title="Missing-Cost Pools" value={stats.partially_valued + stats.unvalued} subtitle="Requires cost investigation" icon={AlertTriangle} color="amber" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => setTab('layers')}>
                        <StatCard title="Active Cost Layers" value={stats.active_layers} subtitle="Open FIFO / weighted layers" icon={Layers} color="indigo" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => setTab('overview')}>
                        <StatCard title="Qty Discrepancies" value={stats.discrepancies} subtitle="Physical vs valued mismatch" icon={AlertTriangle} color="rose" />
                    </button>
                </div>

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    <Button variant={tab === 'overview' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('overview')}>
                        <Coins className="mr-1.5 h-4 w-4" /> Valuation Overview
                    </Button>
                    <Button variant={tab === 'layers' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('layers')}>
                        <Layers className="mr-1.5 h-4 w-4" /> Cost Layers ({layers.length})
                    </Button>
                    <Button variant={tab === 'ledger' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('ledger')}>
                        <Activity className="mr-1.5 h-4 w-4" /> Valuation Ledger ({movements.length})
                    </Button>
                    <Button variant={tab === 'settings' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('settings')}>
                        <Settings2 className="mr-1.5 h-4 w-4" /> Costing Settings
                    </Button>
                </div>

                {tab !== 'settings' && (
                    <ErpFilterBar>
                        <div className="grid flex-1 gap-3 sm:grid-cols-3">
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
                            <Select value={warehouseId} onValueChange={setWarehouseId}>
                                <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Warehouses</SelectItem>
                                    {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Select value={completeness} onValueChange={setCompleteness}>
                                <SelectTrigger><SelectValue placeholder="All Completeness" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Completeness</SelectItem>
                                    <SelectItem value="fully_valued">Fully Valued</SelectItem>
                                    <SelectItem value="partially_valued">Partially Valued</SelectItem>
                                    <SelectItem value="unvalued">Missing Cost</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button size="sm" onClick={() => applyFilters()}>
                                <Filter className="mr-1.5 h-3.5 w-3.5" /> Apply
                            </Button>
                            <Button variant="ghost" size="sm" onClick={resetFilters}>
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
                            </Button>
                        </div>
                    </ErpFilterBar>
                )}

                {tab === 'overview' && (
                    <DataTable
                        tableId="grocery_valuation_overview"
                        columns={overviewColumns}
                        data={balances}
                        getRowId={(row) => String(row.id)}
                        activeRowId={activeRowId ? String(activeRowId) : undefined}
                        onRowClick={(row) => setActiveRowId(row.id)}
                    />
                )}

                {tab === 'layers' && (
                    <DataTable
                        tableId="grocery_valuation_layers"
                        columns={layerColumns}
                        data={layers}
                        getRowId={(row) => String(row.id)}
                    />
                )}

                {tab === 'ledger' && (
                    <DataTable
                        tableId="grocery_valuation_ledger"
                        columns={ledgerColumns}
                        data={movements}
                        getRowId={(row) => String(row.id)}
                    />
                )}

                {tab === 'settings' && (
                    <ErpSectionCard title="Business Valuation Policy" description="Historical transaction protection prevents switching methods once valued movements exist." icon={Settings2} accent="indigo">
                        <div className="max-w-md space-y-4">
                            <div>
                                <div className="mb-1.5 text-sm font-medium">Valuation Method</div>
                                <Select value={method} onValueChange={setMethod} disabled={hasValuedHistory}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="moving_weighted_average">Moving Weighted Average</SelectItem>
                                        <SelectItem value="fifo">FIFO (First-In, First-Out)</SelectItem>
                                    </SelectContent>
                                </Select>
                                {hasValuedHistory && (
                                    <p className="mt-1.5 text-xs text-amber-600">
                                        Method locked because historical valuation movements already exist.
                                    </p>
                                )}
                            </div>
                            <Button size="sm" onClick={saveMethod} disabled={hasValuedHistory}>Save Policy</Button>
                        </div>
                    </ErpSectionCard>
                )}
            </div>

            <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
                <DialogContent className="flex max-h-[90dvh] max-w-4xl flex-col overflow-hidden p-0">
                    <DialogHeader className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 p-5 text-white">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <DialogTitle className="text-lg font-bold text-white">{detailRow?.variant?.product?.name}</DialogTitle>
                                <div className="mt-1 text-xs text-white/85">
                                    {detailRow?.variant?.sku} • {detailRow?.warehouse?.name} • {detailRow?.costing_method}
                                </div>
                            </div>
                            <Badge className="bg-white/20 text-white">{detailRow?.cost_completeness_status}</Badge>
                        </div>
                    </DialogHeader>

                    {detailRow && (
                        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <StatCard title="Physical Qty" value={formatQuantity(detailRow.physical_quantity, detailRow.variant?.base_unit?.short_name)} subtitle="Current StockBalance" icon={Boxes} color="indigo" />
                                <StatCard title="Valued Qty" value={formatQuantity(detailRow.valued_quantity, detailRow.variant?.base_unit?.short_name)} subtitle="Cost-layer remaining qty" icon={Layers} color="blue" />
                                <StatCard title="Carrying Value" value={formatBdt(detailRow.known_inventory_value)} subtitle="Authoritative value" icon={Coins} color="emerald" />
                            </div>

                            <div className="flex gap-2 border-b pb-2">
                                {(['overview', 'layers', 'reconciliation'] as const).map((t) => (
                                    <Button key={t} size="sm" variant={detailTab === t ? 'default' : 'ghost'} onClick={() => setDetailTab(t)}>
                                        {t.charAt(0).toUpperCase() + t.slice(1)}
                                    </Button>
                                ))}
                            </div>

                            {detailTab === 'overview' && (
                                <div className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-2">
                                    <div><span className="text-muted-foreground">Valuation Method:</span> <strong>{detailRow.costing_method}</strong></div>
                                    <div><span className="text-muted-foreground">Avg Carrying Cost:</span> <strong className="font-mono">{formatBdt(detailRow.weighted_average_cost)}</strong></div>
                                    <div><span className="text-muted-foreground">Completeness:</span> <strong>{detailRow.cost_completeness_status}</strong></div>
                                    <div><span className="text-muted-foreground">Reconciliation:</span> <strong>{detailRow.reconciliation_status}</strong></div>
                                </div>
                            )}

                            {detailTab === 'layers' && (
                                <div className="space-y-2 text-sm">
                                    {layers.filter((l) => l.variant_id === detailRow.variant_id && l.warehouse_id === detailRow.warehouse_id).map((l) => (
                                        <div key={l.id} className="flex justify-between rounded-lg border p-3">
                                            <span className="font-mono">Layer #{l.id} ({formatQuantity(l.remaining_quantity, detailRow.variant?.base_unit?.short_name)} @ {formatBdt(l.unit_cost)})</span>
                                            <span className="font-mono font-semibold text-emerald-600">{formatBdt(l.remaining_value)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {detailTab === 'reconciliation' && (
                                <div className="rounded-lg border p-4 text-sm space-y-2">
                                    <div><strong>Physical Stock:</strong> {formatQuantity(detailRow.physical_quantity, detailRow.variant?.base_unit?.short_name)}</div>
                                    <div><strong>Valued Stock:</strong> {formatQuantity(detailRow.valued_quantity, detailRow.variant?.base_unit?.short_name)}</div>
                                    <div><strong>Quantity Discrepancy:</strong> <span className={Number(detailRow.quantity_discrepancy) !== 0 ? 'font-bold text-rose-600' : 'text-emerald-600'}>{formatQuantity(detailRow.quantity_discrepancy, detailRow.variant?.base_unit?.short_name)}</span></div>
                                </div>
                            )}
                        </div>
                    )}

                    {detailRow && (
                        <DialogFooter className="flex flex-wrap justify-between gap-2 border-t bg-muted/30 px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => setDetailRow(null)}>Close</Button>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" onClick={() => router.visit(`/grocery/stock-ledger?variant_id=${detailRow.variant_id}&warehouse_id=${detailRow.warehouse_id}`)}>
                                    <BookOpen className="mr-1.5 h-3.5 w-3.5" /> View Stock Ledger
                                </Button>
                                <Button size="sm" onClick={() => router.visit(`/grocery/current-stock?search=${encodeURIComponent(detailRow.variant?.sku ?? '')}`)}>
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
