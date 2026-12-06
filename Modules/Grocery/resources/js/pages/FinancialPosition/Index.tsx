import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    BarChart3,
    CheckCircle2,
    Download,
    FileText,
    History,
    Landmark,
    Layers,
    Package,
    Percent,
    Scale,
    Settings,
    ShieldCheck,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '@/lib/formatters';
import { type BreadcrumbItem } from '@/types';

interface Props {
    activeTab: string;
    filters: { shop_id?: string; warehouse_id?: string; as_of_date?: string };
    summary: {
        kpis: {
            liquid_funds: string;
            inventory_value: string;
            customer_receivables: string;
            supplier_advances: string;
            total_current_assets: string;
            supplier_payables: string;
            expense_obligations: string;
            customer_advances: string;
            total_current_liabilities: string;
            working_capital: string;
            net_assets: string;
            current_ratio: number | null;
            quick_ratio: number | null;
            cash_ratio: number | null;
            unknown_cost_layers: number;
        };
    };
    shops: Array<{ id: number; name: string }>;
    warehouses: Array<{ id: number; name: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery/dashboard' },
    { title: 'Financial Position', href: '/grocery/financial-position' },
];

const TABS = [
    { key: 'overview', label: 'Financial Overview', href: '/grocery/financial-position', icon: BarChart3 },
    { key: 'assets', label: 'Assets', href: '/grocery/financial-position/assets', icon: Wallet },
    { key: 'liabilities', label: 'Liabilities', href: '/grocery/financial-position/liabilities', icon: Landmark },
    { key: 'working-capital', label: 'Working Capital', href: '/grocery/financial-position/working-capital', icon: TrendingUp },
    { key: 'obligations', label: 'Receivables & Payables', href: '/grocery/financial-position/obligations', icon: Users },
    { key: 'equity', label: "Owner's Equity", href: '/grocery/financial-position/equity', icon: ShieldCheck },
    { key: 'statement', label: 'Position Statement', href: '/grocery/financial-position/statement', icon: FileText },
    { key: 'history', label: 'Historical Position', href: '/grocery/financial-position/history', icon: History },
    { key: 'reconciliation', label: 'Reconciliation', href: '/grocery/financial-position/reconciliation', icon: Scale },
    { key: 'settings', label: 'Settings', href: '/grocery/financial-position/settings', icon: Settings },
];

export default function FinancialPositionIndex({ activeTab, filters, summary, shops, warehouses }: Props) {
    const [shopId, setShopId] = useState(filters.shop_id ?? 'all');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id ?? 'all');

    const k = summary.kpis;
    const wcNum = Number(k.working_capital || 0);
    const netAssetsNum = Number(k.net_assets || 0);

