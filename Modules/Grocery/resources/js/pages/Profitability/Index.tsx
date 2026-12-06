import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    BarChart3,
    Building2,
    Calculator,
    CheckCircle2,
    Download,
    Eye,
    FileText,
    Layers,
    Percent,
    RotateCcw,
    Settings,
    Store,
    Tag,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable, useActiveRow } from '@/components/data-table';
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
    GrossProfitReconciliationCard,
    ProductProfitabilitySimulator,
    RevenueCogsProfitChart,
} from './ProfitabilityVisuals';

interface ProductProfitRow {
    variant_id: number;
    product_name: string;
    product_name_bn?: string | null;
    sku: string;
    base_unit?: string | null;
    net_qty: string;
    gross_sales: string;
    discounts: string;
    net_sales: string;
    cogs: string;
    gross_profit: string;
}

interface CategoryProfitRow {
    category_id: number;
    category_name: string;
    products_sold: number;
    net_sales: string;
    cogs: string;
    gross_profit: string;
}

interface InvoiceProfitRow {
    id: number;
    invoice_number: string;
    invoice_date: string;
    net_sales_excluding_tax: string;
    total_cogs: string;
    total_gross_profit: string;
    shop?: { id: number; name: string } | null;
    customer?: { id: number; name: string } | null;
}

interface ReturnImpactRow {
    id: number;
    condition_type: string;
    base_quantity: string;
    restored_cost_amount: string;
    impaired_cost_amount: string;
    sales_return?: {
        id: number;
        return_number: string;
        return_date: string;
        net_before_tax_reversed: string;
        sale_invoice?: { id: number; invoice_number: string } | null;
    } | null;
    variant?: { sku: string; product?: { name: string } | null } | null;
    warehouse?: { name: string } | null;
}

