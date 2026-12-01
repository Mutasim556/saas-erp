import JsBarcode from 'jsbarcode';
import { Check, Copy, Download, RotateCcw, ScanLine, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export interface PreviewBarcodeItem {
    id: number;
    barcode: string;
    symbology: string;
    source: string;
    is_primary: boolean;
    status: string;
    variant?: {
        id: number;
        name: string;
        sku: string | null;
        product?: { name: string; name_bn?: string | null };
    };
    variant_unit?: {
        unit?: { short_name: string };
    };
}

interface BarcodePreviewDialogProps {
    item: PreviewBarcodeItem | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

const SYMBOLOGY_MAP: Record<string, string> = {
    code128: 'CODE128',
    ean13: 'EAN13',
    ean8: 'EAN8',
    upca: 'UPC',
};

const PRESETS = [
    { key: 'small', label: 'Small (40×25 mm)', height: 42, width: 1.5, padding: 10 },
    { key: 'medium', label: 'Medium (50×30 mm)', height: 56, width: 1.8, padding: 14 },
    { key: 'large', label: 'Large (60×40 mm)', height: 72, width: 2.2, padding: 18 },
] as const;

export function BarcodePreviewDialog({ item, open, onOpenChange }: BarcodePreviewDialogProps) {
    const svgRef = useRef<SVGSVGElement | null>(null);
    const [preset, setPreset] = useState<'small' | 'medium' | 'large'>('medium');
    const [height, setHeight] = useState(56);
    const [moduleWidth, setModuleWidth] = useState(1.8);
    const [showProduct, setShowProduct] = useState(true);
    const [showSku, setShowSku] = useState(true);
    const [showUnit, setShowUnit] = useState(true);
    const [showValue, setShowValue] = useState(true);
    const [renderError, setRenderError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [lookupResult, setLookupResult] = useState<string | null>(null);
    const [lookupError, setLookupError] = useState<string | null>(null);

    useEffect(() => {
        if (!open || !item || !svgRef.current) return;
        setRenderError(null);
        try {
            const format = SYMBOLOGY_MAP[item.symbology] ?? 'CODE128';
            JsBarcode(svgRef.current, item.barcode, {
                format,
                width: moduleWidth,
                height,
                displayValue: showValue,
                background: '#ffffff',
                lineColor: '#000000',
                margin: 10,
                fontSize: 13,
            });
        } catch (err) {
            setRenderError(err instanceof Error ? err.message : 'Unable to render barcode.');
        }
    }, [open, item, height, moduleWidth, showValue]);

    if (!item) return null;

    const handlePreset = (key: 'small' | 'medium' | 'large') => {
        const found = PRESETS.find((p) => p.key === key);
        if (!found) return;
        setPreset(key);
        setHeight(found.height);
        setModuleWidth(found.width);
    };

    const handleReset = () => {
        handlePreset('medium');
        setShowProduct(true);
        setShowSku(true);
        setShowUnit(true);
        setShowValue(true);
        setLookupResult(null);
        setLookupError(null);
    };

    const handleCopy = () => {
        navigator.clipboard?.writeText(item.barcode);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const handleDownloadSvg = () => {
        if (!svgRef.current) return;
        const serializer = new XMLSerializer();
        const svgStr = serializer.serializeToString(svgRef.current);
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${item.variant?.sku ?? 'barcode'}-${item.barcode}.svg`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleDownloadPng = () => {
        if (!svgRef.current) return;
        const serializer = new XMLSerializer();
        const svgStr = serializer.serializeToString(svgRef.current);
        const img = new Image();
        const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width * 2;
            canvas.height = img.height * 2;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const pngUrl = canvas.toDataURL('image/png');
                const a = document.createElement('a');
                a.href = pngUrl;
                a.download = `${item.variant?.sku ?? 'barcode'}-${item.barcode}.png`;
                a.click();
            }
            URL.revokeObjectURL(url);
        };
        img.src = url;
    };

    const handleTestLookup = async () => {
        setLookupResult(null);
        setLookupError(null);
        const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
        const res = await fetch('/grocery/barcodes/lookup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token },
            body: JSON.stringify({ barcode: item.barcode }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
            setLookupError(json.message || 'Lookup failed.');
        } else {
            setLookupResult(
                `Matched: ${json.result.variant_name} (${json.result.sku ?? 'No SKU'}) • 1 ${json.result.transaction_unit} = ${json.result.conversion_factor} ${json.result.base_unit}`
            );
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Barcode Preview</DialogTitle>
                    <DialogDescription>
                        {item.variant?.name} • {item.symbology.toUpperCase()} ({item.source})
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 md:grid-cols-2">
                    {/* Left: White Scannable Label Preview */}
                    <div className="flex flex-col items-center justify-center rounded-xl border bg-muted/30 p-4">
                        <div className="w-full max-w-xs rounded-lg border bg-white p-4 text-center text-black shadow-sm">
                            {showProduct && (
                                <div className="truncate text-xs font-semibold">{item.variant?.name}</div>
                            )}
                            {(showSku || showUnit) && (
                                <div className="mt-0.5 flex items-center justify-center gap-2 text-[10px] text-neutral-600">
                                    {showSku && item.variant?.sku && <span className="font-mono">{item.variant.sku}</span>}
                                    {showUnit && item.variant_unit?.unit?.short_name && (
                                        <span>Unit: {item.variant_unit.unit.short_name}</span>
                                    )}
                                </div>
                            )}
                            <div className="mt-2 flex justify-center overflow-x-auto">
                                {renderError ? (
                                    <p className="text-xs text-red-600">{renderError}</p>
                                ) : (
                                    <svg ref={svgRef} className="max-w-full" />
                                )}
                            </div>
                        </div>

                        {lookupResult && (
                            <div className="mt-3 w-full rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                                {lookupResult}
                            </div>
                        )}
                        {lookupError && (
                            <div className="mt-3 w-full rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                                {lookupError}
                            </div>
                        )}
                    </div>

                    {/* Right: Customization */}
                    <div className="space-y-4 text-sm">
                        <div className="space-y-1.5">
                            <Label className="text-xs">Label Size Preset</Label>
                            <div className="flex flex-wrap gap-1.5">
                                {PRESETS.map((p) => (
                                    <Button
                                        key={p.key}
                                        type="button"
                                        size="sm"
                                        variant={preset === p.key ? 'default' : 'outline'}
                                        className="h-7 text-xs"
                                        onClick={() => handlePreset(p.key)}
                                    >
                                        {p.label}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                            <label className="flex items-center gap-2">
                                <input type="checkbox" checked={showProduct} onChange={(e) => setShowProduct(e.target.checked)} />
                                Product / Variant
                            </label>
                            <label className="flex items-center gap-2">
                                <input type="checkbox" checked={showSku} onChange={(e) => setShowSku(e.target.checked)} />
                                SKU
                            </label>
                            <label className="flex items-center gap-2">
                                <input type="checkbox" checked={showUnit} onChange={(e) => setShowUnit(e.target.checked)} />
                                Transaction Unit
                            </label>
                            <label className="flex items-center gap-2">
                                <input type="checkbox" checked={showValue} onChange={(e) => setShowValue(e.target.checked)} />
                                Barcode Number
                            </label>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            <Badge variant="outline">Status: {item.status}</Badge>
                            {item.is_primary && <Badge className="bg-emerald-500/15 text-emerald-700">Primary</Badge>}
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={handleCopy}>
                            {copied ? <Check className="mr-1.5 h-3.5 w-3.5" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                            {copied ? 'Copied' : 'Copy Barcode'}
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={handleTestLookup}>
                            <ScanLine className="mr-1.5 h-3.5 w-3.5" />
                            Test Lookup
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={handleReset}>
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                            Reset
                        </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={handleDownloadSvg}>
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            SVG
                        </Button>
                        <Button type="button" size="sm" onClick={handleDownloadPng}>
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            PNG
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
                            <X className="mr-1.5 h-3.5 w-3.5" />
                            Close
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
