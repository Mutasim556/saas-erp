import { Head, Link, useForm } from '@inertiajs/react';
import { ClipboardCheck, Plus, Save, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    nextNumber: string;
    warehouses: { id: number; name: string }[];
    variants: { id: number; sku: string; name: string | null; product?: { name: string; name_bn?: string | null } }[];
    preselectedVariantId?: string;
    preselectedWarehouseId?: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Stock Adjustments', href: '/grocery/stock-adjustments' },
    { title: 'New Adjustment', href: '/grocery/stock-adjustments/create' },
];

export default function StockAdjustmentCreate({ nextNumber, warehouses, variants, preselectedVariantId, preselectedWarehouseId }: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [stockMap, setStockMap] = useState<Record<string, { qty: string; unit: string; unit_cost: string }>>({});

    const { data, setData, post, processing, errors } = useForm({
        warehouse_id: preselectedWarehouseId || (warehouses[0]?.id ? String(warehouses[0].id) : ''),
        adjustment_date: new Date().toISOString().slice(0, 10),
        adjustment_mode: 'delta',
        reason_text: '',
        notes: '',
        items: [
            {
                variant_id: preselectedVariantId || (variants[0]?.id ? String(variants[0].id) : ''),
                adjustment_quantity: preselectedVariantId ? '' : '1',
                entered_physical_quantity: '',
                unit_cost: '',
                target_condition_type: 'damaged',
            },
        ],
    });

    const filteredVariants = variants.filter((v) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
            v.sku.toLowerCase().includes(q) ||
            (v.product?.name ?? '').toLowerCase().includes(q) ||
            (v.product?.name_bn ?? '').toLowerCase().includes(q)
        );
    });

    useEffect(() => {
        if (!data.warehouse_id) return;
        data.items.forEach((item) => {
            if (!item.variant_id) return;
            const key = `${data.warehouse_id}_${item.variant_id}`;
            if (stockMap[key]) return;
            fetch(`/grocery/stock-transfers/lookup-stock?source_warehouse_id=${data.warehouse_id}&variant_id=${item.variant_id}`)
                .then((r) => (r.ok ? r.json() : null))
                .then((res) => {
                    if (res) {
                        setStockMap((prev) => ({
                            ...prev,
                            [key]: {
                                qty: res.source_saleable ?? '0',
                                unit: res.unit_short_name ?? 'pcs',
                                unit_cost: res.unit_cost ?? '0',
                            },
                        }));
                    }
                })
                .catch(() => {});
        });
    }, [data.warehouse_id, data.items]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/stock-adjustments');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Stock Adjustment" />
            <form onSubmit={submit} className="erp-animate-in flex flex-1 flex-col gap-5 p-4 pb-24 md:p-6">
                <PageHeader
                    title="New Stock Adjustment"
                    description="Create a non-posting stock adjustment draft with live warehouse stock & valuation preview."
                    icon={ClipboardCheck}
                    accent="indigo"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{nextNumber}</Badge>}
                />

                <ErpSectionCard title="1. Warehouse & Mode">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <Label>Warehouse *</Label>
                            <Select value={data.warehouse_id} onValueChange={(v) => setData('warehouse_id', v)}>
                                <SelectTrigger className="mt-1"><SelectValue placeholder="Select warehouse" /></SelectTrigger>
                                <SelectContent>
                                    {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label>Adjustment Date *</Label>
                            <Input type="date" value={data.adjustment_date} onChange={(e) => setData('adjustment_date', e.target.value)} className="mt-1" />
                        </div>
                        <div>
                            <Label>Mode *</Label>
                            <Select value={data.adjustment_mode} onValueChange={(v) => setData('adjustment_mode', v)}>
                                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="delta">Direct (+/-) Delta</SelectItem>
                                    <SelectItem value="physical_count">Physical Count Reconciliation</SelectItem>
                                    <SelectItem value="condition_reclass">Condition Reclassification</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label>Reason</Label>
                            <Input value={data.reason_text} onChange={(e) => setData('reason_text', e.target.value)} placeholder="Physical count variance..." className="mt-1" />
                        </div>
                    </div>
                </ErpSectionCard>

                <ErpSectionCard title="2. Adjustment Lines & Current Stock">
                    <div className="mb-3 flex items-center gap-2">
                        <div className="relative max-w-sm flex-1">
                            <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by product name, Bangla, or SKU..."
                                className="pl-8"
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        {data.items.map((item, idx) => {
                            const key = `${data.warehouse_id}_${item.variant_id}`;
                            const info = stockMap[key];
                            const sysQty = info ? Number(info.qty) : null;
                            const unit = info?.unit ?? '';
                            const delta =
                                data.adjustment_mode === 'physical_count' && item.entered_physical_quantity !== '' && sysQty !== null
                                    ? Number(item.entered_physical_quantity) - sysQty
                                    : Number(item.adjustment_quantity || 0);
                            const projected = sysQty !== null ? sysQty + delta : null;

                            return (
                                <div key={idx} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-12 sm:items-end">
                                    <div className="sm:col-span-4">
                                        <Label>Product Variant *</Label>
                                        <Select
                                            value={item.variant_id}
                                            onValueChange={(v) => {
                                                const next = [...data.items];
                                                next[idx].variant_id = v;
                                                setData('items', next);
                                            }}
                                        >
                                            <SelectTrigger className="mt-1"><SelectValue placeholder="Select product" /></SelectTrigger>
                                            <SelectContent>
                                                {filteredVariants.map((v) => (
                                                    <SelectItem key={v.id} value={String(v.id)}>
                                                        {v.product?.name} {v.name ? `(${v.name})` : ''} - {v.sku}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <Label>System / Projected</Label>
                                        <div className="mt-2 font-mono text-xs">
                                            <div>Sys: {sysQty !== null ? `${sysQty} ${unit}` : '—'}</div>
                                            {projected !== null && (
                                                <div className={projected < 0 ? 'text-destructive' : 'text-emerald-600'}>
                                                    After: {projected} {unit}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="sm:col-span-3">
                                        {data.adjustment_mode === 'physical_count' ? (
                                            <>
                                                <Label>Physical Count ({unit}) *</Label>
                                                <Input
                                                    type="number"
                                                    step="0.0001"
                                                    min="0"
                                                    value={item.entered_physical_quantity}
                                                    onChange={(e) => {
                                                        const next = [...data.items];
                                                        next[idx].entered_physical_quantity = e.target.value;
                                                        setData('items', next);
                                                    }}
                                                    className="mt-1"
                                                />
                                            </>
                                        ) : (
                                            <>
                                                <Label>Delta (+/- {unit}) *</Label>
                                                <Input
                                                    type="number"
                                                    step="0.0001"
                                                    value={item.adjustment_quantity}
                                                    onChange={(e) => {
                                                        const next = [...data.items];
                                                        next[idx].adjustment_quantity = e.target.value;
                                                        setData('items', next);
                                                    }}
                                                    className="mt-1"
                                                />
                                            </>
                                        )}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <Label>Unit Cost (BDT)</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            placeholder={info?.unit_cost ? Number(info.unit_cost).toFixed(2) : '0.00'}
                                            value={item.unit_cost}
                                            onChange={(e) => {
                                                const next = [...data.items];
                                                next[idx].unit_cost = e.target.value;
                                                setData('items', next);
                                            }}
                                            className="mt-1"
                                        />
                                    </div>
                                    <div className="sm:col-span-1 flex justify-end">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            disabled={data.items.length === 1}
                                            onClick={() => setData('items', data.items.filter((_, i) => i !== idx))}
                                            className="text-destructive"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                        {errors.items && <p className="text-xs text-destructive">{errors.items}</p>}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                setData('items', [
                                    ...data.items,
                                    {
                                        variant_id: variants[0]?.id ? String(variants[0].id) : '',
                                        adjustment_quantity: '1',
                                        entered_physical_quantity: '',
                                        unit_cost: '',
                                        target_condition_type: 'damaged',
                                    },
                                ])
                            }
                        >
                            <Plus className="mr-1.5 h-4 w-4" /> Add Line
                        </Button>
                    </div>
                </ErpSectionCard>

                <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background/95 p-3 shadow-sm backdrop-blur">
                    <div className="text-sm text-muted-foreground">
                        Lines: <strong className="text-foreground">{data.items.length}</strong> • Mode: <strong className="text-foreground">{data.adjustment_mode}</strong>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" size="sm" asChild>
                            <Link href="/grocery/stock-adjustments">Cancel</Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={processing}>
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : 'Save Draft'}
                        </Button>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
