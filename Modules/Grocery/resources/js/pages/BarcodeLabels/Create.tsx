import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import JsBarcode from 'jsbarcode';
import { ArrowLeft, Plus, Printer, Save, Trash2 } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatBdt } from '../../components/pos/PosTypes';

interface CreatePrintJobProps {
    products: Array<{
        id: number;
        name: string;
        name_bn?: string;
        code?: string;
        variants?: Array<{ id: number; name: string; sku: string; barcode?: string }>;
    }>;
    templates: Array<{ id: number; name: string; width_mm: number; height_mm: number }>;
    printers: Array<{ id: number; name: string }>;
    initialVariant?: { product_id: number; variant_id: number; barcode: string } | null;
}

export default function BarcodeLabelsCreate({ products, templates, printers, initialVariant }: CreatePrintJobProps) {
    const [templateId, setTemplateId] = useState(templates[0] ? String(templates[0].id) : '');
    const [printerId, setPrinterId] = useState(printers[0] ? String(printers[0].id) : '');
    const [submitting, setSubmitting] = useState(false);
    const [queue, setQueue] = useState<Array<{
        product_id: string;
        variant_id: string;
        barcode: string;
        label_price: string;
        label_count: string;
    }>>(() =>
        initialVariant
            ? [
                  {
                      product_id: String(initialVariant.product_id),
                      variant_id: String(initialVariant.variant_id),
                      barcode: initialVariant.barcode || '',
                      label_price: '',
                      label_count: '1',
                  },
              ]
            : []
    );

    const svgRef = useRef<SVGSVGElement | null>(null);

    const productOptions = useMemo(
        () =>
            products.map((p) => ({
                value: String(p.id),
                label: `${p.name} (${p.code || ''})${p.name_bn ? ` — ${p.name_bn}` : ''}`,
            })),
        [products]
    );

    const templateOptions = useMemo(
        () => templates.map((t) => ({ value: String(t.id), label: `${t.name} (${t.width_mm}×${t.height_mm} mm)` })),
        [templates]
    );

    const printerOptions = useMemo(
        () => [{ value: '', label: 'Browser Print' }, ...printers.map((p) => ({ value: String(p.id), label: p.name }))],
        [printers]
    );

    const firstValid = queue.find((q) => q.product_id && q.barcode);
    const previewProduct = products.find((p) => String(p.id) === firstValid?.product_id);

    useEffect(() => {
        if (svgRef.current && firstValid?.barcode) {
            try {
                JsBarcode(svgRef.current, firstValid.barcode, {
                    format: 'CODE128',
                    width: 1.5,
                    height: 36,
                    displayValue: true,
                    fontSize: 10,
                    margin: 2,
                });
            } catch {
                // ignore invalid transient barcode
            }
        }
    }, [firstValid?.barcode]);

    const totalLabels = queue.reduce((s, q) => s + (Number(q.label_count) || 0), 0);
    const canSubmit = queue.some((q) => q.product_id && q.barcode && Number(q.label_count) > 0) && !submitting;

    const handleSubmit = () => {
        if (!canSubmit) return;
        setSubmitting(true);
        router.post(
            '/grocery/barcode-labels',
            {
                template_id: templateId ? Number(templateId) : null,
                printer_profile_id: printerId ? Number(printerId) : null,
                items: queue
                    .filter((q) => q.product_id && q.barcode && Number(q.label_count) > 0)
                    .map((q) => ({
                        product_id: Number(q.product_id),
                        variant_id: q.variant_id ? Number(q.variant_id) : null,
                        barcode: q.barcode,
                        label_price: q.label_price ? Number(q.label_price) : null,
                        label_count: Number(q.label_count),
                    })),
            },
            { onFinish: () => setSubmitting(false) }
        );
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Barcode Labels', href: '/grocery/barcode-labels' },
                { title: 'New Print Job', href: '/grocery/barcode-labels/create' },
            ]}
        >
            <Head title="New Label Print Job" />

            <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between">
                <div className="space-y-4 p-4 sm:p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">New Label Print Job</h1>
                            <p className="text-sm text-muted-foreground">
                                Select products, verify barcodes and prices, and preview labels before printing.
                            </p>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/barcode-labels">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <Card className="lg:col-span-5">
                            <CardHeader>
                                <CardTitle className="text-base">1. Product Print Queue</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {queue.map((item, i) => (
                                    <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-12">
                                        <div className="sm:col-span-12">
                                            <SearchableSelect
                                                options={productOptions}
                                                value={item.product_id}
                                                onValueChange={(v) => {
                                                    const p = products.find((x) => String(x.id) === v);
                                                    const variant = p?.variants?.[0];
                                                    setQueue((prev) =>
                                                        prev.map((r, idx) =>
                                                            idx === i
                                                                ? {
                                                                      ...r,
                                                                      product_id: v || '',
                                                                      variant_id: variant ? String(variant.id) : '',
                                                                      barcode: variant?.barcode || variant?.sku || p?.code || '',
                                                                  }
                                                                : r
                                                        )
                                                    );
                                                }}
                                                placeholder="Search product, SKU, বাংলা..."
                                            />
                                        </div>
                                        <div className="sm:col-span-5">
                                            <Label className="text-xs">Barcode *</Label>
                                            <Input
                                                value={item.barcode}
                                                onChange={(e) => setQueue((p) => p.map((r, idx) => (idx === i ? { ...r, barcode: e.target.value } : r)))}
                                                placeholder="Barcode"
                                            />
                                        </div>
                                        <div className="sm:col-span-3">
                                            <Label className="text-xs">Price (৳)</Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                value={item.label_price}
                                                onChange={(e) => setQueue((p) => p.map((r, idx) => (idx === i ? { ...r, label_price: e.target.value } : r)))}
                                                placeholder="80.00"
                                            />
                                        </div>
                                        <div className="sm:col-span-3">
                                            <Label className="text-xs">Labels *</Label>
                                            <Input
                                                type="number"
                                                min="1"
                                                value={item.label_count}
                                                onChange={(e) => setQueue((p) => p.map((r, idx) => (idx === i ? { ...r, label_count: e.target.value } : r)))}
                                            />
                                        </div>
                                        <div className="flex items-end justify-end sm:col-span-1">
                                            <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setQueue((p) => p.filter((_, idx) => idx !== i))}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setQueue((p) => [...p, { product_id: '', variant_id: '', barcode: '', label_price: '', label_count: '1' }])}
                                >
                                    <Plus className="mr-1.5 h-4 w-4" />
                                    Add Product to Queue
                                </Button>
                            </CardContent>
                        </Card>

                        <Card className="lg:col-span-3">
                            <CardHeader>
                                <CardTitle className="text-base">2. Label Settings</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div>
                                    <Label className="text-xs">Template</Label>
                                    <SearchableSelect options={templateOptions} value={templateId} onValueChange={(v) => setTemplateId(v || '')} />
                                </div>
                                <div>
                                    <Label className="text-xs">Printer Profile</Label>
                                    <SearchableSelect options={printerOptions} value={printerId} onValueChange={(v) => setPrinterId(v || '')} />
                                </div>
                                <div className="border-t pt-3 text-sm space-y-1">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Products</span>
                                        <span className="font-semibold">{queue.filter((q) => q.product_id).length}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Total Labels</span>
                                        <span className="font-semibold">{totalLabels}</span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="lg:col-span-4">
                            <CardHeader>
                                <CardTitle className="text-base">3. Live Label Preview</CardTitle>
                            </CardHeader>
                            <CardContent className="flex flex-col items-center justify-center p-6">
                                {firstValid ? (
                                    <div className="w-64 rounded border-2 border-dashed border-muted-foreground/40 bg-white p-4 text-center text-black shadow-sm">
                                        <div className="text-xs font-bold uppercase tracking-wider">SUMIT MART</div>
                                        <div className="mt-1 text-sm font-semibold">{previewProduct?.name}</div>
                                        {firstValid.label_price && (
                                            <div className="mt-1 text-lg font-bold">{formatBdt(Number(firstValid.label_price))}</div>
                                        )}
                                        <div className="mt-2 flex justify-center">
                                            <svg ref={svgRef} />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center text-xs text-muted-foreground">
                                        Add a product with a barcode to preview the live label.
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                <div className="sticky bottom-0 z-10 flex items-center justify-between border-t bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
                    <Button variant="outline" asChild>
                        <Link href="/grocery/barcode-labels">Cancel</Link>
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary" disabled={!canSubmit} onClick={handleSubmit}>
                            <Save className="mr-1.5 h-4 w-4" />
                            Save Print Job
                        </Button>
                        <Button disabled={!canSubmit} onClick={() => window.print()}>
                            <Printer className="mr-1.5 h-4 w-4" />
                            Print Labels
                        </Button>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
