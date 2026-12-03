import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    ArrowLeftRight,
    BookOpen,
    Calculator,
    CheckCircle2,
    Download,
    Eye,
    FileText,
    History,
    Layers,
    Package,
    RotateCcw,
    Search,
    Settings,
    ShieldCheck,
    TrendingDown,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable, DataTableColumnHeader, useActiveRow } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { type PaginationMeta } from '@/components/ServerPagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatBdt, formatQuantity } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';
import {
    CostLayersVisualList,
    FifoWeightedSimulator,
    HistoricalCoverageCard,
    LandedCostCalculator,
    WeeklyCogsTrendChart,
} from './CogsVisuals';

interface LedgerRow {
    id: number;
    posted_at: string;
    valuation_method: string;
    base_quantity: string;
    unit_cost: string;
    allocated_cost: string;
    sale_invoice?: { id: number; invoice_number: string; invoice_date: string } | null;
    variant?: { id: number; sku: string; product?: { name: string; name_bn?: string | null } | null; base_unit?: { short_name: string } | null } | null;
    warehouse?: { id: number; name: string } | null;
    cost_layer?: { id: number; source_type: string; source_id: number; acquired_at: string; unit_cost: string } | null;
}

interface PurchaseHistoryRow {
    id: number;
    quantity: string;
    base_quantity?: string;
    unit_price: string;
    line_total: string;
    invoice?: { id: number; invoice_number: string; invoice_date: string; supplier?: { name: string } | null; warehouse?: { name: string } | null } | null;
    variant?: { id: number; sku: string; product?: { name: string } | null; base_unit?: { short_name: string } | null } | null;
}

interface CostLayerRow {
    id: number;
    source_type: string;
    source_id: number;
    acquired_at: string;
    original_quantity: string;
    remaining_quantity: string;
    unit_cost: string;
    original_value: string;
    remaining_value: string;
    is_cost_known: boolean;
    variant?: { sku: string; product?: { name: string } | null; base_unit?: { short_name: string } | null } | null;
    warehouse?: { name: string } | null;
}

interface ReturnCostRow {
    id: number;
    condition_type: string;
    valuation_method: string;
    base_quantity: string;
    unit_cost: string;
    restored_cost_amount: string;
    impaired_cost_amount: string;
    sales_return?: { return_number: string; return_date: string; sale_invoice?: { invoice_number: string } | null } | null;
    variant?: { sku: string; product?: { name: string } | null; base_unit?: { short_name: string } | null } | null;
    warehouse?: { name: string } | null;
}

interface Props {
    activeTab: string;
    dashboard: {
        valuation_method: string;
        kpis: {
            gross_sales_cogs: string;
            return_cost_adjustments: string;
            return_impairment: string;
            net_cogs: string;
            inventory_carrying_value: string;
            cost_coverage_pct: number | null;
            missing_cost_issues: number;
            total_sales_lines: number;
            costed_lines: number;
            incomplete_lines: number;
            unknown_layers: number;
        };
        by_warehouse: { warehouse_id: number | null; warehouse_name: string; gross_cogs: string; line_count: number }[];
        top_products: { variant_id: number; sku: string; product_name: string; total_qty: string; total_cogs: string }[];
    };
    ledger: PaginationMeta & { data: LedgerRow[] };
    productHistory: PaginationMeta & { data: PurchaseHistoryRow[] };
    costLayers: {
        kpis: { active_layers: number; exhausted_layers: number; known_remaining_value: string; unknown_cost_layers: number };
        layers: PaginationMeta & { data: CostLayerRow[] };
    };
    returnAdjustments: PaginationMeta & { data: ReturnCostRow[] };
    warehouses: { id: number; name: string; code?: string | null }[];
    variants: { id: number; sku: string; name: string | null; product?: { name: string } | null }[];
    filters: {
        search: string;
        warehouse_id: string;
        variant_id: string;
        date_from: string;
        date_to: string;
        per_page: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Financial Management', href: '/grocery/expenses' },
    { title: 'Cost of Goods Sold', href: '/grocery/cogs' },
];

const NAV_TABS = [
    { key: 'overview', label: 'Cost Overview', href: '/grocery/cogs' },
    { key: 'ledger', label: 'Sales Cost Ledger', href: '/grocery/cogs/ledger' },
    { key: 'product-history', label: 'Product Cost History', href: '/grocery/cogs/product-cost-history' },
    { key: 'cost-layers', label: 'Inventory Cost Layers', href: '/grocery/cogs/cost-layers' },
    { key: 'returns', label: 'Return Cost Adjustments', href: '/grocery/cogs/returns' },
    { key: 'reconciliation', label: 'Cost Reconciliation', href: '/grocery/cogs/reconciliation' },
    { key: 'settings', label: 'Settings', href: '/grocery/cogs/settings' },
];

export default function CogsIndex({
    activeTab,
    dashboard,
    ledger,
    productHistory,
    costLayers,
    returnAdjustments,
    warehouses,
    filters,
}: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || '');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');
    const [selectedLedger, setSelectedLedger] = useState<LedgerRow | null>(null);
    const { activeRowId, activateRow } = useActiveRow<number>();

