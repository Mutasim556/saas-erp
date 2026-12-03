import React, { useState } from 'react';
import axios from 'axios';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Grid, Plus, Redo2, Save, Trash2, Undo2 } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface LabelElement {
    id: string;
    type: string;
    label: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fontSize: number;
    fontWeight: string;
    align: 'left' | 'center' | 'right';
}

interface DesignerProps {
    template: {
        id: number;
        code: string;
        name: string;
        width_mm: number;
        height_mm: number;
        elements_json?: LabelElement[];
    } | null;
}

const AVAILABLE_ELEMENTS = [
    { type: 'product_name', label: 'Product Name' },
    { type: 'product_name_bn', label: 'Bangla Name' },
    { type: 'barcode', label: 'Barcode' },
    { type: 'retail_price', label: 'Retail Price' },
    { type: 'sku', label: 'SKU' },
    { type: 'net_weight', label: 'Net Weight' },
    { type: 'batch_code', label: 'Batch Number' },
    { type: 'expiry_date', label: 'Expiry Date' },
    { type: 'business_name', label: 'Business Name' },
    { type: 'custom_text', label: 'Custom Text' },
];

const SAMPLE_VALUES: Record<string, string> = {
    business_name: 'SUMIT MART',
    product_name: 'Miniket Rice — 1 kg',
    product_name_bn: 'মিনিকেট চাল — ১ কেজি',
    retail_price: '৳80.00',
    barcode: '|||| || |||| ||| ||||',
    sku: 'SKU-000001',
    net_weight: '1 kg',
    batch_code: 'BCH-2026-01',
    expiry_date: 'Exp: 2027-01-15',
    custom_text: 'Sample Text',
};

