import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Flame, PackageX, Plus, Save, Send, Trash2 } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';

interface CreateWastageProps {
    warehouses: Array<{ id: number; name: string }>;
    reasons: Array<{ id: number; code: string; name: string; name_bn?: string }>;
    products: Array<{
        id: number;
        name: string;
        name_bn?: string;
        code?: string;
        sku?: string;
        base_unit?: { name: string; short_name: string };
    }>;
    batches: Array<{
        id: number;
        product_id: number;
        batch_number: string;
        expiry_date?: string;
    }>;
}

interface LineRow {
    product_id: string;
    batch_id: string;
    waste_reason_id: string;
    quantity: string;
    notes: string;
}

const WASTE_SOURCE_OPTIONS = [
    { value: 'warehouse_storage', label: 'Warehouse Storage' },
    { value: 'shop_sales_floor', label: 'Shop Sales Floor' },
    { value: 'internal_handling', label: 'Internal Handling' },
    { value: 'purchase_receiving', label: 'Purchase Receiving' },
    { value: 'transportation', label: 'Transportation' },
    { value: 'repacking_process', label: 'Repacking Process' },
    { value: 'other', label: 'Other' },
];

export default function WastageCreate({ warehouses, reasons, products, batches }: CreateWastageProps) {
    const [warehouseId, setWarehouseId] = useState(warehouses[0] ? String(warehouses[0].id) : '');
    const [wasteMode, setWasteMode] = useState<'confirmed_physical_loss' | 'existing_physical_waste'>('confirmed_physical_loss');
    const [wasteSource, setWasteSource] = useState('warehouse_storage');
    const [reportDate, setReportDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [disposalMethod, setDisposalMethod] = useState('');
    const [disposalLocation, setDisposalLocation] = useState('');
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [lines, setLines] = useState<LineRow[]>([
        { product_id: '', batch_id: '', waste_reason_id: '', quantity: '', notes: '' },
    ]);

    const warehouseOptions = useMemo(
        () => warehouses.map((w) => ({ value: String(w.id), label: w.name })),
        [warehouses]
    );

    const reasonOptions = useMemo(
        () => reasons.map((r) => ({ value: String(r.id), label: r.name_bn ? `${r.name} (${r.name_bn})` : r.name })),
        [reasons]
    );

    const productOptions = useMemo(
        () =>
            products.map((p) => ({
                value: String(p.id),
                label: `${p.name} (${p.code || p.sku || ''})${p.name_bn ? ` — ${p.name_bn}` : ''}`,
            })),
        [products]
    );

    const addLine = () => {
        setLines((prev) => [
            ...prev,
            { product_id: '', batch_id: '', waste_reason_id: '', quantity: '', notes: '' },
        ]);
    };

    const removeLine = (index: number) => {
        setLines((prev) => prev.filter((_, i) => i !== index));
    };

    const updateLine = (index: number, patch: Partial<LineRow>) => {
        setLines((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    };

    const validLines = useMemo(
        () => lines.filter((l) => l.product_id && Number(l.quantity) > 0),
        [lines]
    );

    const incompleteLinesCount = useMemo(
        () => lines.filter((l) => !l.product_id || !(Number(l.quantity) > 0)).length,
        [lines]
    );

    // Group quantities by compatible unit (never sum kg + L + pcs together)
    const unitTotals = useMemo(() => {
        const map: Record<string, number> = {};
        for (const l of validLines) {
            const p = products.find((x) => String(x.id) === l.product_id);
            const unit = p?.base_unit?.short_name || p?.base_unit?.name || 'unit';
            map[unit] = (map[unit] || 0) + Number(l.quantity);
        }
        return Object.entries(map);
    }, [validLines, products]);

    const canSubmit = Boolean(warehouseId) && validLines.length > 0 && !submitting;

    const handleSubmit = (submitForApproval: boolean) => {
        if (submitForApproval && !canSubmit) return;
        setSubmitting(true);
        router.post(
            '/grocery/wastage',
            {
                warehouse_id: Number(warehouseId),
                waste_mode: wasteMode,
                report_date: reportDate,
                notes: notes || null,
                submit_for_approval: submitForApproval,
                lines: validLines.map((l) => ({
                    product_id: Number(l.product_id),
                    batch_id: l.batch_id ? Number(l.batch_id) : null,
                    waste_reason_id: l.waste_reason_id ? Number(l.waste_reason_id) : null,
                    quantity: Number(l.quantity),
                    notes: l.notes || null,
                })),
            },
            {
                onFinish: () => setSubmitting(false),
            }
        );
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Waste Management', href: '/grocery/wastage' },
                { title: 'Record Waste', href: '/grocery/wastage/create' },
            ]}
        >
            <Head title="Record Waste & Operational Loss" />

            <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between">
                <div className="space-y-4 p-4 sm:p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Record Waste & Operational Loss</h1>
                            <p className="text-sm text-muted-foreground">
                                Create a non-posting draft or submit for approval before inventory deduction.
                            </p>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/wastage">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        <div className="space-y-6 lg:col-span-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle>1. Waste Report Information</CardTitle>
                                    <CardDescription>Select warehouse, waste source, and report date.</CardDescription>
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
                                        <Label>Waste Source *</Label>
                                        <SearchableSelect
                                            options={WASTE_SOURCE_OPTIONS}
                                            value={wasteSource}
                                            onValueChange={(v) => setWasteSource(v || 'warehouse_storage')}
                                            placeholder="Select Source"
                                        />
                                    </div>
                                    <div>
                                        <Label>Report Date *</Label>
                                        <Input
                                            type="date"
                                            value={reportDate}
                                            onChange={(e) => setReportDate(e.target.value)}
                                        />
                                    </div>
                                    <div className="sm:col-span-3">
                                        <Label>Notes</Label>
                                        <textarea
                                            className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            placeholder="Operational context, shift details, or physical inspection notes..."
                                            rows={2}
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle>2. Waste Reporting Mode</CardTitle>
                                    <CardDescription>Choose whether stock has already disappeared or is awaiting disposal.</CardDescription>
                                </CardHeader>
                                <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={() => setWasteMode('confirmed_physical_loss')}
                                        className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-all ${
                                            wasteMode === 'confirmed_physical_loss'
                                                ? 'border-rose-500 bg-rose-500/10 ring-1 ring-rose-500'
                                                : 'hover:bg-muted/50'
                                        }`}
                                    >
                                        <Flame className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                                        <div>
                                            <div className="font-semibold text-sm">Confirmed Physical Loss</div>
                                            <div className="text-xs text-muted-foreground">
                                                Inventory no longer physically exists (spillage, leakage, destroyed). Deducts saleable stock upon posting.
                                            </div>
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setWasteMode('existing_physical_waste')}
                                        className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-all ${
                                            wasteMode === 'existing_physical_waste'
                                                ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500'
                                                : 'hover:bg-muted/50'
                                        }`}
                                    >
                                        <PackageX className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                                        <div>
                                            <div className="font-semibold text-sm">Physical Waste Awaiting Disposal</div>
                                            <div className="text-xs text-muted-foreground">
                                                Inventory remains physically present but unusable. Moves stock to Restricted Wastage until recovery or disposal.
                                            </div>
                                        </div>
                                    </button>
                                </CardContent>
                            </Card>

                            {wasteMode === 'existing_physical_waste' && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Disposal Plan (Optional)</CardTitle>
                                    </CardHeader>
                                    <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <Label>Proposed Disposal Method</Label>
                                            <Input
                                                value={disposalMethod}
                                                onChange={(e) => setDisposalMethod(e.target.value)}
                                                placeholder="e.g. Municipal Disposal, Composting"
                                            />
                                        </div>
                                        <div>
                                            <Label>Quarantine / Disposal Location</Label>
                                            <Input
                                                value={disposalLocation}
                                                onChange={(e) => setDisposalLocation(e.target.value)}
                                                placeholder="e.g. Quarantine Zone B"
                                            />
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                            <Card>
                                <CardHeader>
                                    <CardTitle>3. Wasted Product Lines</CardTitle>
                                    <CardDescription>Select products, units, quantities, and waste reasons.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {lines.map((line, index) => {
                                        const selectedProduct = products.find((p) => String(p.id) === line.product_id);
                                        const unitLabel = selectedProduct?.base_unit?.short_name || selectedProduct?.base_unit?.name || '';
                                        const productBatches = batches
                                            .filter((b) => String(b.product_id) === line.product_id)
                                            .map((b) => ({
                                                value: String(b.id),
                                                label: `${b.batch_number}${b.expiry_date ? ` (Exp: ${b.expiry_date})` : ''}`,
                                            }));

                                        return (
                                            <div
                                                key={index}
                                                className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-12"
                                            >
                                                <div className="sm:col-span-4">
                                                    <Label className="text-xs">Product *</Label>
                                                    <SearchableSelect
                                                        options={productOptions}
                                                        value={line.product_id}
                                                        onValueChange={(v) =>
                                                            updateLine(index, { product_id: v || '', batch_id: '' })
                                                        }
                                                        placeholder="Search product, বাংলা, SKU..."
                                                    />
                                                </div>
                                                <div className="sm:col-span-3">
                                                    <Label className="text-xs">
                                                        {productBatches.length > 0 ? 'Batch' : 'Batch (N/A)'}
                                                    </Label>
                                                    {productBatches.length > 0 ? (
                                                        <SearchableSelect
                                                            options={[{ value: '', label: 'No Batch' }, ...productBatches]}
                                                            value={line.batch_id}
                                                            onValueChange={(v) => updateLine(index, { batch_id: v || '' })}
                                                            placeholder="Select Batch"
                                                        />
                                                    ) : (
                                                        <div className="flex h-9 items-center rounded-md border bg-muted/30 px-3 text-xs text-muted-foreground">
                                                            Not Applicable
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <Label className="text-xs">
                                                        Quantity {unitLabel ? `(${unitLabel})` : ''} *
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        step="0.001"
                                                        min="0.001"
                                                        placeholder="0.000"
                                                        value={line.quantity}
                                                        onChange={(e) => updateLine(index, { quantity: e.target.value })}
                                                    />
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <Label className="text-xs">Reason</Label>
                                                    <SearchableSelect
                                                        options={reasonOptions}
                                                        value={line.waste_reason_id}
                                                        onValueChange={(v) =>
                                                            updateLine(index, { waste_reason_id: v || '' })
                                                        }
                                                        placeholder="Select reason..."
                                                    />
                                                </div>
                                                <div className="flex items-end justify-end sm:col-span-1">
                                                    {lines.length > 1 && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            className="text-destructive"
                                                            onClick={() => removeLine(index)}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}

                                    <Button type="button" variant="outline" size="sm" onClick={addLine}>
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        Add Product Line
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>

                        <div>
                            <Card className="sticky top-6">
                                <CardHeader>
                                    <CardTitle>Report Summary</CardTitle>
                                    <CardDescription>Non-posting draft until posted</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Valid Product Lines</span>
                                        <span className="font-semibold">{validLines.length}</span>
                                    </div>
                                    {incompleteLinesCount > 0 && (
                                        <div className="flex justify-between text-xs text-amber-600">
                                            <span>Incomplete Lines</span>
                                            <span>{incompleteLinesCount}</span>
                                        </div>
                                    )}
                                    <div className="border-t pt-2">
                                        <div className="mb-1 text-xs font-medium text-muted-foreground">
                                            Quantity Breakdown by Unit
                                        </div>
                                        {unitTotals.length === 0 ? (
                                            <div className="text-xs text-muted-foreground">No valid quantities entered.</div>
                                        ) : (
                                            <div className="space-y-1">
                                                {unitTotals.map(([unit, qty]) => (
                                                    <div key={unit} className="flex justify-between font-medium">
                                                        <span>{unit}</span>
                                                        <span>{qty.toFixed(3)} {unit}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    {!canSubmit && (
                                        <div className="flex items-start gap-2 rounded-md bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                            <span>Select a warehouse and at least one product with a valid quantity to submit.</span>
                                        </div>
                                    )}
                                    <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
                                        {wasteMode === 'existing_physical_waste'
                                            ? 'Posting will move stock into Restricted Wastage balance, allowing later recovery or final disposal.'
                                            : 'Posting will immediately deduct confirmed physical loss from saleable stock and recognize acquisition-cost loss.'}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>

                <div className="sticky bottom-0 z-10 flex items-center justify-between border-t bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
                    <Button variant="outline" asChild>
                        <Link href="/grocery/wastage">Cancel</Link>
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="secondary"
                            disabled={!canSubmit}
                            onClick={() => handleSubmit(false)}
                        >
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
