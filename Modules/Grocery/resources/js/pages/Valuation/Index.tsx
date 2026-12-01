import { Head, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Coins, Download, Layers } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    balances: any[];
    stats: {
        known_inventory_value: string;
        fully_valued: number;
        partially_valued: number;
        unvalued: number;
        active_layers: number;
    };
    layers: any[];
    movements: any[];
    warehouses: { id: number; name: string; code: string }[];
    costingMethod: string;
    hasValuedHistory: boolean;
    filters: { warehouse_id: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Inventory Valuation', href: '/grocery/valuation' },
];

export default function ValuationIndex({
    balances,
    stats,
    layers,
    movements,
    costingMethod,
    hasValuedHistory,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'layers' | 'ledger' | 'settings'>('overview');
    const [method, setMethod] = useState(costingMethod);

    const saveMethod = () => {
        router.post('/grocery/valuation/settings', { costing_method: method });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inventory Valuation" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Inventory Valuation</h1>
                        <p className="text-sm text-muted-foreground">
                            Perpetual moving weighted average &amp; FIFO cost-layer valuation (BDT).
                        </p>
                    </div>
                    <Button variant="outline" asChild>
                        <a href="/grocery/valuation/export">
                            <Download className="mr-2 h-4 w-4" />
                            Export CSV
                        </a>
                    </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Known Inventory Value</CardTitle>
                            <Coins className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{Number(stats.known_inventory_value).toFixed(2)} BDT</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Fully Valued Pools</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.fully_valued}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Missing-Cost Pools</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-amber-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.partially_valued + stats.unvalued}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Active Cost Layers</CardTitle>
                            <Layers className="h-4 w-4 text-indigo-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.active_layers}</div>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {(['overview', 'layers', 'ledger', 'settings'] as const).map((t) => (
                        <Button key={t} variant={tab === t ? 'default' : 'ghost'} size="sm" onClick={() => setTab(t)}>
                            {t === 'overview' && 'Valuation Overview'}
                            {t === 'layers' && 'Cost Layers'}
                            {t === 'ledger' && 'Valuation Ledger'}
                            {t === 'settings' && 'Costing Settings'}
                        </Button>
                    ))}
                </div>

                {tab === 'overview' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Valuation Balances ({balances.length})</CardTitle>
                            <CardDescription>Warehouse-level valuation projections</CardDescription>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            {balances.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No valued inventory pools yet.</p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Product / Variant</th>
                                            <th className="px-3 py-2 font-medium">Warehouse</th>
                                            <th className="px-3 py-2 text-right font-medium">Valued Qty</th>
                                            <th className="px-3 py-2 text-right font-medium">Known Value (BDT)</th>
                                            <th className="px-3 py-2 font-medium">Completeness</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {balances.map((b) => (
                                            <tr key={b.id}>
                                                <td className="px-3 py-2">
                                                    <div className="font-medium">{b.variant?.product?.name ?? '—'}</div>
                                                    <div className="text-xs text-muted-foreground">{b.variant?.sku}</div>
                                                </td>
                                                <td className="px-3 py-2">{b.warehouse?.name ?? '—'}</td>
                                                <td className="px-3 py-2 text-right">{b.valued_quantity}</td>
                                                <td className="px-3 py-2 text-right font-semibold">
                                                    {Number(b.known_inventory_value).toFixed(2)}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <Badge variant="outline">{b.cost_completeness_status}</Badge>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'layers' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Acquisition Cost Layers ({layers.length})</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            {layers.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No cost layers recorded yet.</p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Variant</th>
                                            <th className="px-3 py-2 font-medium">Warehouse</th>
                                            <th className="px-3 py-2 text-right font-medium">Remaining Qty</th>
                                            <th className="px-3 py-2 text-right font-medium">Unit Cost</th>
                                            <th className="px-3 py-2 text-right font-medium">Remaining Value</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {layers.map((l) => (
                                            <tr key={l.id}>
                                                <td className="px-3 py-2">{l.variant?.sku ?? '—'}</td>
                                                <td className="px-3 py-2">{l.warehouse?.name ?? '—'}</td>
                                                <td className="px-3 py-2 text-right">{l.remaining_quantity}</td>
                                                <td className="px-3 py-2 text-right">{l.unit_cost ?? 'Unknown'}</td>
                                                <td className="px-3 py-2 text-right font-semibold">{l.remaining_value ?? '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'ledger' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Valuation Movements ({movements.length})</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            {movements.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No valuation movements yet.</p>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2 font-medium">Variant</th>
                                            <th className="px-3 py-2 font-medium">Direction</th>
                                            <th className="px-3 py-2 text-right font-medium">Quantity</th>
                                            <th className="px-3 py-2 text-right font-medium">Value Change (BDT)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {movements.map((m) => (
                                            <tr key={m.id}>
                                                <td className="px-3 py-2">{m.variant?.sku ?? '—'}</td>
                                                <td className="px-3 py-2 uppercase">{m.direction}</td>
                                                <td className="px-3 py-2 text-right">{m.quantity}</td>
                                                <td className="px-3 py-2 text-right font-semibold">{m.value_change ?? 'Unknown'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {tab === 'settings' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Costing Settings</CardTitle>
                            <CardDescription>
                                {hasValuedHistory
                                    ? 'Costing method is locked because valued inventory history already exists.'
                                    : 'Select the default inventory costing method for this business.'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4 sm:max-w-sm">
                            <Select value={method} onValueChange={setMethod} disabled={hasValuedHistory}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="weighted_average">Moving Weighted Average</SelectItem>
                                    <SelectItem value="fifo">FIFO (First In, First Out)</SelectItem>
                                </SelectContent>
                            </Select>
                            <Button onClick={saveMethod} disabled={hasValuedHistory}>
                                Save Changes
                            </Button>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