    const currentRoute = NAV_TABS.find((t) => t.key === activeTab)?.href ?? '/grocery/cogs';

    const applyFilters = (page = 1, perPage = filters.per_page || 10) => {
        router.get(
            currentRoute,
            {
                search: search || undefined,
                warehouse_id: warehouseId || undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                per_page: perPage,
                page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const clearFilters = () => {
        setSearch('');
        setWarehouseId('');
        setDateFrom('');
        setDateTo('');
        router.get(currentRoute, {}, { preserveState: true, replace: true });
    };

    const ledgerColumns = useMemo<ColumnDef<LedgerRow>[]>(
        () => [
            {
                id: 'invoice',
                accessorFn: (r) => r.sale_invoice?.invoice_number ?? '—',
                header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice" />,
                cell: ({ row }) => (
                    <button
                        type="button"
                        onClick={() => {
                            activateRow(row.original.id);
                            setSelectedLedger(row.original);
                        }}
                        className="font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                        {row.original.sale_invoice?.invoice_number ?? '—'}
                    </button>
                ),
            },
            {
                id: 'product',
                accessorFn: (r) => r.variant?.product?.name ?? '',
                header: ({ column }) => <DataTableColumnHeader column={column} title="Product / SKU" />,
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                    </div>
                ),
            },
            {
                id: 'warehouse',
                accessorFn: (r) => r.warehouse?.name ?? '—',
                header: ({ column }) => <DataTableColumnHeader column={column} title="Warehouse" />,
                cell: ({ row }) => <span className="text-xs">{row.original.warehouse?.name ?? '—'}</span>,
            },
            {
                id: 'base_quantity',
                accessorKey: 'base_quantity',
                header: ({ column }) => <DataTableColumnHeader column={column} title="Base Qty" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {formatQuantity(row.original.base_quantity, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'unit_cost',
                accessorKey: 'unit_cost',
                header: ({ column }) => <DataTableColumnHeader column={column} title="Unit Cost" align="right" />,
                cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.unit_cost)}</div>,
            },
            {
                id: 'allocated_cost',
                accessorKey: 'allocated_cost',
                header: ({ column }) => <DataTableColumnHeader column={column} title="Allocated COGS" align="right" />,
                cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold">{formatBdt(row.original.allocated_cost)}</div>,
            },
            {
                id: 'valuation_method',
                accessorKey: 'valuation_method',
                header: 'Method',
                cell: ({ row }) => <Badge variant="outline" className="uppercase text-[11px]">{row.original.valuation_method}</Badge>,
            },
            {
                id: 'actions',
                enableHiding: false,
                header: () => <div className="text-right">Details</div>,
                cell: ({ row }) => (
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                                activateRow(row.original.id);
                                setSelectedLedger(row.original);
                            }}
                        >
                            <Eye className="h-4 w-4" />
                        </Button>
                    </div>
                ),
            },
        ],
        [activateRow],
    );