interface Props {
    activeTab: string;
    filters: {
        date_from?: string;
        date_to?: string;
        shop_id?: string;
        warehouse_id?: string;
        search?: string;
        per_page: number;
    };
    dashboard: {
        kpis: {
            gross_sales: string;
            sales_discounts: string;
            return_revenue_impact: string;
            net_sales_revenue: string;
            net_cogs: string;
            gross_profit: string;
            gross_margin_pct: number | null;
            restored_cost_total: string;
            impaired_cost_total: string;
            total_sales_lines: number;
            costed_lines: number;
            missing_cost_lines: number;
            cost_coverage_pct: number | null;
        };
        by_shop: Array<{
            shop_id: number | null;
            shop_name: string;
            invoice_count: number;
            net_sales: string;
            total_cogs: string;
            gross_profit: string;
            margin_pct: number | null;
        }>;
    };
    products: PaginationMeta & { data: ProductProfitRow[] };
    categories: PaginationMeta & { data: CategoryProfitRow[] };
    invoices: PaginationMeta & { data: InvoiceProfitRow[] };
    returns: PaginationMeta & { data: ReturnImpactRow[] };
    shops: Array<{ id: number; name: string }>;
    warehouses: Array<{ id: number; name: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery/dashboard' },
    { title: 'Profitability', href: '/grocery/profitability' },
];

const TABS = [
    { key: 'overview', label: 'Overview', href: '/grocery/profitability', icon: BarChart3 },
    { key: 'products', label: 'Product Profitability', href: '/grocery/profitability/products', icon: Layers },
    { key: 'categories', label: 'Category Profitability', href: '/grocery/profitability/categories', icon: Tag },
    { key: 'shops', label: 'Shop Profitability', href: '/grocery/profitability/shops', icon: Store },
    { key: 'margins', label: 'Invoice Margins', href: '/grocery/profitability/margins', icon: Percent },
    { key: 'discounts', label: 'Discount Impact', href: '/grocery/profitability/discounts', icon: Wallet },
    { key: 'returns', label: 'Return Impact', href: '/grocery/profitability/returns', icon: RotateCcw },
    { key: 'reports', label: 'Reports & Simulator', href: '/grocery/profitability/reports', icon: Calculator },
    { key: 'settings', label: 'Settings', href: '/grocery/profitability/settings', icon: Settings },
];

export default function ProfitabilityIndex({
    activeTab,
    filters,
    dashboard,
    products,
    categories,
    invoices,
    returns,
    shops,
    warehouses,
}: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [shopId, setShopId] = useState(filters.shop_id ?? 'all');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id ?? 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
    const [dateTo, setDateTo] = useState(filters.date_to ?? '');
    const [selectedProduct, setSelectedProduct] = useState<ProductProfitRow | null>(null);
    const { activeRowId, activateRow } = useActiveRow();

    const [simCost, setSimCost] = useState('80');
    const [simPrice, setSimPrice] = useState('100');
    const [simDiscount, setSimDiscount] = useState('0');
    const [simQty, setSimQty] = useState('10');

    const k = dashboard.kpis;
    const netProfitNum = Number(k.gross_profit || 0);
    const coveragePct = k.cost_coverage_pct ?? (k.total_sales_lines === 0 ? 100 : 0);

    const applyFilters = (page = 1, perPage = filters.per_page) => {
        const current = TABS.find((t) => t.key === activeTab)?.href ?? '/grocery/profitability';
        router.get(
            current,
            {
                search: search || undefined,
                shop_id: shopId !== 'all' ? shopId : undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                page,
                per_page: perPage,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const productColumns = useMemo<ColumnDef<ProductProfitRow>[]>(
        () => [
            {
                id: 'product',
                header: 'Product / SKU',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.product_name}</div>
                        <div className="font-mono text-xs text-muted-foreground">{row.original.sku}</div>
                    </div>
                ),
            },
            {
                id: 'net_qty',
                header: () => <div className="text-right">Net Qty</div>,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-xs">
                        {formatQuantity(row.original.net_qty, row.original.base_unit ?? undefined)}
                    </div>
                ),
            },
            {
                id: 'net_sales',
                header: () => <div className="text-right">Net Sales</div>,
                cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.net_sales)}</div>,
            },
            {
                id: 'cogs',
                header: () => <div className="text-right">Historical COGS</div>,
                cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.cogs)}</div>,
            },
            {
                id: 'gross_profit',
                header: () => <div className="text-right">Gross Profit</div>,
                cell: ({ row }) => {
                    const gp = Number(row.original.gross_profit || 0);
                    return (
                        <div className={`text-right font-mono text-xs font-semibold ${gp < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {formatBdt(gp)}
                        </div>
                    );
                },
            },
            {
                id: 'margin',
                header: () => <div className="text-right">Margin</div>,
                cell: ({ row }) => {
                    const ns = Number(row.original.net_sales || 0);
                    const gp = Number(row.original.gross_profit || 0);
                    const m = ns > 0 ? ((gp / ns) * 100).toFixed(2) + '%' : 'N/A';
                    return <div className="text-right font-mono text-xs">{m}</div>;
                },
            },
            {
                id: 'actions',
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => (
                    <div className="text-right">
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                activateRow(row.original.variant_id);
                                setSelectedProduct(row.original);
                            }}
                        >
                            <Eye className="mr-1.5 h-3.5 w-3.5" /> Details
                        </Button>
                    </div>
                ),
            },
        ],
        [activateRow],
    );

    const categoryColumns = useMemo<ColumnDef<CategoryProfitRow>[]>(
        () => [
            { id: 'category', header: 'Category', cell: ({ row }) => <span className="font-medium">{row.original.category_name}</span> },
            { id: 'products_sold', header: () => <div className="text-right">Products Sold</div>, cell: ({ row }) => <div className="text-right font-mono text-xs">{row.original.products_sold}</div> },
            { id: 'net_sales', header: () => <div className="text-right">Net Sales</div>, cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.net_sales)}</div> },
            { id: 'cogs', header: () => <div className="text-right">COGS</div>, cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.cogs)}</div> },
            {
                id: 'gross_profit',
                header: () => <div className="text-right">Gross Profit</div>,
                cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold">{formatBdt(row.original.gross_profit)}</div>,
            },
            {
                id: 'margin',
                header: () => <div className="text-right">Weighted Margin</div>,
                cell: ({ row }) => {
                    const ns = Number(row.original.net_sales || 0);
                    const gp = Number(row.original.gross_profit || 0);
                    return <div className="text-right font-mono text-xs">{ns > 0 ? `${((gp / ns) * 100).toFixed(2)}%` : 'N/A'}</div>;
                },
            },
        ],
        [],
    );

    const invoiceColumns = useMemo<ColumnDef<InvoiceProfitRow>[]>(
        () => [
            { id: 'invoice', header: 'Invoice', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.invoice_number}</span> },
            { id: 'date', header: 'Date', cell: ({ row }) => <span className="text-xs">{row.original.invoice_date}</span> },
            { id: 'shop', header: 'Shop', cell: ({ row }) => <span className="text-xs">{row.original.shop?.name ?? '—'}</span> },
            { id: 'net_sales', header: () => <div className="text-right">Net Sales</div>, cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.net_sales_excluding_tax)}</div> },
            { id: 'cogs', header: () => <div className="text-right">COGS</div>, cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.total_cogs)}</div> },
            { id: 'gross_profit', header: () => <div className="text-right">Gross Profit</div>, cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold">{formatBdt(row.original.total_gross_profit)}</div> },
        ],
        [],
    );

    const returnColumns = useMemo<ColumnDef<ReturnImpactRow>[]>(
        () => [
            { id: 'return_number', header: 'Return #', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.sales_return?.return_number ?? '—'}</span> },
            { id: 'product', header: 'Product', cell: ({ row }) => <span className="text-xs">{row.original.variant?.product?.name ?? row.original.variant?.sku ?? '—'}</span> },
            { id: 'condition', header: 'Condition', cell: ({ row }) => <Badge variant="secondary">{row.original.condition_type}</Badge> },
            { id: 'restored', header: () => <div className="text-right">Restored Cost</div>, cell: ({ row }) => <div className="text-right font-mono text-xs text-emerald-600">{formatBdt(row.original.restored_cost_amount)}</div> },
            { id: 'impaired', header: () => <div className="text-right">Impairment</div>, cell: ({ row }) => <div className="text-right font-mono text-xs text-rose-600">{formatBdt(row.original.impaired_cost_amount)}</div> },
        ],
        [],
    );

    const simNetRev = Math.max(0, ((Number(simPrice) || 0) - (Number(simDiscount) || 0)) * (Number(simQty) || 0));
    const simTotalCost = (Number(simCost) || 0) * (Number(simQty) || 0);
    const simGp = simNetRev - simTotalCost;
    const simMargin = simNetRev > 0 ? (simGp / simNetRev) * 100 : 0;
    const simMarkup = simTotalCost > 0 ? (simGp / simTotalCost) * 100 : 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Gross Profit & Profitability" />

            <div className="space-y-6 p-4 md:p-6">
                <PageHeader
                    title="Gross Profit & Profitability"
                    description="Analyze actual sales revenue, historical acquisition costs, product margins and business profitability."
                    icon={TrendingUp}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/profitability/export">
                                    <Download className="mr-1.5 h-4 w-4" /> Export CSV
                                </a>
                            </Button>
                            <Button size="sm" asChild>
                                <a href="/grocery/profitability/pdf" target="_blank" rel="noreferrer">
                                    <FileText className="mr-1.5 h-4 w-4" /> PDF Statement
                                </a>
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard title="Net Sales Revenue" value={formatBdt(k.net_sales_revenue)} description="Posted sales after adjustments" icon={Wallet} variant="blue" />
                    <MetricCard title="Cost of Goods Sold" value={formatBdt(k.net_cogs)} description="Historical acquisition cost" icon={Layers} variant="amber" />
                    <MetricCard
                        title="Gross Profit"
                        value={formatBdt(k.gross_profit)}
                        description="Net revenue less COGS"
                        icon={TrendingUp}
                        variant={netProfitNum < 0 ? 'rose' : 'emerald'}
                    />
                    <MetricCard
                        title="Gross Margin"
                        value={k.gross_margin_pct !== null ? `${k.gross_margin_pct}%` : 'N/A'}
                        description="Gross profit ÷ net sales"
                        icon={Percent}
                        variant="violet"
                    />
                    <MetricCard title="Sales Discounts" value={formatBdt(k.sales_discounts)} description="Recognized sales discounts" icon={Tag} variant="amber" />
                    <MetricCard title="Return Revenue Impact" value={formatBdt(k.return_revenue_impact)} description="Posted sales return reversals" icon={RotateCcw} variant="rose" />
                </MetricCardGrid>

                <div className="rounded-xl border border-emerald-200/70 bg-card p-4 shadow-xs dark:border-emerald-900/40">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            {k.missing_cost_lines > 0 ? (
                                <AlertTriangle className="h-5 w-5 text-amber-500" />
                            ) : (
                                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            )}
                            <div>
                                <p className="text-sm font-semibold text-foreground">
                                    {k.missing_cost_lines > 0 ? 'Gross Profit Incomplete' : 'Historical Cost Coverage'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {k.total_sales_lines > 0
                                        ? `${k.costed_lines} of ${k.total_sales_lines} posted sales lines have complete cost snapshots (${k.missing_cost_lines} missing)`
                                        : 'No posted sales lines in the selected period yet'}
                                </p>
                            </div>
                        </div>
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{coveragePct.toFixed(0)}%</span>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950/60">
                        <div className="h-full rounded-full bg-emerald-600 transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, coveragePct))}%` }} />
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {TABS.map((t) => {
                        const Icon = t.icon;
                        const active = activeTab === t.key;
                        return (
                            <Button key={t.key} size="sm" variant={active ? 'default' : 'outline'} asChild>
                                <Link href={t.href} preserveState preserveScroll>
                                    <Icon className="mr-1.5 h-3.5 w-3.5" /> {t.label}
                                </Link>
                            </Button>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search product or SKU..."
                        className="w-[220px]"
                    />
                    <Select value={shopId} onValueChange={setShopId}>
                        <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Shops" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Shops</SelectItem>
                            {shops.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Select value={warehouseId} onValueChange={setWarehouseId}>
                        <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Warehouses</SelectItem>
                            {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-[155px]" />
                    <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-[155px]" />
                    <Button size="sm" onClick={() => applyFilters(1)}>Apply</Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setSearch('');
                            setShopId('all');
                            setWarehouseId('all');
                            setDateFrom('');
                            setDateTo('');
                            router.get('/grocery/profitability', {}, { preserveState: true });
                        }}
                    >
                        Clear
                    </Button>
                </div>

                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <RevenueCogsProfitChart
                            netSales={Number(k.net_sales_revenue || 0)}
                            cogs={Number(k.net_cogs || 0)}
                            grossProfit={Number(k.gross_profit || 0)}
                        />
                        <div className="grid gap-6 lg:grid-cols-2">
                        <ErpSectionCard title="Shop Profitability" description="Net sales, historical COGS, and gross profit by shop." icon={Building2} accent="indigo">
                            {dashboard.by_shop.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No posted sales invoices in the selected period.</p>
                            ) : (
                                <div className="space-y-2 text-xs">
                                    {dashboard.by_shop.map((s) => (
                                        <div key={String(s.shop_id)} className="flex items-center justify-between rounded-lg border p-2.5">
                                            <div>
                                                <div className="font-medium">{s.shop_name}</div>
                                                <div className="text-muted-foreground">{s.invoice_count} invoices · Margin {s.margin_pct !== null ? `${s.margin_pct}%` : 'N/A'}</div>
                                            </div>
                                            <span className="font-mono font-semibold text-emerald-600">{formatBdt(s.gross_profit)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ErpSectionCard>

                        <ErpSectionCard title="Top Profit-Contributing Products" description="Ranked by historical gross profit." icon={TrendingUp} accent="emerald">
                            {products.data.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No posted product sales yet.</p>
                            ) : (
                                <div className="space-y-2 text-xs">
                                    {products.data.slice(0, 5).map((p) => (
                                        <div key={p.variant_id} className="flex items-center justify-between rounded-lg border p-2.5">
                                            <div>
                                                <div className="font-medium">{p.product_name}</div>
                                                <div className="font-mono text-muted-foreground">{p.sku}</div>
                                            </div>
                                            <span className="font-mono font-semibold text-emerald-600">{formatBdt(p.gross_profit)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ErpSectionCard>
                        </div>
                    </div>
                )}

                {activeTab === 'products' && (
                    products.data.length === 0 ? (
                        <EmptyState icon={Layers} title="No Product Profitability Data" description="Posted sales invoices with historical cost snapshots will appear here." />
                    ) : (
                        <DataTable
                            tableId="grocery_profitability_products"
                            columns={productColumns}
                            data={products.data}
                            getRowId={(r) => String(r.variant_id)}
                            manualPagination
                            paginationMeta={products}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                            activeRowId={activeRowId}
                        />
                    )
                )}

                {activeTab === 'categories' && (
                    categories.data.length === 0 ? (
                        <EmptyState icon={Tag} title="No Category Profitability Data" description="Posted sales by product category will appear here." />
                    ) : (
                        <DataTable
                            tableId="grocery_profitability_categories"
                            columns={categoryColumns}
                            data={categories.data}
                            getRowId={(r) => String(r.category_id)}
                            manualPagination
                            paginationMeta={categories}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {(activeTab === 'shops' || activeTab === 'margins' || activeTab === 'discounts') && (
                    invoices.data.length === 0 ? (
                        <EmptyState icon={FileText} title="No Invoice Margin Data" description="Posted sales invoices will appear here." />
                    ) : (
                        <DataTable
                            tableId="grocery_profitability_invoices"
                            columns={invoiceColumns}
                            data={invoices.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={invoices}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {activeTab === 'returns' && (
                    returns.data.length === 0 ? (
                        <EmptyState icon={RotateCcw} title="No Sales Return Cost Impacts" description="Posted sales returns and damaged-return impairments will appear here." />
                    ) : (
                        <DataTable
                            tableId="grocery_profitability_returns"
                            columns={returnColumns}
                            data={returns.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={returns}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {(activeTab === 'reports' || activeTab === 'settings') && (
                    <div className="space-y-6">
                        <GrossProfitReconciliationCard
                            grossSales={Number(k.gross_sales || 0)}
                            discounts={Number(k.sales_discounts || 0)}
                            returns={Number(k.return_revenue_impact || 0)}
                            netSales={Number(k.net_sales_revenue || 0)}
                            cogs={Number(k.net_cogs || 0)}
                            grossProfit={Number(k.gross_profit || 0)}
                            marginPct={k.gross_margin_pct}
                        />
                        <ProductProfitabilitySimulator />
                    </div>
                )}

                <FinancialWorkspaceDialog
                    open={selectedProduct !== null}
                    onOpenChange={(open) => { if (!open) setSelectedProduct(null); }}
                    title={selectedProduct ? `${selectedProduct.product_name} (${selectedProduct.sku})` : 'Product Profitability Details'}
                    description="Historical sales revenue, acquisition cost, and gross margin breakdown."
                    icon={<TrendingUp className="h-5 w-5" />}
                >
                    {selectedProduct && (
                        <div className="space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                                <div className="rounded-lg border p-3"><div className="text-muted-foreground">Net Sales</div><div className="mt-1 font-bold">{formatBdt(selectedProduct.net_sales)}</div></div>
                                <div className="rounded-lg border p-3"><div className="text-muted-foreground">Historical COGS</div><div className="mt-1 font-bold">{formatBdt(selectedProduct.cogs)}</div></div>
                                <div className="rounded-lg border p-3"><div className="text-muted-foreground">Gross Profit</div><div className="mt-1 font-bold text-emerald-600">{formatBdt(selectedProduct.gross_profit)}</div></div>
                                <div className="rounded-lg border p-3"><div className="text-muted-foreground">Discounts</div><div className="mt-1 font-bold">{formatBdt(selectedProduct.discounts)}</div></div>
                            </div>
                        </div>
                    )}
                </FinancialWorkspaceDialog>
            </div>
        </AppLayout>
    );
}
