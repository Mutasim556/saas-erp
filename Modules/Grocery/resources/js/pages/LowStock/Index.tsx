import { Head, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Bell, CheckCircle2, Download, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    activeAlerts: any[];
    alertHistory: any[];
    policies: any[];
    stats: {
        monitored_policies: number;
        active_alerts: number;
        critical_alerts: number;
        low_stock_alerts: number;
    };
    variants: { id: number; name: string; sku: string; product?: { name: string } | null }[];
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string; code: string }[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Low Stock Alerts', href: '/grocery/low-stock' },
];

export default function LowStockIndex({
    activeAlerts,
    alertHistory,
    policies,
    stats,
    variants,
    warehouses,
}: Props) {
    const [tab, setTab] = useState<'alerts' | 'policies' | 'history'>('alerts');

    const { data, setData, post, processing, reset } = useForm({
        variant_id: variants[0]?.id ? String(variants[0].id) : '',
        scope_type: 'business',
        warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
        safety_stock: '10',
        minimum_stock: '25',
        reorder_point: '50',
        target_stock: '100',
    });

    const evaluate = () => {
        router.post('/grocery/low-stock/evaluate', {}, { preserveScroll: true });
    };

    const acknowledge = (id: number) => {
        router.post(`/grocery/low-stock/alerts/${id}/acknowledge`, {}, { preserveScroll: true });
    };

    const submitPolicy = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/low-stock/policies', {
            preserveScroll: true,
            onSuccess: () => reset('safety_stock', 'minimum_stock', 'reorder_point', 'target_stock'),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Low Stock Alerts" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Low Stock Alerts &amp; Replenishment</h1>
                        <p className="text-sm text-muted-foreground">
                            Monitor stock thresholds, active shortages, and advisory replenishment quantities.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <a href="/grocery/low-stock/export">
                                <Download className="mr-2 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button onClick={evaluate}>
                            <RefreshCw className="mr-2 h-4 w-4" />
                            Evaluate Now
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Monitored Policies</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.monitored_policies}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
                            <Bell className="h-4 w-4 text-indigo-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.active_alerts}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Critical / Out of Stock</CardTitle>
                            <ShieldAlert className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.critical_alerts}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Low Stock</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-amber-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.low_stock_alerts}</div>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {(['alerts', 'policies', 'history'] as const).map((t) => (
                        <Button key={t} variant={tab === t ? 'default' : 'ghost'} size="sm" onClick={() => setTab(t)}>
                            {t === 'alerts' && `Active Alerts (${activeAlerts.length})`}
                            {t === 'policies' && `Stock Policies (${policies.length})`}
                            {t === 'history' && `Alert History (${alertHistory.length})`}
                        </Button>
                    ))}
                </div>

                {tab === 'alerts' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Active Shortage Alerts</CardTitle>
                            <CardDescription>Advisory replenishment quantities based on configured target stock</CardDescription>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            {activeAlerts.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No active low-stock alerts.</p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Product / Variant</th>
                                            <th className="px-3 py-2 font-medium">Severity</th>
                                            <th className="px-3 py-2 text-right font-medium">Monitored</th>
                                            <th className="px-3 py-2 text-right font-medium">Threshold</th>
                                            <th className="px-3 py-2 text-right font-medium">Recommended</th>
                                            <th className="px-3 py-2 text-right font-medium">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {activeAlerts.map((a) => (
                                            <tr key={a.id}>
                                                <td className="px-3 py-2">
                                                    <div className="font-medium">{a.variant?.product?.name ?? '—'}</div>
                                                    <div className="text-xs text-muted-foreground">{a.variant?.sku}</div>
                                                </td>
                                                <td className="px-3 py-2">
                                                    <Badge variant="destructive">{a.severity}</Badge>
                                                </td>
                                                <td className="px-3 py-2 text-right">{a.monitored_quantity}</td>
                                                <td className="px-3 py-2 text-right">{a.applicable_threshold}</td>
                                                <td className="px-3 py-2 text-right font-semibold">{a.recommended_quantity}</td>
                                                <td className="px-3 py-2 text-right">
                                                    {a.status === 'active' ? (
                                                        <Button size="sm" variant="outline" onClick={() => acknowledge(a.id)}>
                                                            Acknowledge
                                                        </Button>
                                                    ) : (
                                                        <Badge variant="secondary">Acknowledged</Badge>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'policies' && (
                    <div className="grid gap-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Plus className="h-4 w-4" />
                                    New Stock Policy
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={submitPolicy} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 sm:items-end">
                                    <div className="sm:col-span-2">
                                        <Label className="text-xs">Variant</Label>
                                        <Select value={data.variant_id} onValueChange={(v) => setData('variant_id', v)}>
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {variants.map((v) => (
                                                    <SelectItem key={v.id} value={String(v.id)}>
                                                        {v.product?.name ?? ''} — {v.sku}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label className="text-xs">Safety</Label>
                                        <Input type="number" value={data.safety_stock} onChange={(e) => setData('safety_stock', e.target.value)} />
                                    </div>
                                    <div>
                                        <Label className="text-xs">Reorder Point</Label>
                                        <Input type="number" value={data.reorder_point} onChange={(e) => setData('reorder_point', e.target.value)} />
                                    </div>
                                    <div>
                                        <Label className="text-xs">Target</Label>
                                        <Input type="number" value={data.target_stock} onChange={(e) => setData('target_stock', e.target.value)} />
                                    </div>
                                    <Button type="submit" disabled={processing}>
                                        Save Policy
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Configured Policies ({policies.length})</CardTitle>
                            </CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Variant</th>
                                            <th className="px-3 py-2 font-medium">Scope</th>
                                            <th className="px-3 py-2 text-right font-medium">Safety</th>
                                            <th className="px-3 py-2 text-right font-medium">Reorder</th>
                                            <th className="px-3 py-2 text-right font-medium">Target</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {policies.map((p) => (
                                            <tr key={p.id}>
                                                <td className="px-3 py-2">{p.variant?.sku ?? '—'}</td>
                                                <td className="px-3 py-2 uppercase">{p.scope_type}</td>
                                                <td className="px-3 py-2 text-right">{p.safety_stock ?? '—'}</td>
                                                <td className="px-3 py-2 text-right">{p.reorder_point ?? '—'}</td>
                                                <td className="px-3 py-2 text-right">{p.target_stock ?? '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {tab === 'history' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Resolved Alert History ({alertHistory.length})</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            {alertHistory.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No resolved alerts yet.</p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Variant</th>
                                            <th className="px-3 py-2 font-medium">Severity</th>
                                            <th className="px-3 py-2 font-medium">Resolution Reason</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {alertHistory.map((h) => (
                                            <tr key={h.id}>
                                                <td className="px-3 py-2">{h.variant?.sku ?? '—'}</td>
                                                <td className="px-3 py-2">{h.severity}</td>
                                                <td className="px-3 py-2">{h.resolution_reason ?? '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