    const historyColumns = useMemo<ColumnDef<PurchaseHistoryRow>[]>(
        () => [
            {
                id: 'invoice',
                accessorFn: (r) => r.invoice?.invoice_number ?? '—',
                header: 'Purchase #',
                cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.invoice?.invoice_number ?? '—'}</span>,
            },
            {
                id: 'supplier',
                accessorFn: (r) => r.invoice?.supplier?.name ?? '—',
                header: 'Supplier',
                cell: ({ row }) => <span className="text-xs">{row.original.invoice?.supplier?.name ?? '—'}</span>,
            },
            {
                id: 'product',
                accessorFn: (r) => r.variant?.product?.name ?? '—',
                header: 'Product / SKU',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                    </div>
                ),
            },
            {
                id: 'quantity',
                header: () => <div className="text-right">Received Qty</div>,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {formatQuantity(row.original.base_quantity ?? row.original.quantity, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'unit_price',
                header: () => <div className="text-right">Unit Cost</div>,
                cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.unit_price)}</div>,
            },
            {
                id: 'line_total',
                header: () => <div className="text-right">Total</div>,
                cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold">{formatBdt(row.original.line_total)}</div>,
            },
        ],
        [],
    );

    const layerColumns = useMemo<ColumnDef<CostLayerRow>[]>(
        () => [
            {
                id: 'id',
                header: 'Layer',
                cell: ({ row }) => <span className="font-mono text-xs font-semibold">LYR-{row.original.id}</span>,
            },
            {
                id: 'product',
                header: 'Product / SKU',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                    </div>
                ),
            },
            {
                id: 'warehouse',
                header: 'Warehouse',
                cell: ({ row }) => <span className="text-xs">{row.original.warehouse?.name ?? '—'}</span>,
            },
            {
                id: 'remaining_quantity',
                header: () => <div className="text-right">Remaining Qty</div>,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {formatQuantity(row.original.remaining_quantity, row.original.variant?.base_unit?.short_name)}
                    </div>
                ),
            },
            {
                id: 'unit_cost',
                header: () => <div className="text-right">Unit Cost</div>,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {row.original.is_cost_known ? formatBdt(row.original.unit_cost) : <Badge variant="outline">Unknown Cost</Badge>}
                    </div>
                ),
            },
            {
                id: 'remaining_value',
                header: () => <div className="text-right">Remaining Value</div>,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs font-semibold">
                        {row.original.is_cost_known ? formatBdt(row.original.remaining_value) : 'Unknown'}
                    </div>
                ),
            },
        ],
        [],
    );

    const returnColumns = useMemo<ColumnDef<ReturnCostRow>[]>(
        () => [
            {
                id: 'return_number',
                header: 'Return #',
                cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.sales_return?.return_number ?? '—'}</span>,
            },
            {
                id: 'product',
                header: 'Product / SKU',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.variant?.product?.name ?? '—'}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.variant?.sku}</div>
                    </div>
                ),
            },
            {
                id: 'condition_type',
                header: 'Condition',
                cell: ({ row }) => <Badge variant="outline" className="capitalize text-xs">{row.original.condition_type}</Badge>,
            },
            {
                id: 'restored_cost_amount',
                header: () => <div className="text-right">Restored Value</div>,
                cell: ({ row }) => <div className="text-right font-mono text-xs text-emerald-600">{formatBdt(row.original.restored_cost_amount)}</div>,
            },
            {
                id: 'impaired_cost_amount',
                header: () => <div className="text-right">Impairment</div>,
                cell: ({ row }) => <div className="text-right font-mono text-xs text-rose-600">{formatBdt(row.original.impaired_cost_amount)}</div>,
            },
        ],
        [],
    );

    const coverageDisplay =
        dashboard.kpis.cost_coverage_pct !== null ? `${dashboard.kpis.cost_coverage_pct}%` : 'Not Applicable';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Cost of Goods Sold" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Cost of Goods Sold"
                    description="Track historical sales costs, acquisition cost changes, inventory cost allocations, and valuation reconciliation."
                    icon={Calculator}
                    accent="indigo"
                    meta={<Badge variant="secondary" className="uppercase font-mono text-xs">{dashboard.valuation_method}</Badge>}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" onClick={() => window.open('/grocery/cogs/export', '_blank')}>
                                <Download className="mr-1.5 h-4 w-4" /> Export CSV
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => window.open('/grocery/cogs/pdf', '_blank')}>
                                <FileText className="mr-1.5 h-4 w-4" /> Statement PDF
                            </Button>
                            <Button size="sm" asChild>
                                <Link href="/grocery/valuation">
                                    <Layers className="mr-1.5 h-4 w-4" /> Inventory Valuation
                                </Link>
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard index={0} title="Gross Sales COGS" value={formatBdt(dashboard.kpis.gross_sales_cogs)} subtitle="Original cost of posted sales" icon={Wallet} color="indigo" />
                    <MetricCard index={1} title="Return Adjustments" value={formatBdt(dashboard.kpis.return_cost_adjustments)} subtitle="Restored return cost value" icon={TrendingDown} color="blue" />
                    <MetricCard index={2} title="Net COGS" value={formatBdt(dashboard.kpis.net_cogs)} subtitle="Sales cost after return restorations" icon={CheckCircle2} color="emerald" />
                    <MetricCard index={3} title="Carrying Value" value={formatBdt(dashboard.kpis.inventory_carrying_value)} subtitle="Known current inventory value" icon={Package} color="violet" />
                    <MetricCard index={4} title="Cost Coverage" value={coverageDisplay} subtitle={`${dashboard.kpis.costed_lines} of ${dashboard.kpis.total_sales_lines} sales lines`} icon={ShieldCheck} color="amber" />
                    <MetricCard index={5} title="Missing Cost Issues" value={dashboard.kpis.missing_cost_issues} subtitle="Incomplete snapshots or unknown layers" icon={AlertTriangle} color="rose" />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-1.5 border-b pb-2.5">
                    {NAV_TABS.map((t) => (
                        <Button
                            key={t.key}
                            size="sm"
                            variant={activeTab === t.key ? 'default' : 'ghost'}
                            className="h-8 rounded-full px-3 text-xs"
                            asChild
                        >
                            <Link href={t.href}>{t.label}</Link>
                        </Button>
                    ))}
                </div>

                <ErpFilterBar>
                    <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search invoice, product, SKU..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters(1)}
                                className="pl-9"
                            />
                        </div>
                        <Select value={warehouseId || 'all'} onValueChange={(v) => setWarehouseId(v === 'all' ? '' : v)}>
                            <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                        <div className="flex items-center justify-end gap-2">
                            <Button size="sm" onClick={() => applyFilters(1)}>Apply</Button>
                            <Button size="sm" variant="ghost" onClick={clearFilters}>
                                <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear
                            </Button>
                        </div>
                    </div>
                </ErpFilterBar>

                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <HistoricalCoverageCard
                            costedLines={dashboard.kpis.costed_lines}
                            totalSalesLines={dashboard.kpis.total_sales_lines}
                            coveragePct={dashboard.kpis.cost_coverage_pct}
                        />

                        <WeeklyCogsTrendChart
                            grossCogs={Number(dashboard.kpis.gross_sales_cogs || 0)}
                            netCogs={Number(dashboard.kpis.net_cogs || 0)}
                        />

                        <div className="grid gap-6 lg:grid-cols-2">
                        <ErpSectionCard title="COGS by Warehouse" description="Authoritative sales issue cost by location." icon={Layers} accent="indigo">
                            {dashboard.by_warehouse.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No posted sales cost allocations in the selected period.</p>
                            ) : (
                                <div className="space-y-2 text-xs">
                                    {dashboard.by_warehouse.map((w) => (
                                        <div key={String(w.warehouse_id)} className="flex items-center justify-between rounded-lg border p-2.5">
                                            <span className="font-medium">{w.warehouse_name} ({w.line_count} lines)</span>
                                            <span className="font-mono font-semibold">{formatBdt(w.gross_cogs)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ErpSectionCard>

                        <ErpSectionCard title="Top Cost-Contributing Products" description="Highest historical COGS products." icon={BookOpen} accent="emerald">
                            {dashboard.top_products.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No posted sales cost allocations yet.</p>
                            ) : (
                                <div className="space-y-2 text-xs">
                                    {dashboard.top_products.map((p) => (
                                        <div key={p.variant_id} className="flex items-center justify-between rounded-lg border p-2.5">
                                            <div>
                                                <div className="font-medium">{p.product_name}</div>
                                                <div className="font-mono text-muted-foreground">{p.sku}</div>
                                            </div>
                                            <span className="font-mono font-semibold">{formatBdt(p.total_cogs)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ErpSectionCard>
                        </div>
                    </div>
                )}

                {activeTab === 'ledger' && (
                    ledger.data.length === 0 ? (
                        <EmptyState icon={BookOpen} title="No Sales Cost Allocations Yet" description="Posted sales invoices automatically record immutable FIFO or weighted-average cost snapshots here." />
                    ) : (
                        <DataTable
                            tableId="grocery_cogs_ledger"
                            columns={ledgerColumns}
                            data={ledger.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={ledger}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                            activeRowId={activeRowId}
                        />
                    )
                )}

                {activeTab === 'product-history' && (
                    productHistory.data.length === 0 ? (
                        <EmptyState icon={History} title="No Posted Purchase Cost History" description="Posted purchases record historical acquisition prices and suppliers here." />
                    ) : (
                        <DataTable
                            tableId="grocery_cogs_product_history"
                            columns={historyColumns}
                            data={productHistory.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={productHistory}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {activeTab === 'cost-layers' && (
                    costLayers.layers.data.length === 0 ? (
                        <EmptyState icon={Layers} title="No Inventory Cost Layers" description="Acquisitions via purchases, opening stock, and repacking create traceable cost layers." />
                    ) : (
                        <DataTable
                            tableId="grocery_cogs_cost_layers"
                            columns={layerColumns}
                            data={costLayers.layers.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={costLayers.layers}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {activeTab === 'returns' && (
                    returnAdjustments.data.length === 0 ? (
                        <EmptyState icon={ArrowLeftRight} title="No Return Cost Adjustments" description="Sales returns preserve original sold cost allocations and record damaged-return impairment separately." />
                    ) : (
                        <DataTable
                            tableId="grocery_cogs_returns"
                            columns={returnColumns}
                            data={returnAdjustments.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={returnAdjustments}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {activeTab === 'reconciliation' && (
                    <ErpSectionCard title="Cost & Snapshot Reconciliation" description="Compares posted sales lines against authoritative cost snapshots." icon={ShieldCheck} accent="emerald">
                        <div className="grid gap-4 sm:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">Posted Sales Lines</div>
                                <div className="mt-1 font-mono text-lg font-bold">{dashboard.kpis.total_sales_lines}</div>
                            </div>
                            <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">Fully Costed Lines</div>
                                <div className="mt-1 font-mono text-lg font-bold text-emerald-600">{dashboard.kpis.costed_lines}</div>
                            </div>
                            <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">Missing / Incomplete</div>
                                <div className="mt-1 font-mono text-lg font-bold text-rose-600">{dashboard.kpis.missing_cost_issues}</div>
                            </div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'settings' && (
                    <ErpSectionCard title="Authoritative Valuation Policy" description="COGS uses the business-level G032 inventory valuation configuration." icon={Settings} accent="indigo">
                        <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
                            <div>
                                <div className="font-semibold uppercase">Active Method: {dashboard.valuation_method}</div>
                                <p className="text-xs text-muted-foreground">Historical posted sales cost snapshots remain immutable when valuation settings change.</p>
                            </div>
                            <Button size="sm" variant="outline" asChild>
                                <Link href="/grocery/valuation">Manage Valuation Settings</Link>
                            </Button>
                        </div>
                    </ErpSectionCard>
                )}
            </div>

            <FinancialWorkspaceDialog
                open={Boolean(selectedLedger)}
                onOpenChange={(open) => !open && setSelectedLedger(null)}
                title={`Sales Cost Allocation — ${selectedLedger?.sale_invoice?.invoice_number || ''}`}
                subtitle={selectedLedger ? `${selectedLedger.variant?.product?.name || ''} (${selectedLedger.variant?.sku || ''})` : ''}
                icon={<Calculator className="h-5 w-5" />}
                footer={<Button type="button" variant="outline" onClick={() => setSelectedLedger(null)}>Close</Button>}
            >
                {selectedLedger && (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border p-4 text-xs sm:grid-cols-3">
                        <div><span className="text-muted-foreground">Invoice:</span> <span className="font-mono font-semibold">{selectedLedger.sale_invoice?.invoice_number}</span></div>
                        <div><span className="text-muted-foreground">Warehouse:</span> <span className="font-medium">{selectedLedger.warehouse?.name || '—'}</span></div>
                        <div><span className="text-muted-foreground">Method:</span> <span className="uppercase font-semibold">{selectedLedger.valuation_method}</span></div>
                        <div><span className="text-muted-foreground">Base Qty:</span> <span className="font-mono">{formatQuantity(selectedLedger.base_quantity, selectedLedger.variant?.base_unit?.short_name)}</span></div>
                        <div><span className="text-muted-foreground">Unit Cost:</span> <span className="font-mono">{formatBdt(selectedLedger.unit_cost)}</span></div>
                        <div><span className="text-muted-foreground">Allocated COGS:</span> <span className="font-mono font-bold text-emerald-600">{formatBdt(selectedLedger.allocated_cost)}</span></div>
                    </div>
                )}
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
