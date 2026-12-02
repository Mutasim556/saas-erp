import { Link } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Boxes, Calculator, CheckCircle2, PackagePlus, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatQuantity } from '@/lib/formatters';

export interface OpeningStockVariantOption {
    id: number;
    sku: string;
    name: string;
    product_name: string;
    base_unit_name: string;
    track_batches?: boolean;
    track_expiry?: boolean;
    variant_units?: { id: number; unit_name: string; conversion_factor: string }[];
}

export interface OpeningStockWarehouseOption {
    id: number;
    name: string;
    code: string;
    shop?: { id: number; name: string } | null;
}

export interface OpeningStockLineItem {
    variant_id: string;
    variant_unit_id: string;
    quantity: string;
    opening_unit_cost: string;
    notes: string;
}

export interface OpeningStockFormData {
    [key: string]: any;
    warehouse_id: string;
    opening_date: string;
    notes: string;
    items: OpeningStockLineItem[];
}

interface OpeningStockFormProps {
    data: OpeningStockFormData;
    setData: <K extends keyof OpeningStockFormData>(key: K, value: OpeningStockFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    warehouses: OpeningStockWarehouseOption[];
    variants: OpeningStockVariantOption[];
    referenceNumber: string;
    isEdit?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
}

export function OpeningStockForm({
    data,
    setData,
    errors,
    processing,
    warehouses,
    variants,
    referenceNumber,
    isEdit = false,
    cancelHref,
    submitLabel,
    onSubmit,
}: OpeningStockFormProps) {
    const addLine = () => {
        setData('items', [
            ...data.items,
            {
                variant_id: variants[0]?.id ? String(variants[0].id) : '',
                variant_unit_id: '',
                quantity: '1',
                opening_unit_cost: '',
                notes: '',
            },
        ]);
    };

    const removeLine = (index: number) => {
        if (data.items.length <= 1) return;
        setData(
            'items',
            data.items.filter((_, idx) => idx !== index),
        );
    };

    const updateLine = (index: number, field: keyof OpeningStockLineItem, value: string) => {
        const next = [...data.items];
        next[index] = { ...next[index], [field]: value };
        setData('items', next);
    };

    const [stockLookup, setStockLookup] = useState<Record<string, { loading: boolean; physical: number; unit: string }>>({});

    useEffect(() => {
        if (!data.warehouse_id) return;
        const uniqueVariantIds = Array.from(new Set(data.items.map((item) => item.variant_id).filter(Boolean)));
        uniqueVariantIds.forEach((variantId) => {
            const key = `${data.warehouse_id}:${variantId}`;
            if (stockLookup[key]) return;
            setStockLookup((prev) => ({
                ...prev,
                [key]: { loading: true, physical: 0, unit: '' },
            }));
            fetch(`/grocery/stock-transfers/lookup-stock?source_warehouse_id=${encodeURIComponent(data.warehouse_id)}&variant_id=${encodeURIComponent(variantId)}`, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            })
                .then((res) => (res.ok ? res.json() : null))
                .then((payload) => {
                    const variant = variants.find((v) => String(v.id) === variantId);
                    const physical = Number(payload?.physical_quantity ?? payload?.available_quantity ?? 0);
                    setStockLookup((prev) => ({
                        ...prev,
                        [key]: { loading: false, physical: Number.isFinite(physical) ? physical : 0, unit: variant?.base_unit_name ?? '' },
                    }));
                })
                .catch(() => {
                    setStockLookup((prev) => ({
                        ...prev,
                        [key]: { loading: false, physical: 0, unit: '' },
                    }));
                });
        });
    }, [data.warehouse_id, data.items, variants]);

    const selectedWarehouse = warehouses.find((w) => String(w.id) === data.warehouse_id);
    const totalEstimatedValue = data.items.reduce((sum, item) => {
        const qty = Number(item.quantity) || 0;
        const cost = Number(item.opening_unit_cost) || 0;
        return sum + qty * cost;
    }, 0);
    const unknownCostCount = data.items.filter((item) => item.opening_unit_cost === '' || item.opening_unit_cost === null).length;

