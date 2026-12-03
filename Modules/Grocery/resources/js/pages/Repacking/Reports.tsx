import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart3,
    CheckCircle,
    Download,
    Layers,
    PackageOpen,
    Percent,
    Trash2,
    Wallet,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatBdt } from '../../components/pos/PosTypes';

interface RepackingReportsProps {
    kpis: {
        posted_orders: number;
        source_value: number;
        packaging_processing_cost: number;
        finished_value: number;
        material_yield: number | null;
        abnormal_waste_loss: number;
    };
    byWarehouse: Array<{
        warehouse_name: string;
        order_count: number;
        source_qty: string;
        finished_qty: string;
        waste_qty: string;
        finished_value: string;
    }>;
    topFinished: Array<{
        product_name: string;
        sku: string;
        total_packets: string;
        total_content: string;
        total_value: string;
    }>;
    costAnalysis: Array<{
        id: number;
        repack_ref: string;
        repack_date: string;
        total_source_cost: string;
        total_packaging_cost: string;
        total_processing_cost: string;
        total_waste_loss: string;
        total_finished_value: string;
    }>;
    warehouses: Array<{ id: number; name: string }>;
    templates: Array<{ id: number; code: string; name: string }>;
    filters: {
        date_from: string;
        date_to: string;
        warehouse_id: string;
        template_id: string;
    };
}