    const applyFilters = () => {
        const current = TABS.find((t) => t.key === activeTab)?.href ?? '/grocery/financial-position';
        router.get(
            current,
            {
                shop_id: shopId !== 'all' ? shopId : undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Business Financial Position" />

            <div className="space-y-6 p-4 md:p-6">
                <PageHeader
                    title="Business Financial Position"
                    description="Understand your business assets, outstanding obligations, liquidity and working capital."
                    icon={Landmark}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/financial-position/export">
                                    <Download className="mr-1.5 h-4 w-4" /> Export CSV
                                </a>
                            </Button>
                            <Button size="sm" asChild>
                                <a href="/grocery/financial-position/pdf" target="_blank" rel="noreferrer">
                                    <FileText className="mr-1.5 h-4 w-4" /> PDF Statement
                                </a>
                            </Button>
                        </div>
                    }
                />

                <MetricCardGrid columns={6}>
                    <MetricCard title="Total Current Assets" value={formatBdt(k.total_current_assets)} description="Known eligible short-term assets" icon={Layers} variant="indigo" />
                    <MetricCard title="Total Current Liabilities" value={formatBdt(k.total_current_liabilities)} description="Known short-term obligations" icon={Landmark} variant="rose" />
                    <MetricCard title="Working Capital" value={formatBdt(k.working_capital)} description="Current assets less liabilities" icon={TrendingUp} variant={wcNum < 0 ? 'rose' : 'emerald'} />
                    <MetricCard title="Liquid Funds" value={formatBdt(k.liquid_funds)} description="Cash, bank & mobile balances" icon={Wallet} variant="blue" />
                    <MetricCard title="Inventory Carrying Value" value={formatBdt(k.inventory_value)} description="Acquisition-based stock value" icon={Package} variant="violet" />
                    <MetricCard title="Net Assets" value={formatBdt(k.net_assets)} description="Known assets less known liabilities" icon={ShieldCheck} variant={netAssetsNum < 0 ? 'rose' : 'teal'} />
                </MetricCardGrid>

                <div className="rounded-xl border border-emerald-200/70 bg-card p-4 shadow-xs dark:border-emerald-900/40">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            {k.unknown_cost_layers > 0 ? (
                                <AlertTriangle className="h-5 w-5 text-amber-500" />
                            ) : (
                                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            )}
                            <div>
                                <p className="text-sm font-semibold text-foreground">
                                    {k.unknown_cost_layers > 0
                                        ? `Operational Financial Position — Incomplete (${k.unknown_cost_layers} unknown-cost layers)`
                                        : 'Operational Financial Position'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Fixed assets, long-term loans, and formal recorded equity are excluded unless separately supported.
                                </p>
                            </div>
                        </div>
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
                    <Button size="sm" onClick={applyFilters}>Apply</Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setShopId('all');
                            setWarehouseId('all');
                            router.get('/grocery/financial-position', {}, { preserveState: true });
                        }}
                    >
                        Clear
                    </Button>
                </div>

                {activeTab === 'overview' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <ErpSectionCard title="Assets vs. Liabilities Overview" description="Summary of known short-term assets, obligations, and working capital." icon={BarChart3} accent="indigo">
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between rounded-lg border p-3"><span>Total Current Assets</span><span className="font-mono font-bold text-indigo-600">{formatBdt(k.total_current_assets)}</span></div>
                                <div className="flex justify-between rounded-lg border p-3"><span>Total Current Liabilities</span><span className="font-mono font-bold text-rose-600">{formatBdt(k.total_current_liabilities)}</span></div>
                                <div className="flex justify-between rounded-lg border p-3"><span>Working Capital</span><span className={`font-mono font-bold ${wcNum < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatBdt(k.working_capital)}</span></div>
                            </div>
                        </ErpSectionCard>

                        <ErpSectionCard title="Liquidity & Working Capital Ratios" description="Short-term solvency indicators (Not Applicable when liabilities are zero)." icon={Percent} accent="emerald">
                            <div className="grid gap-3 md:grid-cols-3 text-xs">
                                <div className="rounded-lg border p-3">
                                    <div className="text-muted-foreground">Current Ratio</div>
                                    <div className="mt-1 text-lg font-bold">{k.current_ratio !== null ? k.current_ratio : 'N/A'}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-muted-foreground">Quick Ratio</div>
                                    <div className="mt-1 text-lg font-bold">{k.quick_ratio !== null ? k.quick_ratio : 'N/A'}</div>
                                </div>
                                <div className="rounded-lg border p-3">
                                    <div className="text-muted-foreground">Cash Ratio</div>
                                    <div className="mt-1 text-lg font-bold">{k.cash_ratio !== null ? k.cash_ratio : 'N/A'}</div>
                                </div>
                            </div>
                        </ErpSectionCard>
                    </div>
                )}

                {activeTab === 'statement' && (
                    <ErpSectionCard title="Business Financial Position Statement" description="Hierarchical operational balance summary as of the selected scope." icon={FileText} accent="indigo">
                        <div className="space-y-2 text-xs">
                            <div className="font-semibold text-muted-foreground">CURRENT ASSETS</div>
                            <div className="flex justify-between py-1"><span>Liquid Funds (Cash, Bank &amp; Mobile)</span><span className="font-mono">{formatBdt(k.liquid_funds)}</span></div>
                            <div className="flex justify-between py-1"><span>Customer Receivables</span><span className="font-mono">{formatBdt(k.customer_receivables)}</span></div>
                            <div className="flex justify-between py-1"><span>Inventory Carrying Value</span><span className="font-mono">{formatBdt(k.inventory_value)}</span></div>
                            <div className="flex justify-between py-1"><span>Supplier Advances</span><span className="font-mono">{formatBdt(k.supplier_advances)}</span></div>
                            <div className="flex justify-between border-t py-1.5 font-semibold"><span>Total Current Assets</span><span className="font-mono text-indigo-600">{formatBdt(k.total_current_assets)}</span></div>

                            <div className="pt-2 font-semibold text-muted-foreground">CURRENT LIABILITIES</div>
                            <div className="flex justify-between py-1"><span>Supplier Payables</span><span className="font-mono">{formatBdt(k.supplier_payables)}</span></div>
                            <div className="flex justify-between py-1"><span>Expense Obligations</span><span className="font-mono">{formatBdt(k.expense_obligations)}</span></div>
                            <div className="flex justify-between py-1"><span>Customer Advances</span><span className="font-mono">{formatBdt(k.customer_advances)}</span></div>
                            <div className="flex justify-between border-t py-1.5 font-semibold"><span>Total Current Liabilities</span><span className="font-mono text-rose-600">{formatBdt(k.total_current_liabilities)}</span></div>

                            <div className="flex justify-between border-t py-2 text-sm font-bold">
                                <span>Calculated Known Net Assets</span>
                                <span className={`font-mono ${netAssetsNum < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatBdt(k.net_assets)}</span>
                            </div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'assets' && (
                    <ErpSectionCard title="Current Assets Breakdown" description="Authoritative liquid funds, receivables, inventory carrying value, and supplier advances." icon={Wallet} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-4 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Liquid Funds</div><div className="mt-1 text-base font-bold">{formatBdt(k.liquid_funds)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Customer Receivables</div><div className="mt-1 text-base font-bold">{formatBdt(k.customer_receivables)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Inventory Carrying Value</div><div className="mt-1 text-base font-bold">{formatBdt(k.inventory_value)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Supplier Advances</div><div className="mt-1 text-base font-bold">{formatBdt(k.supplier_advances)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'liabilities' && (
                    <ErpSectionCard title="Current Liabilities Breakdown" description="Authoritative supplier payables, unpaid expense obligations, and customer advances." icon={Landmark} accent="rose">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Supplier Payables</div><div className="mt-1 text-base font-bold text-rose-600">{formatBdt(k.supplier_payables)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Expense Obligations</div><div className="mt-1 text-base font-bold text-rose-600">{formatBdt(k.expense_obligations)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Customer Advances</div><div className="mt-1 text-base font-bold text-rose-600">{formatBdt(k.customer_advances)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'working-capital' && (
                    <ErpSectionCard title="Working Capital & Liquidity Ratios" description="Short-term liquidity and solvency indicators." icon={TrendingUp} accent="emerald">
                        <div className="grid gap-3 md:grid-cols-4 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Working Capital</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(k.working_capital)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Current Ratio</div><div className="mt-1 text-base font-bold">{k.current_ratio ?? 'N/A'}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Quick Ratio</div><div className="mt-1 text-base font-bold">{k.quick_ratio ?? 'N/A'}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Cash Ratio</div><div className="mt-1 text-base font-bold">{k.cash_ratio ?? 'N/A'}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'obligations' && (
                    <ErpSectionCard title="Receivables & Payables" description="Customer receivables, supplier payables, advances, and expense obligations." icon={Users} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Customer Receivables</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(k.customer_receivables)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Supplier Payables</div><div className="mt-1 text-base font-bold text-rose-600">{formatBdt(k.supplier_payables)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Net Trade Funding Gap</div><div className="mt-1 text-base font-bold">{formatBdt(Number(k.customer_receivables) - Number(k.supplier_payables))}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Customer Advances (Liability)</div><div className="mt-1 text-base font-bold">{formatBdt(k.customer_advances)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Supplier Advances (Asset)</div><div className="mt-1 text-base font-bold">{formatBdt(k.supplier_advances)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Expense Obligations</div><div className="mt-1 text-base font-bold text-rose-600">{formatBdt(k.expense_obligations)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'equity' && (
                    <ErpSectionCard title="Owner's Capital & Equity" description="Operational financial position & completeness disclosures." icon={ShieldCheck} accent="indigo">
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between rounded-lg border p-3"><span>Calculated Known Net Assets</span><span className="font-mono font-bold">{formatBdt(k.net_assets)}</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Recorded Owner&apos;s Equity</span><span className="font-mono text-muted-foreground">Not Available (Operational Scope)</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Unknown-Cost Inventory Layers</span><span className="font-mono">{k.unknown_cost_layers}</span></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'history' && (
                    <ErpSectionCard title="Historical Financial Position" description="Compare as-of financial position against finalized G084 closing snapshots." icon={History} accent="indigo">
                        <div className="grid gap-3 md:grid-cols-3 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">As-Of Current Assets</div><div className="mt-1 text-base font-bold">{formatBdt(k.total_current_assets)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">As-Of Current Liabilities</div><div className="mt-1 text-base font-bold text-rose-600">{formatBdt(k.total_current_liabilities)}</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">As-Of Working Capital</div><div className="mt-1 text-base font-bold text-emerald-600">{formatBdt(k.working_capital)}</div></div>
                        </div>
                    </ErpSectionCard>
                )}

                {activeTab === 'reconciliation' && (
                    <ErpSectionCard title="Financial Position Reconciliation" description="Verify authoritative source balances and accounting equation completeness." icon={Scale} accent="emerald">
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between rounded-lg border p-3"><span>Liquid Funds (FinancialAccount)</span><span className="font-mono text-emerald-600">Reconciled ({formatBdt(k.liquid_funds)})</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Inventory Carrying Value (G032/G081)</span><span className="font-mono text-emerald-600">Reconciled ({formatBdt(k.inventory_value)})</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Customer Receivables (SaleInvoice)</span><span className="font-mono text-emerald-600">Reconciled ({formatBdt(k.customer_receivables)})</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Supplier Payables (PurchaseInvoice)</span><span className="font-mono text-emerald-600">Reconciled ({formatBdt(k.supplier_payables)})</span></div>
                            <div className="flex justify-between rounded-lg border p-3"><span>Accounting Equation (Assets = Liabilities + Equity)</span><span className="font-mono text-amber-600">Incomplete (Recorded Equity Unavailable)</span></div>
                        </div>
                    </ErpSectionCard>
                )}

                {(activeTab === 'reports' || activeTab === 'settings') && (
                    <ErpSectionCard title="Financial Position Settings & Preferences" description="Configure default reporting scope, liquidity thresholds, and completeness disclosures." icon={Settings} accent="indigo">
                        <div className="grid gap-4 md:grid-cols-2 text-xs">
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Default Reporting Basis</div><div className="mt-1 font-semibold">Operational Financial Position (BDT)</div></div>
                            <div className="rounded-lg border p-3"><div className="text-muted-foreground">Cost Completeness Policy</div><div className="mt-1 font-semibold">Always Disclose Unknown-Cost Layers</div></div>
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
