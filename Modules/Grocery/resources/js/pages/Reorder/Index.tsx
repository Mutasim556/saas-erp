import React, { useMemo, useState } from 'react';
import axios from 'axios';
import { Head, Link, router } from '@inertiajs/react';
import { ColumnDef } from '@tanstack/react-table';
import {
    AlertTriangle,
    ArrowLeftRight,
    BarChart3,
    ClipboardList,
    PackagePlus,
    Plus,
    RefreshCw,
    Truck,
    Wallet,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatBdt } from '../../components/pos/PosTypes';

interface ReorderIndexProps {
    recommendations: {
        data: any[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    kpis: {
        critical_stock: number;
        reorder_recommended: number;
        incoming_coverage: number;
        transfer_opportunities: number;
        pending_plans: number;
        estimated_budget: number;
    };
    policies: any[];
    plans: any[];
    settings: any;
    warehouses: Array<{ id: number; name: string }>;
    products: Array<{ id: number; name: string; code?: string; variants?: Array<{ id: number; sku: string }> }>;
    filters: { priority: string; warehouse_id: string; search: string; per_page: number };
}

export default function ReorderIndex({
    recommendations,
    kpis,
    policies,
    plans,
    settings,
    warehouses,
    products,
    filters,
}: ReorderIndexProps) {
    const [tab, setTab] = useState<'recommendations' | 'policies' | 'plans' | 'settings'>('recommendations');
    const [search, setSearch] = useState(filters.search || '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || '');
    const [evaluating, setEvaluating] = useState(false);

    // Policy form
    const [polWhId, setPolWhId] = useState(warehouses[0] ? String(warehouses[0].id) : '');
    const [polProdId, setPolProdId] = useState('');
    const [polRop, setPolRop] = useState('20');
    const [polTarget, setPolTarget] = useState('100');

    // Settings form
    const [lookback, setLookback] = useState(String(settings?.default_lookback_days || 30));
    const [leadTime, setLeadTime] = useState(String(settings?.default_lead_time_days || 3));

    const warehouseOptions = useMemo(
        () => [{ value: '', label: 'All Warehouses' }, ...warehouses.map((w) => ({ value: String(w.id), label: w.name }))],
        [warehouses]
    );

    const productOptions = useMemo(
        () => products.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code || ''})` })),
        [products]
    );

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/reorder-management',
            {
                priority: overrides.priority ?? filters.priority,
                warehouse_id: overrides.warehouse_id ?? warehouseId,
                search: overrides.search ?? search,
                per_page: overrides.per_page ?? filters.per_page,
                page: overrides.page ?? 1,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleEvaluate = async () => {
        setEvaluating(true);
        try {
            await axios.post('/grocery/reorder-management/evaluate');
            router.reload({ only: ['recommendations', 'kpis'] });
        } finally {
            setEvaluating(false);
        }
    };

    const handleSavePolicy = async (e: React.FormEvent) => {
        e.preventDefault();
        const prod = products.find((p) => String(p.id) === polProdId);
        await axios.post('/grocery/reorder-management/policies', {
            warehouse_id: Number(polWhId),
            product_id: Number(polProdId),
            variant_id: prod?.variants?.[0]?.id || null,
            strategy: 'demand_based',
            reorder_point: Number(polRop),
            target_stock: Number(polTarget),
        });
        setPolProdId('');
        router.reload({ only: ['policies'] });
    };

    const handleSaveSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        await axios.post('/grocery/reorder-management/settings', {
            default_strategy: 'demand_based',
            default_lookback_days: Number(lookback),
            default_lead_time_days: Number(leadTime),
            transfer_before_purchase: true,
            require_approval: true,
        });
        router.reload({ only: ['settings'] });
    };

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: 'product',
            header: 'Product / Variant',
            cell: ({ row }) => (
                <div>
                    <div className="font-medium">{row.original.product?.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{row.original.variant?.sku || row.original.product?.code}</div>
                </div>
            ),
        },
        {
            accessorKey: 'warehouse',
            header: 'Warehouse',
            cell: ({ row }) => row.original.warehouse?.name || '—',
        },
        {
            accessorKey: 'available_stock',
            header: 'Available',
            cell: ({ row }) => Number(row.original.available_stock).toFixed(2),
        },
        {
            accessorKey: 'suggested_transfer_qty',
            header: 'Transfer',
            cell: ({ row }) => (
                <span className="text-violet-600 font-medium">{Number(row.original.suggested_transfer_qty).toFixed(2)}</span>
            ),
        },
        {
            accessorKey: 'suggested_purchase_qty',
            header: 'Purchase',
            cell: ({ row }) => (
                <span className="text-emerald-600 font-semibold">{Number(row.original.suggested_purchase_qty).toFixed(2)}</span>
            ),
        },
        {
            accessorKey: 'priority',
            header: 'Priority',
            cell: ({ row }) => {
                const p = row.original.priority;
                const variant = p === 'critical' ? 'destructive' : p === 'covered' ? 'default' : 'secondary';
                return (
                    <Badge variant={variant} className="capitalize text-xs">
                        {p.replace('_', ' ')}
                    </Badge>
                );
            },
        },
    ];

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Reorder Management', href: '/grocery/reorder-management' },
            ]}
        >
            <Head title="Reorder & Replenishment Management" />

            <div className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Reorder & Replenishment Management</h1>
                        <p className="text-sm text-muted-foreground">
                            Plan stock replenishment using actual inventory, demand, incoming commitments and supplier information.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" disabled={evaluating} onClick={handleEvaluate}>
                            <RefreshCw className={`mr-1.5 h-4 w-4 ${evaluating ? 'animate-spin' : ''}`} />
                            {evaluating ? 'Evaluating...' : 'Evaluate Now'}
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/reorder-management/reports">
                                <BarChart3 className="mr-1.5 h-4 w-4" />
                                Reports
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href="/grocery/reorder-management/create">
                                <Plus className="mr-1.5 h-4 w-4" />
                                New Replenishment Plan
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard
                        title="Critical / Out of Stock"
                        description={policies.length === 0 ? 'Not evaluated' : 'Evaluated products requiring urgent attention'}
                        value={policies.length === 0 ? '—' : kpis.critical_stock}
                        color="rose"
                        icon={AlertTriangle}
                    />
                    <MetricCard
                        title="Reorder Recommended"
                        description={policies.length === 0 ? 'Not evaluated' : 'Products requiring replenishment'}
                        value={policies.length === 0 ? '—' : kpis.reorder_recommended}
                        color="amber"
                        icon={PackagePlus}
                    />
                    <MetricCard
                        title="Incoming Coverage"
                        description={policies.length === 0 ? 'Awaiting evaluation' : 'Requirements covered by incoming stock'}
                        value={policies.length === 0 ? '—' : kpis.incoming_coverage}
                        color="blue"
                        icon={Truck}
                    />
                    <MetricCard
                        title="Transfer Opportunities"
                        description={policies.length === 0 ? 'Awaiting evaluation' : 'Requirements with internal surplus'}
                        value={policies.length === 0 ? '—' : kpis.transfer_opportunities}
                        color="violet"
                        icon={ArrowLeftRight}
                    />
                    <MetricCard
                        title="Pending Replenishment Plans"
                        description="Plans awaiting authorized action"
                        value={kpis.pending_plans}
                        color="indigo"
                        icon={ClipboardList}
                    />
                    <MetricCard
                        title="Estimated Purchase Budget"
                        description={policies.length === 0 ? 'Not calculated' : 'Known estimated procurement value'}
                        value={policies.length === 0 ? '—' : formatBdt(kpis.estimated_budget)}
                        color="emerald"
                        icon={Wallet}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-4 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                        <span>Configured Policies: <strong>{policies.length}</strong></span>
                        <span>Evaluated Recommendations: <strong>{recommendations.total}</strong></span>
                        <span>
                            Status:{' '}
                            <strong className={policies.length === 0 ? 'text-amber-600' : 'text-emerald-600'}>
                                {policies.length === 0 ? 'Not Configured' : recommendations.total === 0 ? 'Ready to Evaluate' : 'Evaluated'}
                            </strong>
                        </span>
                    </div>
                    {policies.length === 0 && (
                        <Button size="sm" variant="link" className="h-auto p-0 text-xs" onClick={() => setTab('policies')}>
                            Configure Your First Policy →
                        </Button>
                    )}
                </div>

                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant={tab === 'recommendations' ? 'default' : 'outline'} onClick={() => setTab('recommendations')}>
                        Recommendations
                    </Button>
                    <Button size="sm" variant={tab === 'policies' ? 'default' : 'outline'} onClick={() => setTab('policies')}>
                        Stock Policies ({policies.length})
                    </Button>
                    <Button size="sm" variant={tab === 'plans' ? 'default' : 'outline'} onClick={() => setTab('plans')}>
                        Replenishment Plans ({plans.length})
                    </Button>
                    <Button size="sm" variant={tab === 'settings' ? 'default' : 'outline'} onClick={() => setTab('settings')}>
                        Settings
                    </Button>
                </div>

                {tab === 'recommendations' && (
                    <>
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
                            <Input
                                className="max-w-xs"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters({ page: 1 })}
                                placeholder="Search product, SKU..."
                            />
                            <div className="w-56">
                                <SearchableSelect
                                    options={warehouseOptions}
                                    value={warehouseId}
                                    onValueChange={(v) => {
                                        setWarehouseId(v || '');
                                        applyFilters({ warehouse_id: v || '', page: 1 });
                                    }}
                                    placeholder="All Warehouses"
                                />
                            </div>
                            <Button size="sm" onClick={() => applyFilters({ page: 1 })}>
                                Apply
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    setSearch('');
                                    setWarehouseId('');
                                    router.get('/grocery/reorder-management');
                                }}
                            >
                                Clear
                            </Button>
                        </div>

                        {policies.length === 0 && recommendations.data.length === 0 ? (
                            <Card>
                                <CardContent className="p-10 text-center space-y-3">
                                    <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground/50" />
                                    <div className="text-base font-semibold">Configure your replenishment policies</div>
                                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                                        Set stock thresholds, safety stock and supplier preferences to generate useful recommendations.
                                    </p>
                                    <Button size="sm" onClick={() => setTab('policies')}>
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        Create Policy
                                    </Button>
                                </CardContent>
                            </Card>
                        ) : (
                            <DataTable
                                columns={columns}
                                data={recommendations.data}
                                manualPagination
                                pageCount={recommendations.last_page}
                                pageIndex={recommendations.current_page - 1}
                                pageSize={recommendations.per_page}
                                totalRecords={recommendations.total}
                                onPaginationChange={(pageIndex, pageSize) => applyFilters({ page: pageIndex + 1, per_page: pageSize })}
                            />
                        )}
                    </>
                )}

                {tab === 'policies' && (
                    <div className="space-y-4">
                        <form onSubmit={handleSavePolicy} className="grid grid-cols-1 gap-3 rounded-lg border p-4 sm:grid-cols-5">
                            <div>
                                <Label className="text-xs">Warehouse *</Label>
                                <SearchableSelect options={warehouses.map((w) => ({ value: String(w.id), label: w.name }))} value={polWhId} onValueChange={(v) => setPolWhId(v || '')} />
                            </div>
                            <div>
                                <Label className="text-xs">Product *</Label>
                                <SearchableSelect options={productOptions} value={polProdId} onValueChange={(v) => setPolProdId(v || '')} placeholder="Select product..." />
                            </div>
                            <div>
                                <Label className="text-xs">Reorder Point *</Label>
                                <Input type="number" step="0.01" value={polRop} onChange={(e) => setPolRop(e.target.value)} required />
                            </div>
                            <div>
                                <Label className="text-xs">Target Stock *</Label>
                                <Input type="number" step="0.01" value={polTarget} onChange={(e) => setPolTarget(e.target.value)} required />
                            </div>
                            <div className="flex items-end">
                                <Button type="submit" size="sm" disabled={!polWhId || !polProdId}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Save Policy
                                </Button>
                            </div>
                        </form>
                        <div className="rounded-lg border overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-left">Warehouse</th>
                                        <th className="px-3 py-2 text-left">Strategy</th>
                                        <th className="px-3 py-2 text-right">Reorder Point</th>
                                        <th className="px-3 py-2 text-right">Target Stock</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {policies.map((p) => (
                                        <tr key={p.id}>
                                            <td className="px-3 py-2 font-medium">{p.product?.name}</td>
                                            <td className="px-3 py-2">{p.warehouse?.name || 'All'}</td>
                                            <td className="px-3 py-2 capitalize">{p.strategy.replace('_', ' ')}</td>
                                            <td className="px-3 py-2 text-right">{Number(p.reorder_point).toFixed(2)}</td>
                                            <td className="px-3 py-2 text-right">{Number(p.target_stock).toFixed(2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {tab === 'plans' && (
                    <div className="rounded-lg border overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2 text-left">Plan Ref</th>
                                    <th className="px-3 py-2 text-left">Warehouse</th>
                                    <th className="px-3 py-2 text-right">Products</th>
                                    <th className="px-3 py-2 text-right">Budget</th>
                                    <th className="px-3 py-2 text-left">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {plans.map((pl) => (
                                    <tr key={pl.id}>
                                        <td className="px-3 py-2 font-mono text-xs font-semibold">{pl.plan_ref}</td>
                                        <td className="px-3 py-2">{pl.warehouse?.name}</td>
                                        <td className="px-3 py-2 text-right">{pl.total_products}</td>
                                        <td className="px-3 py-2 text-right font-semibold">{formatBdt(Number(pl.estimated_budget))}</td>
                                        <td className="px-3 py-2">
                                            <Badge variant="outline" className="capitalize text-xs">
                                                {pl.status.replace('_', ' ')}
                                            </Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {tab === 'settings' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Reorder & Forecasting Defaults</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSaveSettings} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div>
                                    <Label className="text-xs">Default Lookback (Days)</Label>
                                    <Input type="number" min="1" max="365" value={lookback} onChange={(e) => setLookback(e.target.value)} />
                                </div>
                                <div>
                                    <Label className="text-xs">Default Lead Time (Days)</Label>
                                    <Input type="number" min="0" max="180" value={leadTime} onChange={(e) => setLeadTime(e.target.value)} />
                                </div>
                                <div className="flex items-end">
                                    <Button type="submit" size="sm">Save Settings</Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