export default function RepackingReports({
    kpis,
    byWarehouse,
    topFinished,
    costAnalysis,
    warehouses,
    templates,
    filters,
}: RepackingReportsProps) {
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id || '');
    const [templateId, setTemplateId] = useState(filters.template_id || '');
    const [activeTab, setActiveTab] = useState<'overview' | 'warehouse' | 'cost'>('overview');

    const warehouseOptions = useMemo(
        () => [{ value: '', label: 'All Warehouses' }, ...warehouses.map((w) => ({ value: String(w.id), label: w.name }))],
        [warehouses]
    );

    const templateOptions = useMemo(
        () => [{ value: '', label: 'All Templates' }, ...templates.map((t) => ({ value: String(t.id), label: `${t.code} — ${t.name}` }))],
        [templates]
    );

    const applyFilters = () => {
        router.get(
            '/grocery/repacking/reports',
            { date_from: dateFrom, date_to: dateTo, warehouse_id: warehouseId, template_id: templateId },
            { preserveState: true, replace: true }
        );
    };

    const clearFilters = () => {
        setDateFrom('');
        setDateTo('');
        setWarehouseId('');
        setTemplateId('');
        router.get('/grocery/repacking/reports');
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Repacking', href: '/grocery/repacking' },
                { title: 'Repacking Reports', href: '/grocery/repacking/reports' },
            ]}
        >
            <Head title="Repacking Reports & Analytics" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Repacking Reports & Analytics</h1>
                        <p className="text-sm text-muted-foreground">
                            Monitor production output, material utilization, packaging consumption, yield, acquisition costs and operational waste.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <a href={`/grocery/repacking/reports?export=csv&date_from=${dateFrom}&date_to=${dateTo}&warehouse_id=${warehouseId}&template_id=${templateId}`}>
                                <Download className="mr-1.5 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/repacking">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back to Repacking
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-lg border bg-card p-3 sm:grid-cols-5">
                    <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                    <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                    <SearchableSelect
                        options={warehouseOptions}
                        value={warehouseId}
                        onValueChange={(v) => setWarehouseId(v || '')}
                        placeholder="All Warehouses"
                    />
                    <SearchableSelect
                        options={templateOptions}
                        value={templateId}
                        onValueChange={(v) => setTemplateId(v || '')}
                        placeholder="All Templates"
                    />
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={applyFilters}>
                            Apply
                        </Button>
                        <Button size="sm" variant="ghost" onClick={clearFilters}>
                            Clear
                        </Button>
                    </div>
                </div>

                <MetricCardGrid>
                    <MetricCard
                        title="Posted Repacking Orders"
                        description="Completed inventory conversions"
                        value={kpis.posted_orders}
                        color="indigo"
                        icon={CheckCircle}
                    />
                    <MetricCard
                        title="Source Material Value"
                        description="Actual source carrying value consumed"
                        value={formatBdt(kpis.source_value)}
                        color="blue"
                        icon={PackageOpen}
                    />
                    <MetricCard
                        title="Packaging & Processing Cost"
                        description="Eligible costs allocated to production"
                        value={formatBdt(kpis.packaging_processing_cost)}
                        color="amber"
                        icon={Layers}
                    />
                    <MetricCard
                        title="Finished Inventory Value"
                        description="Actual carrying value produced"
                        value={formatBdt(kpis.finished_value)}
                        color="emerald"
                        icon={Wallet}
                    />
                    <MetricCard
                        title="Material Yield"
                        description="Yield within compatible material scope"
                        value={kpis.material_yield !== null ? `${kpis.material_yield}%` : 'N/A'}
                        color="violet"
                        icon={Percent}
                    />
                    <MetricCard
                        title="Abnormal Waste Loss"
                        description="Actual separately recognized waste loss"
                        value={formatBdt(kpis.abnormal_waste_loss)}
                        color="rose"
                        icon={Trash2}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant={activeTab === 'overview' ? 'default' : 'outline'} onClick={() => setActiveTab('overview')}>
                        Overview
                    </Button>
                    <Button size="sm" variant={activeTab === 'warehouse' ? 'default' : 'outline'} onClick={() => setActiveTab('warehouse')}>
                        Warehouse Performance
                    </Button>
                    <Button size="sm" variant={activeTab === 'cost' ? 'default' : 'outline'} onClick={() => setActiveTab('cost')}>
                        Cost Analysis
                    </Button>
                </div>

                {kpis.posted_orders === 0 ? (
                    <Card>
                        <CardContent className="p-10 text-center space-y-3">
                            <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/50" />
                            <div className="text-base font-semibold">No Production Data Yet</div>
                            <p className="text-sm text-muted-foreground max-w-md mx-auto">
                                Repacking analytics become available after an authorized repacking order has been completed and posted.
                            </p>
                            <div className="flex justify-center gap-2 pt-2">
                                <Button size="sm" asChild>
                                    <Link href="/grocery/repacking/create">Create Repacking Order</Link>
                                </Button>
                                <Button size="sm" variant="outline" asChild>
                                    <Link href="/grocery/repacking">View Repacking Orders</Link>
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        {activeTab === 'overview' && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Top Repacked Finished Products</CardTitle>
                                </CardHeader>
                                <CardContent className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Product</th>
                                                <th className="px-3 py-2 text-left">Code</th>
                                                <th className="px-3 py-2 text-right">Total Packets</th>
                                                <th className="px-3 py-2 text-right">Total Content</th>
                                                <th className="px-3 py-2 text-right">Carrying Value</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {topFinished.map((p, i) => (
                                                <tr key={i}>
                                                    <td className="px-3 py-2 font-medium">{p.product_name}</td>
                                                    <td className="px-3 py-2 font-mono text-xs">{p.sku}</td>
                                                    <td className="px-3 py-2 text-right">{Number(p.total_packets).toFixed(3)}</td>
                                                    <td className="px-3 py-2 text-right">{Number(p.total_content).toFixed(3)}</td>
                                                    <td className="px-3 py-2 text-right font-semibold text-emerald-600">
                                                        {formatBdt(Number(p.total_value || 0))}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}

                        {activeTab === 'warehouse' && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Production by Warehouse</CardTitle>
                                </CardHeader>
                                <CardContent className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Warehouse</th>
                                                <th className="px-3 py-2 text-right">Orders</th>
                                                <th className="px-3 py-2 text-right">Source Content</th>
                                                <th className="px-3 py-2 text-right">Finished Content</th>
                                                <th className="px-3 py-2 text-right">Waste</th>
                                                <th className="px-3 py-2 text-right">Finished Value</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {byWarehouse.map((w, i) => (
                                                <tr key={i}>
                                                    <td className="px-3 py-2 font-medium">{w.warehouse_name}</td>
                                                    <td className="px-3 py-2 text-right">{w.order_count}</td>
                                                    <td className="px-3 py-2 text-right">{Number(w.source_qty).toFixed(3)}</td>
                                                    <td className="px-3 py-2 text-right text-emerald-600">{Number(w.finished_qty).toFixed(3)}</td>
                                                    <td className="px-3 py-2 text-right text-rose-600">{Number(w.waste_qty).toFixed(3)}</td>
                                                    <td className="px-3 py-2 text-right font-semibold text-violet-600">
                                                        {formatBdt(Number(w.finished_value || 0))}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}

                        {activeTab === 'cost' && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Order Cost Reconciliation</CardTitle>
                                </CardHeader>
                                <CardContent className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Ref</th>
                                                <th className="px-3 py-2 text-left">Date</th>
                                                <th className="px-3 py-2 text-right">Source Cost</th>
                                                <th className="px-3 py-2 text-right">Packaging</th>
                                                <th className="px-3 py-2 text-right">Processing</th>
                                                <th className="px-3 py-2 text-right">Waste Loss</th>
                                                <th className="px-3 py-2 text-right">Finished Value</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {costAnalysis.map((c) => (
                                                <tr key={c.id}>
                                                    <td className="px-3 py-2 font-mono text-xs">{c.repack_ref}</td>
                                                    <td className="px-3 py-2">{c.repack_date}</td>
                                                    <td className="px-3 py-2 text-right">{formatBdt(Number(c.total_source_cost))}</td>
                                                    <td className="px-3 py-2 text-right">{formatBdt(Number(c.total_packaging_cost))}</td>
                                                    <td className="px-3 py-2 text-right">{formatBdt(Number(c.total_processing_cost))}</td>
                                                    <td className="px-3 py-2 text-right text-rose-600">{formatBdt(Number(c.total_waste_loss))}</td>
                                                    <td className="px-3 py-2 text-right font-semibold text-emerald-600">
                                                        {formatBdt(Number(c.total_finished_value))}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}
