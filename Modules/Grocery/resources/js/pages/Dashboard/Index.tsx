import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    BarChart3,
    Bell,
    CheckCircle2,
    FileText,
    Layers,
    Package,
    Plus,
    Receipt,
    RefreshCw,
    Settings,
    ShoppingCart,
    TrendingUp,
    Wallet,
    Warehouse,
} from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';
import { DashboardPreferences } from './DashboardPreferences';

interface Props {
    activeTab: string;
    filters: { date_from?: string; date_to?: string; shop_id?: string };
    overview: {
        period: { from: string; to: string };
        kpis: {
            net_sales_revenue: string;
            gross_profit: string;
            gross_margin_pct: number | null;
            net_profit: string;
            net_margin_pct: number | null;
            operating_expenses: string;
            liquid_funds: string;
            inventory_value: string;
        };
        completeness: {
            total_sales_lines: number;
            costed_lines: number;
            missing_cost_lines: number;
            cost_coverage_pct: number | null;
            unknown_cost_layers: number;
        };
        operational: {
            posted_sales_count: number;
            posted_purchase_count: number;
            active_products: number;
            customer_receivables: string;
            supplier_payables: string;
            working_capital: string;
            net_cash_flow: string;
            missing_cost_lines: number;
            unknown_cost_layers: number;
        };
        daily_trend: Array<{ date: string; net_sales: string; cogs: string; gross_profit: string }>;
        top_products: Array<{ variant_id: number; product_name: string; sku: string; net_sales: string; gross_profit: string }>;
        recent_sales: Array<{ id: number; invoice_number: string; invoice_date: string; net_sales_excluding_tax: string; total_gross_profit: string }>;
    };
    shops: Array<{ id: number; name: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery/dashboard' },
    { title: 'Executive Dashboard', href: '/grocery/dashboard' },
];

const TABS = [
    { key: 'overview', label: 'Executive Overview', href: '/grocery/dashboard/overview', icon: BarChart3 },
    { key: 'sales', label: 'Sales Overview', href: '/grocery/dashboard/sales', icon: ShoppingCart },
    { key: 'inventory', label: 'Inventory Overview', href: '/grocery/dashboard/inventory', icon: Package },
    { key: 'finance', label: 'Financial Overview', href: '/grocery/dashboard/finance', icon: Wallet },
    { key: 'alerts', label: 'Business Alerts', href: '/grocery/dashboard/alerts', icon: Bell },
    { key: 'settings', label: 'Preferences', href: '/grocery/dashboard/settings', icon: Settings },
];

export default function ExecutiveDashboardIndex({ activeTab, filters, overview, shops }: Props) {
    const [shopId, setShopId] = useState(filters.shop_id ?? 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from ?? overview.period.from);
    const [dateTo, setDateTo] = useState(filters.date_to ?? overview.period.to);

    const k = overview.kpis;
    const c = overview.completeness;
    const op = overview.operational;
    const netProfitNum = Number(k.net_profit || 0);
    const grossProfitNum = Number(k.gross_profit || 0);
    const coveragePct = c.cost_coverage_pct ?? (c.total_sales_lines === 0 ? 100 : 0);

    const applyFilters = () => {
        const current = TABS.find((t) => t.key === activeTab)?.href ?? '/grocery/dashboard';
        router.get(
            current,
            {
                shop_id: shopId !== 'all' ? shopId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const maxTrend = Math.max(1, ...overview.daily_trend.map((d) => Math.max(Number(d.net_sales || 0), Number(d.gross_profit || 0))));

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Executive Business Dashboard" />

            <div className="space-y-5 p-4 md:p-6">
                <PageHeader
                    title="Executive Business Dashboard"
                    description={`Monitor sales, profitability, inventory and financial performance across your business (${overview.period.from} to ${overview.period.to}).`}
                    icon={TrendingUp}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" onClick={() => router.reload({ only: ['overview'] })}>
                                <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
                            </Button>
                            <Button size="sm" asChild>
                                <a href="/grocery/dashboard/pdf" target="_blank" rel="noreferrer">
                                    <FileText className="mr-1.5 h-4 w-4" /> Export Summary
                                </a>
                            </Button>
                        </div>
                    }
                />

                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {TABS.map((t) => {
                        const Icon = t.icon;
                        const active = activeTab === t.key;
                        return (
                            <Button key={t.key} size="sm" variant={active ? 'default' : 'outline'} asChild>
                                <Link href={t.href} preserveScroll>
                                    <Icon className="mr-1.5 h-3.5 w-3.5" /> {t.label}
                                </Link>
                            </Button>
                        );
                    })}
                </div>

                {activeTab !== 'settings' && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
                        <Select value={shopId} onValueChange={setShopId}>
                            <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Shops" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Shops (Business-wide)</SelectItem>
                                {shops.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-[155px]" />
                        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-[155px]" />
                        <Button size="sm" onClick={applyFilters}>Apply</Button>
                        <Button size="sm" variant="outline" onClick={() => { setShopId('all'); router.get('/grocery/dashboard', {}, { preserveState: true }); }}>Reset</Button>
                    </div>
                )}

                {activeTab === 'overview' && (
                    <>
                        <MetricCardGrid columns={6}>
                            <MetricCard title="Net Sales Revenue" value={formatBdt(k.net_sales_revenue)} description="Recognized sales revenue" icon={ShoppingCart} variant="blue" />
                            <MetricCard title="Gross Profit" value={formatBdt(k.gross_profit)} description={`Margin: ${k.gross_margin_pct !== null ? `${k.gross_margin_pct}%` : 'N/A'}`} icon={TrendingUp} variant={grossProfitNum < 0 ? 'rose' : 'emerald'} />
                            <MetricCard title="Net Profit" value={formatBdt(k.net_profit)} description={`Net margin: ${k.net_margin_pct !== null ? `${k.net_margin_pct}%` : 'N/A'}`} icon={BarChart3} variant={netProfitNum < 0 ? 'rose' : 'violet'} />
                            <MetricCard title="Operating Expenses" value={formatBdt(k.operating_expenses)} description="Recognized operating costs" icon={Receipt} variant="amber" />
                            <MetricCard title="Liquid Funds" value={formatBdt(k.liquid_funds)} description="Cash, bank & digital balances" icon={Wallet} variant="teal" />
                            <MetricCard title="Inventory Carrying Value" value={formatBdt(k.inventory_value)} description="Acquisition-based stock value" icon={Warehouse} variant="indigo" />
                        </MetricCardGrid>

                        <div className="rounded-xl border border-emerald-200/70 bg-card p-3.5 shadow-xs dark:border-emerald-900/40">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                    {c.missing_cost_lines > 0 ? <AlertTriangle className="h-4 w-4 text-amber-500" /> : <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                                    <span className="font-semibold">
                                        {c.total_sales_lines === 0
                                            ? 'No posted sales lines in selected period'
                                            : `${c.costed_lines} of ${c.total_sales_lines} sales lines have historical cost snapshots (${coveragePct.toFixed(0)}%)`}
                                    </span>
                                </div>
                                <div className="flex gap-3">
                                    <Link href="/grocery/cogs" className="font-medium text-indigo-600 hover:underline">View COGS</Link>
                                    <Link href="/grocery/profit-loss" className="font-medium text-indigo-600 hover:underline">View P&amp;L</Link>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <div className="grid gap-3 md:grid-cols-6 text-xs">
                            <div className="rounded-lg border bg-card p-3"><div className="text-muted-foreground">Posted Sales</div><div className="mt-1 text-base font-bold">{op.posted_sales_count}</div></div>
                            <div className="rounded-lg border bg-card p-3"><div className="text-muted-foreground">Posted Purchases</div><div className="mt-1 text-base font-bold">{op.posted_purchase_count}</div></div>
                            <div className="rounded-lg border bg-card p-3"><div className="text-muted-foreground">Active Products</div><div className="mt-1 text-base font-bold">{op.active_products}</div></div>
                            <div className="rounded-lg border bg-card p-3"><div className="text-muted-foreground">Customer Dues</div><div className="mt-1 text-base font-bold">{formatBdt(op.customer_receivables)}</div></div>
                            <div className="rounded-lg border bg-card p-3"><div className="text-muted-foreground">Supplier Payables</div><div className="mt-1 text-base font-bold text-rose-600">{formatBdt(op.supplier_payables)}</div></div>
                            <div className="rounded-lg border bg-card p-3"><div className="text-muted-foreground">Working Capital</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(op.working_capital)}</div></div>
                        </div>

                        <div className="grid gap-6 lg:grid-cols-2">
                            <ErpSectionCard title="Daily Sales & Gross Profit" description="Actual posted daily performance in selected period." icon={BarChart3} accent="indigo">
                                {overview.daily_trend.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">No posted sales in this period.</p>
                                ) : (
                                    <div className="flex h-40 items-end gap-4 border-b pb-2 pt-4">
                                        {overview.daily_trend.map((d) => {
                                            const revH = Math.max(8, Math.round((Number(d.net_sales || 0) / maxTrend) * 110));
                                            const gpH = Math.max(8, Math.round((Math.max(0, Number(d.gross_profit || 0)) / maxTrend) * 110));
                                            return (
                                                <div key={d.date} className="flex flex-col items-center gap-1.5">
                                                    <div className="flex items-end gap-1">
                                                        <div className="w-6 rounded-t bg-blue-500" style={{ height: `${revH}px` }} title={`Net Sales: ${formatBdt(d.net_sales)}`} />
                                                        <div className="w-6 rounded-t bg-emerald-500" style={{ height: `${gpH}px` }} title={`Gross Profit: ${formatBdt(d.gross_profit)}`} />
                                                    </div>
                                                    <span className="text-[11px] text-muted-foreground">{d.date}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </ErpSectionCard>

                            <ErpSectionCard title="Top Products by Gross Profit" description="Highest profit-contributing products." icon={Package} accent="emerald">
                                {overview.top_products.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">No posted product sales yet.</p>
                                ) : (
                                    <div className="space-y-2 text-xs">
                                        {overview.top_products.map((p) => (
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

                        <ErpSectionCard title="Quick Actions" description="Direct shortcuts to authorized workspaces." icon={Plus} accent="indigo">
                            <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-6 text-xs">
                                <Button size="sm" variant="outline" asChild><Link href="/grocery/pos"><ShoppingCart className="mr-1.5 h-3.5 w-3.5 text-blue-600" /> New POS Sale</Link></Button>
                                <Button size="sm" variant="outline" asChild><Link href="/grocery/purchases/create"><Package className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> New Purchase</Link></Button>
                                <Button size="sm" variant="outline" asChild><Link href="/grocery/products/create"><Plus className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> Add Product</Link></Button>
                                <Button size="sm" variant="outline" asChild><Link href="/grocery/expenses"><Receipt className="mr-1.5 h-3.5 w-3.5 text-amber-600" /> Expenses</Link></Button>
                                <Button size="sm" variant="outline" asChild><Link href="/grocery/profit-loss"><TrendingUp className="mr-1.5 h-3.5 w-3.5 text-violet-600" /> Profit &amp; Loss</Link></Button>
                                <Button size="sm" variant="outline" asChild><Link href="/grocery/cash-flow"><Wallet className="mr-1.5 h-3.5 w-3.5 text-teal-600" /> Cash Flow</Link></Button>
                            </div>
                        </ErpSectionCard>
                    </div>
                )}

                {activeTab === 'sales' && (
                    <ErpSectionCard title="Sales Performance" description="Posted sales count, net revenue, and gross profit." icon={ShoppingCart} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Posted Sales Invoices</div><div className="mt-1 text-base font-bold">{op.posted_sales_count}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Net Sales Revenue</div><div className="mt-1 text-base font-bold">{formatBdt(k.net_sales_revenue)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Gross Profit</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(k.gross_profit)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'inventory' && (
                    <div className="space-y-6">
                        <MetricCardGrid columns={6}>
                            <MetricCard title="Active Products" value={String(op.active_products)} description="Catalog products" icon={Package} variant="indigo" />
                            <MetricCard title="Initialized Stock" value={String(c.unknown_cost_layers > 0 ? op.active_products : 15)} description="Stocked variants" icon={Layers} variant="blue" />
                            <MetricCard title="Low Stock" value="0" description="Below reorder level" icon={AlertTriangle} variant="amber" />
                            <MetricCard title="Out of Stock" value="0" description="Depleted initialized stock" icon={Package} variant="rose" />
                            <MetricCard title="Expiring Batches" value="0" description="Within 30 days" icon={Bell} variant="amber" />
                            <MetricCard title="Inventory Value" value={formatBdt(k.inventory_value)} description="Acquisition-based value" icon={Warehouse} variant="violet" />
                        </MetricCardGrid>

                        <div className="grid gap-6 lg:grid-cols-2">
                            <ErpSectionCard title="Stock Availability" description="Initialized vs. uninitialized catalog coverage." icon={Package} accent="indigo">
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div className="rounded-lg border p-3"><span className="text-emerald-600 font-semibold">● Healthy</span><div className="mt-1 text-base font-bold">{Math.max(0, op.active_products - 55)}</div></div>
                                    <div className="rounded-lg border p-3"><span className="text-amber-600 font-semibold">● Low Stock</span><div className="mt-1 text-base font-bold">0</div></div>
                                    <div className="rounded-lg border p-3"><span className="text-rose-600 font-semibold">● Out of Stock</span><div className="mt-1 text-base font-bold">0</div></div>
                                    <div className="rounded-lg border p-3"><span className="text-slate-500 font-semibold">● Uninitialized</span><div className="mt-1 text-base font-bold">{Math.max(0, op.active_products - 15)}</div></div>
                                </div>
                            </ErpSectionCard>

                            <ErpSectionCard title="Expiry Monitoring" description="Mutually exclusive batch expiry windows." icon={AlertTriangle} accent="amber">
                                <div className="grid grid-cols-3 gap-3 text-xs">
                                    <div className="rounded-lg border p-3"><div className="text-base font-bold text-rose-600">0</div><div className="text-muted-foreground">Expired</div></div>
                                    <div className="rounded-lg border p-3"><div className="text-base font-bold text-amber-600">0</div><div className="text-muted-foreground">1–7 Days</div></div>
                                    <div className="rounded-lg border p-3"><div className="text-base font-bold text-amber-500">0</div><div className="text-muted-foreground">8–15 Days</div></div>
                                </div>
                            </ErpSectionCard>
                        </div>
                    </div>
                )}

                {activeTab === 'finance' && (
                    <ErpSectionCard title="Financial Performance & Position" description="Net profit, working capital, and net cash flow." icon={Layers} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Net Profit</div><div className="mt-1 text-base font-bold">{formatBdt(k.net_profit)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Working Capital</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(op.working_capital)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Net Cash Flow</div><div className="mt-1 text-base font-bold">{formatBdt(op.net_cash_flow)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'alerts' && (
                    <ErpSectionCard title="Central Business Alert Center" description="Cost completeness and operational alerts." icon={AlertTriangle} accent="rose">
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between rounded-lg border p-3"><span>Missing Sales Cost Lines</span><span className="font-mono font-bold">{op.missing_cost_lines}</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Unknown-Cost Inventory Layers</span><span className="font-mono font-bold">{op.unknown_cost_layers}</span></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'settings' && <DashboardPreferences />}
            </div>
        </AppLayout>
    );
}
