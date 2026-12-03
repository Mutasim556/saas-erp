import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, ArrowLeftRight, ClipboardList, Plus, Save, Send, ShoppingCart, Trash2, Wallet } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatBdt } from '../../components/pos/PosTypes';

interface CreatePlanProps {
    warehouses: Array<{ id: number; name: string }>;
    products: Array<{ id: number; name: string; code?: string; variants?: Array<{ id: number; sku: string }> }>;
}

export default function ReorderCreate({ warehouses, products }: CreatePlanProps) {
    const [warehouseId, setWarehouseId] = useState(warehouses[0] ? String(warehouses[0].id) : '');
    const [title, setTitle] = useState('');
    const [planDate, setPlanDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [horizon, setHorizon] = useState('7 days');
    const [priority, setPriority] = useState('Normal');
    const [submitting, setSubmitting] = useState(false);
    const [items, setItems] = useState<Array<{ product_id: string; variant_id: string; transfer_qty: string; purchase_qty: string; estimated_unit_cost: string }>>([]);

    const warehouseOptions = useMemo(() => warehouses.map((w) => ({ value: String(w.id), label: w.name })), [warehouses]);
    const productOptions = useMemo(() => products.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code || ''})` })), [products]);

    const validItems = items.filter((i) => i.product_id && (Number(i.transfer_qty) > 0 || Number(i.purchase_qty) > 0));
    const totalBudget = validItems.reduce((s, i) => s + (Number(i.purchase_qty) || 0) * (Number(i.estimated_unit_cost) || 0), 0);
    const transferCount = validItems.filter((i) => Number(i.transfer_qty) > 0).length;
    const purchaseCount = validItems.filter((i) => Number(i.purchase_qty) > 0).length;
    const canSubmit = Boolean(warehouseId) && validItems.length > 0 && !submitting;

    const handleSubmit = (submitForApproval: boolean) => {
        if (!canSubmit) return;
        setSubmitting(true);
        router.post(
            '/grocery/reorder-management',
            {
                warehouse_id: Number(warehouseId),
                title: title || null,
                plan_date: planDate,
                submit_for_approval: submitForApproval,
                items: validItems.map((i) => ({
                    product_id: Number(i.product_id),
                    variant_id: i.variant_id ? Number(i.variant_id) : null,
                    transfer_qty: Number(i.transfer_qty || 0),
                    purchase_qty: Number(i.purchase_qty || 0),
                    estimated_unit_cost: Number(i.estimated_unit_cost || 0),
                })),
            },
            { onFinish: () => setSubmitting(false) }
        );
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Reorder Management', href: '/grocery/reorder-management' },
                { title: 'New Replenishment Plan', href: '/grocery/reorder-management/create' },
            ]}
        >
            <Head title="New Replenishment Plan" />

            <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between">
                <div className="space-y-4 p-4 sm:p-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h1 className="text-2xl font-bold tracking-tight">New Replenishment Plan</h1>
                                    <Badge variant="secondary">Draft</Badge>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    Warehouse replenishment planning
                                </p>
                            </div>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/reorder-management">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        <div className="space-y-6 lg:col-span-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Plan Information</CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <Label>Destination Warehouse *</Label>
                                        <SearchableSelect options={warehouseOptions} value={warehouseId} onValueChange={(v) => setWarehouseId(v || '')} />
                                    </div>
                                    <div>
                                        <Label>Plan Title</Label>
                                        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Weekly Restock" />
                                    </div>
                                    <div>
                                        <Label>Planning Horizon</Label>
                                        <Input value={horizon} onChange={(e) => setHorizon(e.target.value)} />
                                    </div>
                                    <div>
                                        <Label>Priority</Label>
                                        <Input value={priority} onChange={(e) => setPriority(e.target.value)} />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between">
                                    <CardTitle>Replenishment Products</CardTitle>
                                    <Button type="button" size="sm" onClick={() => setItems((p) => [...p, { product_id: '', variant_id: '', transfer_qty: '', purchase_qty: '', estimated_unit_cost: '' }])}>
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        Add Products
                                    </Button>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {items.length === 0 ? (
                                        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                            Click <strong>+ Add Products</strong> to begin allocating internal transfers and supplier purchases.
                                        </div>
                                    ) : (
                                        items.map((item, i) => {
                                            const tQty = Number(item.transfer_qty) || 0;
                                            const pQty = Number(item.purchase_qty) || 0;
                                            const total = tQty + pQty;
                                            const tPct = total > 0 ? (tQty / total) * 100 : 0;
                                            return (
                                                <div key={i} className="space-y-3 rounded-lg border p-3">
                                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                                        <div className="sm:col-span-5">
                                                            <Label className="text-xs">Product *</Label>
                                                            <SearchableSelect
                                                                options={productOptions}
                                                                value={item.product_id}
                                                                onValueChange={(v) => {
                                                                    const p = products.find((x) => String(x.id) === v);
                                                                    const vid = p?.variants?.[0]?.id ? String(p.variants[0].id) : '';
                                                                    setItems((prev) => prev.map((r, idx) => (idx === i ? { ...r, product_id: v || '', variant_id: vid } : r)));
                                                                }}
                                                                placeholder="Select product..."
                                                            />
                                                        </div>
                                                        <div className="sm:col-span-2">
                                                            <Label className="text-xs">Transfer Qty</Label>
                                                            <Input type="number" step="0.01" min="0" placeholder="0" value={item.transfer_qty} onChange={(e) => setItems((p) => p.map((r, idx) => (idx === i ? { ...r, transfer_qty: e.target.value } : r)))} />
                                                        </div>
                                                        <div className="sm:col-span-2">
                                                            <Label className="text-xs">Purchase Qty</Label>
                                                            <Input type="number" step="0.01" min="0" placeholder="0" value={item.purchase_qty} onChange={(e) => setItems((p) => p.map((r, idx) => (idx === i ? { ...r, purchase_qty: e.target.value } : r)))} />
                                                        </div>
                                                        <div className="sm:col-span-2">
                                                            <Label className="text-xs">Est. Cost (৳)</Label>
                                                            <Input type="number" step="0.01" min="0" placeholder="0.00" value={item.estimated_unit_cost} onChange={(e) => setItems((p) => p.map((r, idx) => (idx === i ? { ...r, estimated_unit_cost: e.target.value } : r)))} />
                                                        </div>
                                                        <div className="flex items-end justify-end sm:col-span-1">
                                                            <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))}>
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </div>

                                                    {total > 0 && (
                                                        <div className="space-y-2">
                                                            <div className="h-2 w-full rounded-full bg-blue-500 overflow-hidden flex">
                                                                <div className="bg-violet-500 h-full" style={{ width: `${tPct}%` }} />
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-2 text-xs">
                                                                <div className="rounded border p-2 flex items-center gap-2">
                                                                    <ArrowLeftRight className="h-3.5 w-3.5 text-violet-500" />
                                                                    <span>Internal Transfer: <strong>{tQty}</strong></span>
                                                                </div>
                                                                <div className="rounded border p-2 flex items-center gap-2">
                                                                    <ShoppingCart className="h-3.5 w-3.5 text-blue-500" />
                                                                    <span>Supplier Purchase: <strong>{pQty}</strong></span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        <div>
                            <Card className="sticky top-6">
                                <CardHeader>
                                    <CardTitle>Live Plan Summary</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4 text-sm">
                                    <div className="grid grid-cols-1 gap-3">
                                        <MetricCard
                                            title="Valid Products"
                                            description="Allocated replenishment lines"
                                            value={validItems.length}
                                            color="indigo"
                                            icon={ClipboardList}
                                        />
                                        <MetricCard
                                            title="Estimated Purchase Budget"
                                            description="Known estimated procurement"
                                            value={validItems.length > 0 ? formatBdt(totalBudget) : 'Not Calculated'}
                                            color="emerald"
                                            icon={Wallet}
                                        />
                                    </div>
                                    <div className="space-y-1 border-t pt-3 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">Proposed transfer requests</span>
                                            <span className="font-semibold">{transferCount}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">Proposed purchase orders</span>
                                            <span className="font-semibold">{purchaseCount}</span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>

                <div className="sticky bottom-0 z-10 flex items-center justify-between border-t bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
                    <Button variant="outline" asChild>
                        <Link href="/grocery/reorder-management">Cancel</Link>
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary" disabled={!canSubmit} onClick={() => handleSubmit(false)}>
                            <Save className="mr-1.5 h-4 w-4" />
                            Save Draft
                        </Button>
                        <Button disabled={!canSubmit} onClick={() => handleSubmit(true)}>
                            <Send className="mr-1.5 h-4 w-4" />
                            Review & Submit
                        </Button>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