    return (
        <form onSubmit={onSubmit} className="erp-animate-in space-y-6 p-4 md:p-6">
            <PageHeader
                title={isEdit ? `Edit ${referenceNumber}` : 'New Opening Stock'}
                description="Record initial warehouse stock quantities and baseline unit costs as an editable draft."
                icon={PackagePlus}
                accent="teal"
                meta={
                    <Badge variant="secondary" className="font-mono text-xs">
                        {referenceNumber}
                    </Badge>
                }
                actions={
                    <>
                        <Button variant="outline" size="sm" type="button" asChild>
                            <Link href={cancelHref}>
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Cancel
                            </Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={processing} className="bg-teal-600 text-white hover:bg-teal-700">
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    </>
                }
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard
                        title="Document Header"
                        description="Select the receiving warehouse and opening cut-off date."
                        icon={Boxes}
                        accent="teal"
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Target Warehouse *</Label>
                                <Select value={data.warehouse_id} onValueChange={(v) => setData('warehouse_id', v)}>
                                    <SelectTrigger className="h-[42px]">
                                        <SelectValue placeholder="Select warehouse" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {warehouses.map((wh) => (
                                            <SelectItem key={wh.id} value={String(wh.id)}>
                                                {wh.name} ({wh.code})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.warehouse_id} />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Opening Date *</Label>
                                <Input
                                    type="date"
                                    className="h-[42px]"
                                    value={data.opening_date}
                                    onChange={(e) => setData('opening_date', e.target.value)}
                                    required
                                />
                                <InputError message={errors.opening_date} />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Notes (Optional)</Label>
                                <Input
                                    className="h-[42px]"
                                    placeholder="Initial stock count or migration note..."
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                />
                                <InputError message={errors.notes} />
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard
                        title={`Opening Stock Items (${data.items.length})`}
                        description="Add each product variant, quantity, and optional opening unit cost."
                        icon={PackagePlus}
                        accent="indigo"
                        actions={
                            <Button type="button" variant="outline" size="sm" onClick={addLine}>
                                <Plus className="mr-1.5 h-4 w-4" />
                                Add Line
                            </Button>
                        }
                    >
                        <div className="space-y-4">
                            {data.items.map((item, idx) => {
                                const variant = variants.find((v) => String(v.id) === item.variant_id);
                                const lookupKey = `${data.warehouse_id}:${item.variant_id}`;
                                const lookup = stockLookup[lookupKey];
                                const isUnknownCost = item.opening_unit_cost === '' || item.opening_unit_cost === null;
                                return (
                                    <div key={idx} className="space-y-2.5 rounded-xl border border-border/70 bg-muted/20 p-3.5">
                                        <div className="grid gap-3 sm:grid-cols-12">
                                        <div className="space-y-1 sm:col-span-5">
                                            <Label className="text-xs">Product Variant *</Label>
                                            <Select
                                                value={item.variant_id}
                                                onValueChange={(v) => updateLine(idx, 'variant_id', v)}
                                            >
                                                <SelectTrigger className="h-[40px] bg-background">
                                                    <SelectValue placeholder="Select variant" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {variants.map((v) => (
                                                        <SelectItem key={v.id} value={String(v.id)}>
                                                            {v.product_name} — {v.name} ({v.sku})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1 sm:col-span-3">
                                            <Label className="text-xs">
                                                Quantity ({variant?.base_unit_name ?? 'Unit'}) *
                                            </Label>
                                            <Input
                                                type="number"
                                                step="0.001"
                                                min="0.001"
                                                className="h-[40px] bg-background"
                                                value={item.quantity}
                                                onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-1 sm:col-span-3">
                                            <Label className="text-xs">Unit Cost (BDT)</Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                placeholder="Unknown Cost"
                                                className="h-[40px] bg-background"
                                                value={item.opening_unit_cost}
                                                onChange={(e) => updateLine(idx, 'opening_unit_cost', e.target.value)}
                                            />
                                        </div>
                                        <div className="flex items-end justify-end sm:col-span-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-9 w-9 text-destructive"
                                                disabled={data.items.length <= 1}
                                                onClick={() => removeLine(idx)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                            {lookup && !lookup.loading && lookup.physical > 0 ? (
                                                <Badge variant="outline" className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                                                    <AlertTriangle className="h-3 w-3" />
                                                    Already stocked: {formatQuantity(lookup.physical, lookup.unit || variant?.base_unit_name)} — verify duplicate initialization
                                                </Badge>
                                            ) : lookup && !lookup.loading ? (
                                                <Badge variant="outline" className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                                    <CheckCircle2 className="h-3 w-3" />
                                                    Eligible (0 existing stock)
                                                </Badge>
                                            ) : null}
                                            {isUnknownCost && (
                                                <Badge variant="outline" className="border-slate-400/40 bg-slate-500/10 text-slate-600 dark:text-slate-300">
                                                    Unknown Cost
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </ErpSectionCard>
                </div>

                <aside className="lg:col-span-4">
                    <div className="lg:sticky lg:top-6">
                        <ErpSectionCard
                            title="Opening Valuation Preview"
                            description="Summary before posting"
                            icon={Calculator}
                            accent="emerald"
                        >
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Reference</span>
                                    <span className="font-mono font-medium">{referenceNumber}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Warehouse</span>
                                    <span className="font-medium">{selectedWarehouse?.name ?? '—'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Total Lines</span>
                                    <span className="font-medium">{data.items.length}</span>
                                </div>
                                {unknownCostCount > 0 && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Unknown Cost Lines</span>
                                        <Badge variant="outline" className="text-xs">
                                            {unknownCostCount}
                                        </Badge>
                                    </div>
                                )}
                                <div className="flex justify-between border-t pt-3">
                                    <span className="font-semibold">Estimated Known Value</span>
                                    <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                                        ৳ {totalEstimatedValue.toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        </ErpSectionCard>
                    </div>
                </aside>
            </div>
        </form>
    );
}