export default function BarcodeLabelDesigner({ template }: DesignerProps) {
    const [name, setName] = useState(template?.name || 'Retail Product Template');
    const [widthMm, setWidthMm] = useState(Number(template?.width_mm || 50));
    const [heightMm, setHeightMm] = useState(Number(template?.height_mm || 30));
    const [elements, setElements] = useState<LabelElement[]>(template?.elements_json || []);
    const [history, setHistory] = useState<LabelElement[][]>([]);
    const [redoStack, setRedoStack] = useState<LabelElement[][]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(elements[0]?.id || null);
    const [showGrid, setShowGrid] = useState(true);
    const [saving, setSaving] = useState(false);
    const [savedMsg, setSavedMsg] = useState('');

    const selected = elements.find((e) => e.id === selectedId) || null;
    const scale = 6; // 1 mm = 6 px on screen

    const commitElements = (next: LabelElement[]) => {
        setHistory((h) => [...h, elements]);
        setRedoStack([]);
        setElements(next);
    };

    const addElement = (type: string, label: string) => {
        const el: LabelElement = {
            id: `el-${Date.now()}`,
            type,
            label,
            x: 4,
            y: 4,
            w: Math.min(40, widthMm - 8),
            h: type === 'barcode' ? 8 : 5,
            fontSize: type === 'retail_price' ? 12 : 8,
            fontWeight: type === 'retail_price' ? 'bold' : 'normal',
            align: 'center',
        };
        commitElements([...elements, el]);
        setSelectedId(el.id);
    };

    const updateSelected = (patch: Partial<LabelElement>) => {
        if (!selectedId) return;
        commitElements(elements.map((e) => (e.id === selectedId ? { ...e, ...patch } : e)));
    };

    const handleUndo = () => {
        if (history.length === 0) return;
        const prev = history[history.length - 1];
        setRedoStack((r) => [...r, elements]);
        setHistory((h) => h.slice(0, -1));
        setElements(prev);
    };

    const handleRedo = () => {
        if (redoStack.length === 0) return;
        const next = redoStack[redoStack.length - 1];
        setHistory((h) => [...h, elements]);
        setRedoStack((r) => r.slice(0, -1));
        setElements(next);
    };

    const handleSave = async () => {
        setSaving(true);
        setSavedMsg('');
        try {
            if (template?.id) {
                await axios.put(`/grocery/barcode-labels/templates/${template.id}`, {
                    name,
                    width_mm: widthMm,
                    height_mm: heightMm,
                    elements_json: elements,
                });
            } else {
                await axios.post('/grocery/barcode-labels/templates', {
                    code: `TPL-${Date.now().toString().slice(-5)}`,
                    name,
                    width_mm: widthMm,
                    height_mm: heightMm,
                    elements_json: elements,
                });
            }
            setSavedMsg('Template saved.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Barcode Labels', href: '/grocery/barcode-labels' },
                { title: 'Label Designer', href: '/grocery/barcode-labels/designer' },
            ]}
        >
            <Head title="Barcode Label Designer" />

            <div className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">Barcode Label Designer</h1>
                        <p className="text-xs text-muted-foreground">
                            {name} • {widthMm} × {heightMm} mm
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {savedMsg && <span className="text-xs text-emerald-600 font-medium">{savedMsg}</span>}
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/barcode-labels">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                        <Button size="sm" disabled={saving} onClick={handleSave}>
                            <Save className="mr-1.5 h-4 w-4" />
                            {saving ? 'Saving...' : 'Save Template'}
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* Left: Elements */}
                    <div className="rounded-lg border bg-card p-3 space-y-2 lg:col-span-3">
                        <div className="text-xs font-semibold uppercase text-muted-foreground">Elements</div>
                        <div className="space-y-1.5">
                            {AVAILABLE_ELEMENTS.map((el) => (
                                <button
                                    key={el.type}
                                    type="button"
                                    onClick={() => addElement(el.type, el.label)}
                                    className="flex w-full items-center justify-between rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted/50"
                                >
                                    <span>{el.label}</span>
                                    <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Center: Canvas */}
                    <div className="rounded-lg border bg-muted/20 p-4 flex flex-col justify-between lg:col-span-6">
                        <div className="flex items-center justify-between border-b pb-2 mb-4">
                            <div className="flex items-center gap-1.5">
                                <Button size="sm" variant="ghost" disabled={history.length === 0} onClick={handleUndo}>
                                    <Undo2 className="mr-1 h-3.5 w-3.5" />
                                    Undo
                                </Button>
                                <Button size="sm" variant="ghost" disabled={redoStack.length === 0} onClick={handleRedo}>
                                    <Redo2 className="mr-1 h-3.5 w-3.5" />
                                    Redo
                                </Button>
                                <Button size="sm" variant={showGrid ? 'secondary' : 'ghost'} onClick={() => setShowGrid((g) => !g)}>
                                    <Grid className="mr-1 h-3.5 w-3.5" />
                                    Grid
                                </Button>
                            </div>
                            <span className="text-xs text-muted-foreground">{widthMm} × {heightMm} mm</span>
                        </div>

                        <div className="flex flex-1 items-center justify-center py-6 overflow-auto">
                            <div
                                className="relative bg-white text-black shadow-md border"
                                style={{
                                    width: `${widthMm * scale}px`,
                                    height: `${heightMm * scale}px`,
                                    backgroundImage: showGrid
                                        ? 'radial-gradient(#cbd5e1 1px, transparent 1px)'
                                        : undefined,
                                    backgroundSize: '12px 12px',
                                }}
                            >
                                <div className="pointer-events-none absolute inset-1.5 border border-dashed border-slate-300" />
                                {elements.map((el) => (
                                    <div
                                        key={el.id}
                                        onClick={() => setSelectedId(el.id)}
                                        className={`absolute cursor-pointer select-none px-1 ${
                                            selectedId === el.id ? 'ring-2 ring-indigo-500 bg-indigo-50/40' : ''
                                        }`}
                                        style={{
                                            left: `${el.x * scale}px`,
                                            top: `${el.y * scale}px`,
                                            width: `${el.w * scale}px`,
                                            height: `${el.h * scale}px`,
                                            fontSize: `${el.fontSize * 1.4}px`,
                                            fontWeight: el.fontWeight,
                                            textAlign: el.align,
                                            lineHeight: 1.2,
                                        }}
                                    >
                                        {SAMPLE_VALUES[el.type] || el.label}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between border-t pt-2 text-xs text-emerald-600">
                            <span className="flex items-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Safe area enabled ({elements.length} elements)
                            </span>
                        </div>
                    </div>

                    {/* Right: Properties */}
                    <div className="rounded-lg border bg-card p-3 space-y-3 lg:col-span-3">
                        <div className="text-xs font-semibold uppercase text-muted-foreground">Properties</div>
                        {selected ? (
                            <div className="space-y-2.5 text-xs">
                                <div className="rounded-md bg-indigo-500/10 px-2.5 py-1.5 font-semibold text-indigo-600">
                                    {selected.label}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <Label className="text-[11px]">X (mm)</Label>
                                        <Input type="number" value={selected.x} onChange={(e) => updateSelected({ x: Number(e.target.value) })} />
                                    </div>
                                    <div>
                                        <Label className="text-[11px]">Y (mm)</Label>
                                        <Input type="number" value={selected.y} onChange={(e) => updateSelected({ y: Number(e.target.value) })} />
                                    </div>
                                    <div>
                                        <Label className="text-[11px]">Width (mm)</Label>
                                        <Input type="number" value={selected.w} onChange={(e) => updateSelected({ w: Number(e.target.value) })} />
                                    </div>
                                    <div>
                                        <Label className="text-[11px]">Height (mm)</Label>
                                        <Input type="number" value={selected.h} onChange={(e) => updateSelected({ h: Number(e.target.value) })} />
                                    </div>
                                    <div>
                                        <Label className="text-[11px]">Font Size (pt)</Label>
                                        <Input type="number" value={selected.fontSize} onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })} />
                                    </div>
                                    <div>
                                        <Label className="text-[11px]">Align</Label>
                                        <select
                                            className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                                            value={selected.align}
                                            onChange={(e) => updateSelected({ align: e.target.value as any })}
                                        >
                                            <option value="left">Left</option>
                                            <option value="center">Center</option>
                                            <option value="right">Right</option>
                                        </select>
                                    </div>
                                </div>
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    className="w-full"
                                    onClick={() => {
                                        commitElements(elements.filter((e) => e.id !== selected.id));
                                        setSelectedId(null);
                                    }}
                                >
                                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                    Remove Element
                                </Button>
                            </div>
                        ) : (
                            <div className="text-xs text-muted-foreground">Select an element on the canvas to edit its properties.</div>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
