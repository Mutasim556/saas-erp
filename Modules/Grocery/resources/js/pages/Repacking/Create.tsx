import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Plus, Save, Send, Trash2 } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatBdt } from '../../components/pos/PosTypes';

interface CreateRepackingProps {
    warehouses: Array<{ id: number; name: string }>;
    templates: Array<{ id: number; code: string; name: string }>;
    products: Array<{
        id: number;
        name: string;
        name_bn?: string;
        code?: string;
        base_unit?: { name: string; short_name: string };
        variants?: Array<{ id: number; name: string; sku: string }>;
    }>;
}

export default function RepackingCreate({ warehouses, templates, products }: CreateRepackingProps) {
    const [warehouseId, setWarehouseId] = useState(warehouses[0] ? String(warehouses[0].id) : '');
    const [templateId, setTemplateId] = useState('');
    const [repackDate, setRepackDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const [sourceLines, setSourceLines] = useState([
        { product_id: '', variant_id: '', quantity: '', reusable_remainder: '', abnormal_waste: '' },
    ]);
    const [outputLines, setOutputLines] = useState([
        { product_id: '', variant_id: '', package_size: '', actual_packets: '', expiry_date: '' },
    ]);
    const [packagingLines, setPackagingLines] = useState<Array<{ product_id: string; variant_id: string; consumed_quantity: string }>>([]);
    const [costLines, setCostLines] = useState<Array<{ category: string; description: string; amount: string }>>([]);

    const warehouseOptions = useMemo(
        () => warehouses.map((w) => ({ value: String(w.id), label: w.name })),
        [warehouses]
    );

    const templateOptions = useMemo(
        () => [{ value: '', label: 'Ad-hoc (No Template)' }, ...templates.map((t) => ({ value: String(t.id), label: `${t.code} — ${t.name}` }))],
        [templates]
    );

    const productOptions = useMemo(
        () =>
            products.map((p) => ({
                value: String(p.id),
                label: `${p.name} (${p.code || ''})${p.name_bn ? ` — ${p.name_bn}` : ''}`,
            })),
        [products]
    );

    const validSourceLines = useMemo(
        () => sourceLines.filter((l) => l.product_id && Number(l.quantity) > 0),
        [sourceLines]
    );

    const validOutputLines = useMemo(
        () => outputLines.filter((l) => l.product_id && Number(l.package_size) > 0 && Number(l.actual_packets) > 0),
        [outputLines]
    );

    const summary = useMemo(() => {
        const srcContent = validSourceLines.reduce((s, l) => s + Number(l.quantity), 0);
        const remContent = validSourceLines.reduce((s, l) => s + (Number(l.reusable_remainder) || 0), 0);
        const wasteContent = validSourceLines.reduce((s, l) => s + (Number(l.abnormal_waste) || 0), 0);
        const finContent = validOutputLines.reduce((s, l) => s + Number(l.package_size) * Number(l.actual_packets), 0);
        const procCost = costLines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
        const diff = srcContent - (finContent + remContent + wasteContent);
        const yieldPct = srcContent > 0 ? (finContent / srcContent) * 100 : null;
        return { srcContent, remContent, wasteContent, finContent, procCost, diff, yieldPct };
    }, [validSourceLines, validOutputLines, costLines]);

    const canSubmit = Boolean(warehouseId) && validSourceLines.length > 0 && validOutputLines.length > 0 && !submitting;

    const handleSubmit = (submitForApproval: boolean) => {
        if (!canSubmit) return;
        setSubmitting(true);
        router.post(
            '/grocery/repacking',
            {
                warehouse_id: Number(warehouseId),
                template_id: templateId ? Number(templateId) : null,
                repack_date: repackDate,
                notes: notes || null,
                submit_for_approval: submitForApproval,
                source_lines: validSourceLines.map((l) => ({
                    product_id: Number(l.product_id),
                    variant_id: l.variant_id ? Number(l.variant_id) : null,
                    quantity: Number(l.quantity),
                    reusable_remainder: Number(l.reusable_remainder || 0),
                    normal_waste: 0,
                    abnormal_waste: Number(l.abnormal_waste || 0),
                })),
                output_lines: validOutputLines.map((l) => ({
                    product_id: Number(l.product_id),
                    variant_id: l.variant_id ? Number(l.variant_id) : null,
                    package_size: Number(l.package_size),
                    actual_packets: Number(l.actual_packets),
                    expiry_date: l.expiry_date || null,
                })),
                packaging_lines: packagingLines
                    .filter((l) => l.product_id && Number(l.consumed_quantity) > 0)
                    .map((l) => ({
                        product_id: Number(l.product_id),
                        variant_id: l.variant_id ? Number(l.variant_id) : null,
                        consumed_quantity: Number(l.consumed_quantity),
                    })),
                cost_lines: costLines
                    .filter((l) => Number(l.amount) > 0)
                    .map((l) => ({
                        category: l.category,
                        description: l.description || 'Processing Cost',
                        amount: Number(l.amount),
                        is_capitalized: true,
                    })),
            },
            { onFinish: () => setSubmitting(false) }
        );
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Repacking', href: '/grocery/repacking' },
                { title: 'New Repacking Order', href: '/grocery/repacking/create' },
            ]}
        >
            <Head title="New Repacking Order" />

            <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between">
                <div className="space-y-4 p-4 sm:p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">New Repacking Order</h1>
                            <p className="text-sm text-muted-foreground">
                                Convert bulk inventory into retail-ready packages with exact material balance and authoritative costing.
                            </p>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/repacking">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        <div className="space-y-6 lg:col-span-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle>1. Order Information</CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div>
                                        <Label>Warehouse *</Label>
                                        <SearchableSelect
                                            options={warehouseOptions}
                                            value={warehouseId}
                                            onValueChange={(v) => setWarehouseId(v || '')}
                                            placeholder="Select Warehouse"
                                        />
                                    </div>
                                    <div>
                                        <Label>Template (Optional)</Label>
                                        <SearchableSelect
                                            options={templateOptions}
                                            value={templateId}
                                            onValueChange={(v) => setTemplateId(v || '')}
                                            placeholder="Ad-hoc"
                                        />
                                    </div>
                                    <div>
                                        <Label>Processing Date *</Label>
                                        <Input type="date" value={repackDate} onChange={(e) => setRepackDate(e.target.value)} />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle>2. Source Inventory</CardTitle>
                                    <CardDescription>
                                        Bulk products consumed. Carrying cost is allocated automatically at posting via G032 valuation.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {sourceLines.map((line, i) => {
                                        const p = products.find((x) => String(x.id) === line.product_id);
                                        const unitLabel = p?.base_unit?.short_name || p?.base_unit?.name || '';
                                        return (
                                            <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-12">
                                                <div className="sm:col-span-5">
                                                    <Label className="text-xs">Source Product *</Label>
                                                    <SearchableSelect
                                                        options={productOptions}
                                                        value={line.product_id}
                                                        onValueChange={(v) => {
                                                            const prod = products.find((x) => String(x.id) === v);
                                                            const vid = prod?.variants?.[0]?.id ? String(prod.variants[0].id) : '';
                                                            setSourceLines((prev) => prev.map((r, idx) => (idx === i ? { ...r, product_id: v || '', variant_id: vid } : r)));
                                                        }}
                                                        placeholder="Search source product..."
                                                    />
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <Label className="text-xs">Qty {unitLabel ? `(${unitLabel})` : ''} *</Label>
                                                    <Input type="number" step="0.001" min="0.001" placeholder="0.000" value={line.quantity} onChange={(e) => setSourceLines((p) => p.map((r, idx) => (idx === i ? { ...r, quantity: e.target.value } : r)))} />
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <Label className="text-xs">Remainder</Label>
                                                    <Input type="number" step="0.001" min="0" placeholder="0.000" value={line.reusable_remainder} onChange={(e) => setSourceLines((p) => p.map((r, idx) => (idx === i ? { ...r, reusable_remainder: e.target.value } : r)))} />
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <Label className="text-xs">Waste</Label>
                                                    <Input type="number" step="0.001" min="0" placeholder="0.000" value={line.abnormal_waste} onChange={(e) => setSourceLines((p) => p.map((r, idx) => (idx === i ? { ...r, abnormal_waste: e.target.value } : r)))} />
                                                </div>
                                                <div className="flex items-end justify-end sm:col-span-1">
                                                    {sourceLines.length > 1 && (
                                                        <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setSourceLines((p) => p.filter((_, idx) => idx !== i))}>
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <Button type="button" variant="outline" size="sm" onClick={() => setSourceLines((p) => [...p, { product_id: '', variant_id: '', quantity: '', reusable_remainder: '', abnormal_waste: '' }])}>
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        Add Source Material
                                    </Button>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle>3. Finished Product Outputs</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {outputLines.map((line, i) => (
                                        <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-12">
                                            <div className="sm:col-span-5">
                                                <Label className="text-xs">Finished Product *</Label>
                                                <SearchableSelect
                                                    options={productOptions}
                                                    value={line.product_id}
                                                    onValueChange={(v) => {
                                                        const p = products.find((x) => String(x.id) === v);
                                                        const vid = p?.variants?.[0]?.id ? String(p.variants[0].id) : '';
                                                        setOutputLines((prev) => prev.map((r, idx) => (idx === i ? { ...r, product_id: v || '', variant_id: vid } : r)));
                                                    }}
                                                    placeholder="Search finished product..."
                                                />
                                            </div>
                                            <div className="sm:col-span-3">
                                                <Label className="text-xs">Pkg Size (Base Unit) *</Label>
                                                <Input type="number" step="0.001" min="0.001" placeholder="e.g. 0.5 or 1" value={line.package_size} onChange={(e) => setOutputLines((p) => p.map((r, idx) => (idx === i ? { ...r, package_size: e.target.value } : r)))} />
                                            </div>
                                            <div className="sm:col-span-3">
                                                <Label className="text-xs">Actual Packets *</Label>
                                                <Input type="number" step="0.001" min="0.001" placeholder="0" value={line.actual_packets} onChange={(e) => setOutputLines((p) => p.map((r, idx) => (idx === i ? { ...r, actual_packets: e.target.value } : r)))} />
                                            </div>
                                            <div className="flex items-end justify-end sm:col-span-1">
                                                {outputLines.length > 1 && (
                                                    <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setOutputLines((p) => p.filter((_, idx) => idx !== i))}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                    <Button type="button" variant="outline" size="sm" onClick={() => setOutputLines((p) => [...p, { product_id: '', variant_id: '', package_size: '', actual_packets: '', expiry_date: '' }])}>
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        Add Output Size
                                    </Button>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle>4. Packaging Materials & Processing Costs (Optional)</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                        {packagingLines.map((line, i) => (
                                            <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border p-2 sm:grid-cols-12">
                                                <div className="sm:col-span-7">
                                                    <SearchableSelect
                                                        options={productOptions}
                                                        value={line.product_id}
                                                        onValueChange={(v) => {
                                                            const p = products.find((x) => String(x.id) === v);
                                                            const vid = p?.variants?.[0]?.id ? String(p.variants[0].id) : '';
                                                            setPackagingLines((prev) => prev.map((r, idx) => (idx === i ? { ...r, product_id: v || '', variant_id: vid } : r)));
                                                        }}
                                                        placeholder="Select packaging material..."
                                                    />
                                                </div>
                                                <div className="sm:col-span-4">
                                                    <Input type="number" step="0.001" min="0.001" placeholder="Consumed Qty" value={line.consumed_quantity} onChange={(e) => setPackagingLines((p) => p.map((r, idx) => (idx === i ? { ...r, consumed_quantity: e.target.value } : r)))} />
                                                </div>
                                                <div className="flex justify-end sm:col-span-1">
                                                    <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setPackagingLines((p) => p.filter((_, idx) => idx !== i))}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                        <Button type="button" variant="outline" size="sm" onClick={() => setPackagingLines((p) => [...p, { product_id: '', variant_id: '', consumed_quantity: '' }])}>
                                            <Plus className="mr-1.5 h-4 w-4" />
                                            Add Packaging Material
                                        </Button>
                                    </div>

                                    <div className="space-y-2 border-t pt-3">
                                        {costLines.map((line, i) => (
                                            <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border p-2 sm:grid-cols-12">
                                                <div className="sm:col-span-7">
                                                    <Input placeholder="Processing expense description (e.g. Sealing & Labor)" value={line.description} onChange={(e) => setCostLines((p) => p.map((r, idx) => (idx === i ? { ...r, description: e.target.value } : r)))} />
                                                </div>
                                                <div className="sm:col-span-4">
                                                    <Input type="number" step="0.01" min="0" placeholder="Amount (৳)" value={line.amount} onChange={(e) => setCostLines((p) => p.map((r, idx) => (idx === i ? { ...r, amount: e.target.value } : r)))} />
                                                </div>
                                                <div className="flex justify-end sm:col-span-1">
                                                    <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setCostLines((p) => p.filter((_, idx) => idx !== i))}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                        <Button type="button" variant="outline" size="sm" onClick={() => setCostLines((p) => [...p, { category: 'direct_labor', description: '', amount: '' }])}>
                                            <Plus className="mr-1.5 h-4 w-4" />
                                            Add Processing Cost
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div>
                            <Card className="sticky top-6">
                                <CardHeader>
                                    <CardTitle>Live Repacking Summary</CardTitle>
                                    <CardDescription>Material balance & authoritative valuation</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Valid Source Lines</span>
                                        <span className="font-semibold">{validSourceLines.length}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Valid Output Lines</span>
                                        <span className="font-semibold">{validOutputLines.length}</span>
                                    </div>
                                    {summary.srcContent === 0 ? (
                                        <div className="rounded-md bg-muted/40 p-2.5 text-xs text-muted-foreground">
                                            Select source inventory and enter quantities to calculate material balance.
                                        </div>
                                    ) : (
                                        <>
                                            <div className="flex justify-between border-t pt-2">
                                                <span className="text-muted-foreground">Input Content</span>
                                                <span className="font-semibold">{summary.srcContent.toFixed(3)}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Finished Output</span>
                                                <span className="font-semibold text-emerald-600">{summary.finContent.toFixed(3)}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Remainder / Waste</span>
                                                <span>{summary.remContent.toFixed(3)} / {summary.wasteContent.toFixed(3)}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Production Yield</span>
                                                <span className="font-semibold">
                                                    {summary.yieldPct !== null ? `${summary.yieldPct.toFixed(1)}%` : 'Not Available'}
                                                </span>
                                            </div>
                                            {Math.abs(summary.diff) > 0.0001 && (
                                                <div className="rounded-md bg-amber-500/10 p-2 text-xs text-amber-600">
                                                    Unexplained balance difference: {summary.diff.toFixed(3)}
                                                </div>
                                            )}
                                        </>
                                    )}
                                    <div className="space-y-1 border-t pt-2">
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">Source & Packaging Cost</span>
                                            <span className="text-xs text-muted-foreground">Calculated at posting (G032)</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">Capitalized Processing</span>
                                            <span>{formatBdt(summary.procCost)}</span>
                                        </div>
                                    </div>
                                    {!canSubmit && (
                                        <div className="flex items-start gap-2 rounded-md bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                            <span>Select a warehouse, at least one source line, and at least one output line to submit.</span>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>

                <div className="sticky bottom-0 z-10 flex items-center justify-between border-t bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
                    <Button variant="outline" asChild>
                        <Link href="/grocery/repacking">Cancel</Link>
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary" disabled={!canSubmit} onClick={() => handleSubmit(false)}>
                            <Save className="mr-1.5 h-4 w-4" />
                            Save Draft
                        </Button>
                        <Button disabled={!canSubmit} onClick={() => handleSubmit(true)}>
                            <Send className="mr-1.5 h-4 w-4" />
                            Submit for Approval
                        </Button>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
