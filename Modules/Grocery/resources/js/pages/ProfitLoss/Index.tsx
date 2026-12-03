import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    BarChart3,
    Building2,
    Calculator,
    CheckCircle2,
    Download,
    FileText,
    GitCompare,
    Layers,
    Percent,
    Receipt,
    Scale,
    Settings,
    ShieldCheck,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpSectionCard } from '@/components/erp-ui';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { type PaginationMeta } from '@/components/ServerPagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface ExpenseRow {
    id: number;
    expense_ref: string;
    title: string;
    expense_date: string;
    total_amount: string;
    paid_amount: string;
    outstanding_amount: string;
    payment_status: string;
    shop?: { id: number; name: string } | null;
}

interface LossRow {
    id: number;
    condition_type: string;
    base_quantity: string;
    impaired_cost_amount: string;
    sales_return?: { id: number; return_number: string; return_date: string } | null;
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
            operating_expenses: string;
            paid_expenses: string;
            outstanding_expenses: string;
            inventory_losses: string;
            operating_profit: string;
            profit_before_tax: string;
            net_profit: string;
            operating_margin_pct: number | null;
            net_margin_pct: number | null;
            expense_to_revenue_pct: number | null;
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
    expenses: PaginationMeta & { data: ExpenseRow[] };
    inventoryLosses: PaginationMeta & { data: LossRow[] };
    shops: Array<{ id: number; name: string }>;
    warehouses: Array<{ id: number; name: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery/dashboard' },
    { title: 'Profit & Loss', href: '/grocery/profit-loss' },
];

const TABS = [
    { key: 'overview', label: 'Overview', href: '/grocery/profit-loss', icon: BarChart3 },
    { key: 'statement', label: 'P&L Statement', href: '/grocery/profit-loss/statement', icon: FileText },
    { key: 'expenses', label: 'Operating Expenses', href: '/grocery/profit-loss/expenses', icon: Receipt },
    { key: 'inventory-losses', label: 'Inventory Losses', href: '/grocery/profit-loss/inventory-losses', icon: AlertTriangle },
    { key: 'shops', label: 'Shop Performance', href: '/grocery/profit-loss/shops', icon: Building2 },
    { key: 'comparison', label: 'Comparative', href: '/grocery/profit-loss/comparison', icon: GitCompare },
    { key: 'reports', label: 'Break-even & Reports', href: '/grocery/profit-loss/reports', icon: Calculator },
    { key: 'reconciliation', label: 'Reconciliation', href: '/grocery/profit-loss/reconciliation', icon: Scale },
    { key: 'settings', label: 'Settings', href: '/grocery/profit-loss/settings', icon: Settings },
];

export default function ProfitLossIndex({
    activeTab,
    filters,
    dashboard,
    expenses,
    inventoryLosses,
    shops,
    warehouses,
}: Props) {
    const [shopId, setShopId] = useState(filters.shop_id ?? 'all');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id ?? 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
    const [dateTo, setDateTo] = useState(filters.date_to ?? '');

    const [simGrossMargin, setSimGrossMargin] = useState('25');
    const [simVarExpRate, setSimVarExpRate] = useState('5');
    const [simFixedCosts, setSimFixedCosts] = useState('40000');
    const [simTargetProfit, setSimTargetProfit] = useState('20000');

    const k = dashboard.kpis;
    const netProfitNum = Number(k.net_profit || 0);
    const opProfitNum = Number(k.operating_profit || 0);
    const coveragePct = k.cost_coverage_pct ?? (k.total_sales_lines === 0 ? 100 : 0);

    const applyFilters = (page = 1, perPage = filters.per_page) => {
        const current = TABS.find((t) => t.key === activeTab)?.href ?? '/grocery/profit-loss';
        router.get(
            current,
            {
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

    const expenseColumns = useMemo<ColumnDef<ExpenseRow>[]>(
        () => [
            { id: 'ref', header: 'Reference', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.expense_ref}</span> },
            { id: 'title', header: 'Title', cell: ({ row }) => <span className="font-medium text-xs">{row.original.title}</span> },
            { id: 'date', header: 'Date', cell: ({ row }) => <span className="text-xs">{row.original.expense_date}</span> },
            { id: 'shop', header: 'Shop', cell: ({ row }) => <span className="text-xs">{row.original.shop?.name ?? 'Business-wide'}</span> },
            { id: 'total', header: () => <div className="text-right">Recognized</div>, cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold">{formatBdt(row.original.total_amount)}</div> },
            { id: 'paid', header: () => <div className="text-right">Paid</div>, cell: ({ row }) => <div className="text-right font-mono text-xs">{formatBdt(row.original.paid_amount)}</div> },
            { id: 'status', header: 'Payment', cell: ({ row }) => <Badge variant="secondary">{row.original.payment_status}</Badge> },
        ],
        [],
    );

    const lossColumns = useMemo<ColumnDef<LossRow>[]>(
        () => [
            { id: 'ret', header: 'Return #', cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.sales_return?.return_number ?? '—'}</span> },
            { id: 'product', header: 'Product', cell: ({ row }) => <span className="text-xs">{row.original.variant?.product?.name ?? row.original.variant?.sku ?? '—'}</span> },
            { id: 'warehouse', header: 'Warehouse', cell: ({ row }) => <span className="text-xs">{row.original.warehouse?.name ?? '—'}</span> },
            { id: 'condition', header: 'Condition', cell: ({ row }) => <Badge variant="secondary">{row.original.condition_type}</Badge> },
            { id: 'impaired', header: () => <div className="text-right">Impairment</div>, cell: ({ row }) => <div className="text-right font-mono text-xs font-semibold text-rose-600">{formatBdt(row.original.impaired_cost_amount)}</div> },
        ],
        [],
    );

    const contribRatio = (Number(simGrossMargin) - Number(simVarExpRate)) / 100;
    const breakEvenRev = contribRatio > 0 ? Number(simFixedCosts) / contribRatio : 0;
    const requiredRev = contribRatio > 0 ? (Number(simFixedCosts) + Number(simTargetProfit)) / contribRatio : 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Profit & Loss" />

            <div className="space-y-6 p-4 md:p-6">
                <PageHeader
                    title="Profit & Loss"
                    description="Monitor actual business income, historical sales costs, operating expenses and net financial performance."
                    icon={TrendingUp}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/profit-loss/export">
                                    <Download className="mr-1.5 h-4 w-4" /> Export CSV
                                </a>
                            </Button>
                            <Button size="sm" asChild>
                                <a href="/grocery/profit-loss/pdf" target="_blank" rel="noreferrer">
                                    <FileText className="mr-1.5 h-4 w-4" /> PDF Statement
                                </a>
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard title="Net Sales Revenue" value={formatBdt(k.net_sales_revenue)} description="Posted sales after adjustments" icon={Wallet} variant="blue" />
                    <MetricCard title="Gross Profit" value={formatBdt(k.gross_profit)} description={`Margin: ${k.gross_margin_pct !== null ? `${k.gross_margin_pct}%` : 'N/A'}`} icon={Layers} variant="emerald" />
                    <MetricCard title="Operating Expenses" value={formatBdt(k.operating_expenses)} description={`Ratio: ${k.expense_to_revenue_pct !== null ? `${k.expense_to_revenue_pct}%` : 'N/A'}`} icon={Receipt} variant="amber" />
                    <MetricCard title="Operating Profit" value={formatBdt(k.operating_profit)} description={`Margin: ${k.operating_margin_pct !== null ? `${k.operating_margin_pct}%` : 'N/A'}`} icon={TrendingUp} variant={opProfitNum < 0 ? 'rose' : 'indigo'} />
                    <MetricCard title="Profit Before Tax" value={formatBdt(k.profit_before_tax)} description="Operational result before tax" icon={Percent} variant="teal" />
                    <MetricCard title="Net Profit" value={formatBdt(k.net_profit)} description={`Net margin: ${k.net_margin_pct !== null ? `${k.net_margin_pct}%` : 'N/A'}`} icon={ShieldCheck} variant={netProfitNum < 0 ? 'rose' : 'violet'} />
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
                                    {k.total_sales_lines === 0
                                        ? 'Not Evaluated (No Posted Sales)'
                                        : k.missing_cost_lines > 0
                                            ? 'Incomplete Financial Coverage'
                                            : 'Operational Estimate — Complete Sales Cost Coverage'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {k.costed_lines} of {k.total_sales_lines} sales lines costed · Paid expenses: {formatBdt(k.paid_expenses)} · Outstanding: {formatBdt(k.outstanding_expenses)}
                                </p>
                            </div>
                        </div>
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{coveragePct.toFixed(0)}%</span>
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
                            setShopId('all');
                            setWarehouseId('all');
                            setDateFrom('');
                            setDateTo('');
                            router.get('/grocery/profit-loss', {}, { preserveState: true });
                        }}
                    >
                        Clear
                    </Button>
                </div>

                {(activeTab === 'overview' || activeTab === 'statement' || activeTab === 'comparison') && (
                    <ErpSectionCard title="Profit & Loss Statement" description="Hierarchical income, historical COGS, operating expenses, and net profit." icon={FileText} accent="indigo">
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between py-1"><span>Gross Sales</span><span className="font-mono">{formatBdt(k.gross_sales)}</span></div>
                            <div className="flex justify-between py-1 text-rose-600"><span>Sales Discounts</span><span className="font-mono">-{formatBdt(k.sales_discounts)}</span></div>
                            <div className="flex justify-between py-1 text-rose-600"><span>Return Revenue Adjustments</span><span className="font-mono">-{formatBdt(k.return_revenue_impact)}</span></div>
                            <div className="flex justify-between border-t py-1.5 font-semibold"><span>Net Sales Revenue</span><span className="font-mono">{formatBdt(k.net_sales_revenue)}</span></div>
                            <div className="flex justify-between py-1 text-rose-600"><span>Net Cost of Goods Sold</span><span className="font-mono">-{formatBdt(k.net_cogs)}</span></div>
                            <div className="flex justify-between border-t py-1.5 font-semibold"><span>Gross Profit</span><span className="font-mono text-emerald-600">{formatBdt(k.gross_profit)}</span></div>
                            <div className="flex justify-between py-1 text-rose-600"><span>Recognized Operating Expenses</span><span className="font-mono">-{formatBdt(k.operating_expenses)}</span></div>
                            <div className="flex justify-between py-1 text-rose-600"><span>Separately Recognized Inventory Losses</span><span className="font-mono">-{formatBdt(k.inventory_losses)}</span></div>
                            <div className="flex justify-between border-t py-1.5 font-semibold"><span>Operating Profit</span><span className={`font-mono ${opProfitNum < 0 ? 'text-rose-600' : 'text-indigo-600'}`}>{formatBdt(k.operating_profit)}</span></div>
                            <div className="flex justify-between border-t py-2 text-sm font-bold">
                                <span>Net Profit (Operational Basis)</span>
                                <span className={`font-mono ${netProfitNum < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatBdt(k.net_profit)}</span>
                            </div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'expenses' && (
                    expenses.data.length === 0 ? (
                        <EmptyState icon={Receipt} title="No Posted Operating Expenses" description="Posted G077/G078 operating expenses will appear here." />
                    ) : (
                        <DataTable
                            tableId="grocery_profit_loss_expenses"
                            columns={expenseColumns}
                            data={expenses.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={expenses}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {activeTab === 'inventory-losses' && (
                    inventoryLosses.data.length === 0 ? (
                        <EmptyState icon={AlertTriangle} title="No Separately Recognized Inventory Losses" description="Damaged return impairments and write-offs will appear here." />
                    ) : (
                        <DataTable
                            tableId="grocery_profit_loss_losses"
                            columns={lossColumns}
                            data={inventoryLosses.data}
                            getRowId={(r) => String(r.id)}
                            manualPagination
                            paginationMeta={inventoryLosses}
                            onPageChange={(p) => applyFilters(p, filters.per_page)}
                            onPerPageChange={(n) => applyFilters(1, n)}
                        />
                    )
                )}

                {activeTab === 'shops' && (
                    <ErpSectionCard title="Shop Financial Performance" description="Net sales, COGS, and gross profit by shop." icon={Building2} accent="emerald">
                        {dashboard.by_shop.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No posted shop sales in the selected period.</p>
                        ) : (
                            <div className="space-y-2 text-xs">
                                {dashboard.by_shop.map((s) => (
                                    <div key={String(s.shop_id)} className="flex items-center justify-between rounded-lg border p-3">
                                        <div>
                                            <div className="font-medium">{s.shop_name}</div>
                                            <div className="text-muted-foreground">{s.invoice_count} invoices · Net sales {formatBdt(s.net_sales)}</div>
                                        </div>
                                        <span className="font-mono font-semibold text-emerald-600">{formatBdt(s.gross_profit)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ErpSectionCard>
                )}

                {(activeTab === 'reports' || activeTab === 'reconciliation' || activeTab === 'settings') && (
                    <ErpSectionCard title="Break-even & Profitability Simulator" description="Read-only planning estimate. Does not modify posted transactions." icon={Calculator} accent="indigo">
                        <div className="grid gap-4 md:grid-cols-4">
                            <div><label className="text-xs font-medium">Expected Gross Margin (%)</label><Input type="number" value={simGrossMargin} onChange={(e) => setSimGrossMargin(e.target.value)} className="mt-1" /></div>
                            <div><label className="text-xs font-medium">Variable Expense Rate (%)</label><Input type="number" value={simVarExpRate} onChange={(e) => setSimVarExpRate(e.target.value)} className="mt-1" /></div>
                            <div><label className="text-xs font-medium">Fixed Operating Expenses (BDT)</label><Input type="number" value={simFixedCosts} onChange={(e) => setSimFixedCosts(e.target.value)} className="mt-1" /></div>
                            <div><label className="text-xs font-medium">Target Operating Profit (BDT)</label><Input type="number" value={simTargetProfit} onChange={(e) => setSimTargetProfit(e.target.value)} className="mt-1" /></div>
                        </div>
                        <div className="mt-4 grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Contribution Margin Ratio</div><div className="mt-1 text-base font-bold">{(contribRatio * 100).toFixed(2)}%</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Break-even Revenue</div><div className="mt-1 text-base font-bold">{formatBdt(breakEvenRev)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Required Revenue for Target Profit</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(requiredRev)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
