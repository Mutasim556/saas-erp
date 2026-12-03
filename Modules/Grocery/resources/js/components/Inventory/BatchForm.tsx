import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarClock,
    Check,
    CheckCircle2,
    ChevronDown,
    Layers,
    Loader2,
    Package,
    Save,
    Search,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface ExistingBatchSummary {
    id: number;
    batch_code: string;
    manufacturer_batch_number?: string | null;
    manufacturing_date?: string | null;
    expiry_date?: string | null;
    status?: string;
}

export interface BatchVariantOption {
    id: number;
    sku: string;
    barcode?: string | null;
    name: string;
    track_batches?: boolean;
    track_expiry?: boolean;
    existing_batches_count?: number;
    batches?: ExistingBatchSummary[];
    base_unit?: { id: number; name?: string; short_name: string } | null;
    product?: {
        id: number;
        name: string;
        name_bn?: string | null;
        code?: string | null;
        product_type?: string | null;
        category?: { id: number; name: string } | null;
        brand?: { id: number; name: string } | null;
    } | null;
}

export interface BatchFormData {
    [key: string]: any;
    variant_id?: string;
    manufacturer_batch_number: string;
    manufacturing_date: string;
    expiry_date: string;
    notes: string;
}

interface BatchFormProps {
    data: BatchFormData;
    setData: <K extends keyof BatchFormData>(key: K, value: BatchFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    variants?: BatchVariantOption[];
    batchCode: string;
    readOnlyVariantLabel?: string;
    isEdit?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
}

export function BatchForm({
    data,
    setData,
    errors,
    processing,
    variants = [],
    batchCode,
    readOnlyVariantLabel,
    isEdit = false,
    cancelHref,
    submitLabel,
    onSubmit,
}: BatchFormProps) {
    const [comboOpen, setComboOpen] = useState(false);
    const [variantQuery, setVariantQuery] = useState('');
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    const selectedVariant = variants.find((v) => String(v.id) === data.variant_id);

    const filteredVariants = useMemo(() => {
        const q = variantQuery.trim().toLowerCase();
        if (!q) return variants.slice(0, 50);
        return variants
            .filter(
                (v) =>
                    v.sku.toLowerCase().includes(q) ||
                    (v.barcode ?? '').toLowerCase().includes(q) ||
                    (v.product?.name ?? '').toLowerCase().includes(q) ||
                    (v.product?.name_bn ?? '').toLowerCase().includes(q) ||
                    (v.product?.category?.name ?? '').toLowerCase().includes(q) ||
                    (v.product?.brand?.name ?? '').toLowerCase().includes(q) ||
                    (v.name ?? '').toLowerCase().includes(q),
            )
            .slice(0, 50);
    }, [variants, variantQuery]);

    const expiryRequired = Boolean(selectedVariant?.track_expiry);

    const matchingLot = useMemo(() => {
        const lot = data.manufacturer_batch_number.trim().toLowerCase();
        if (!lot || !selectedVariant?.batches) return null;
        return selectedVariant.batches.find((b) => (b.manufacturer_batch_number ?? '').trim().toLowerCase() === lot) ?? null;
    }, [data.manufacturer_batch_number, selectedVariant]);

    const lotDateConflict = useMemo(() => {
        if (!matchingLot) return null;
        const mfgDiff =
            data.manufacturing_date &&
            matchingLot.manufacturing_date &&
            data.manufacturing_date !== String(matchingLot.manufacturing_date).slice(0, 10);
        const expDiff =
            data.expiry_date && matchingLot.expiry_date && data.expiry_date !== String(matchingLot.expiry_date).slice(0, 10);
        if (mfgDiff || expDiff) {
            return `Existing batch ${matchingLot.batch_code} has different dates (Mfg: ${matchingLot.manufacturing_date ? String(matchingLot.manufacturing_date).slice(0, 10) : '—'}, Exp: ${matchingLot.expiry_date ? String(matchingLot.expiry_date).slice(0, 10) : '—'}).`;
        }
        return null;
    }, [matchingLot, data.manufacturing_date, data.expiry_date]);

    const shelfLife = useMemo(() => {
        if (!data.expiry_date) {
            return {
                label: selectedVariant && !selectedVariant.track_expiry ? 'Not Applicable' : 'Not Recorded',
                color: 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
                barColor: 'bg-slate-400',
                remainingDays: null as number | null,
                totalDays: null as number | null,
                percentRemaining: null as number | null,
            };
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const exp = new Date(`${data.expiry_date}T00:00:00`);
        const remainingDays = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const totalDays = data.manufacturing_date
            ? Math.max(0, Math.round((exp.getTime() - new Date(`${data.manufacturing_date}T00:00:00`).getTime()) / (1000 * 60 * 60 * 24)))
            : null;
        const percentRemaining =
            totalDays !== null && totalDays > 0 ? Math.max(0, Math.min(100, Math.round((remainingDays / totalDays) * 100))) : null;

        if (remainingDays < 0) {
            return {
                label: 'Expired',
                color: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
                barColor: 'bg-rose-500',
                remainingDays,
                totalDays,
                percentRemaining: 0,
            };
        }
        if (remainingDays <= 7) {
            return {
                label: remainingDays === 0 ? 'Expiring Today' : 'Critical',
                color: 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300',
                barColor: 'bg-orange-500',
                remainingDays,
                totalDays,
                percentRemaining,
            };
        }
        if (remainingDays <= 30) {
            return {
                label: 'Near Expiry',
                color: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                barColor: 'bg-amber-500',
                remainingDays,
                totalDays,
                percentRemaining,
            };
        }
        if (remainingDays <= 90) {
            return {
                label: 'Early Warning',
                color: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
                barColor: 'bg-blue-500',
                remainingDays,
                totalDays,
                percentRemaining,
            };
        }
        return {
            label: 'Safe',
            color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
            barColor: 'bg-emerald-500',
            remainingDays,
            totalDays,
            percentRemaining,
        };
    }, [data.manufacturing_date, data.expiry_date, selectedVariant]);

    const dateOrderError =
        data.manufacturing_date && data.expiry_date && data.manufacturing_date > data.expiry_date
            ? 'Manufacturing date cannot be later than expiry date.'
            : null;

    const missingExpiryError = expiryRequired && !data.expiry_date ? 'Expiry date is required for this product.' : null;

    const disabledReason = !isEdit && !data.variant_id
        ? 'Select a product to continue.'
        : missingExpiryError || dateOrderError || null;

    const canSubmit = !processing && !disabledReason;

    return (
        <form onSubmit={onSubmit} className="erp-animate-in flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
            <PageHeader
                title={isEdit ? `Edit ${batchCode}` : 'Register Batch'}
                description="Register physical batch/lot metadata only. Physical stock quantities and acquisition costs enter separately via Purchase Receiving, Opening Stock, or Adjustments."
                icon={Layers}
                accent="indigo"
                actions={
                    <Button type="button" variant="outline" size="sm" asChild>
                        <Link href={cancelHref}>
                            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Batches
                        </Link>
                    </Button>
                }
            />

            <div className="grid gap-5 lg:grid-cols-[1.85fr_1fr]">
                {/* Left Column (~65%) */}
                <div className="space-y-4">
                    <ErpSectionCard title="1. Product & Batch Identity" description="Search by English/Bangla name, SKU, barcode, category, or brand.">
                        <div className="space-y-4">
                            {isEdit ? (
                                <div>
                                    <Label>Product Variant</Label>
                                    <Input value={readOnlyVariantLabel ?? ''} disabled className="mt-1 bg-muted/50" />
                                </div>
                            ) : (
                                <div className="relative">
                                    <Label>
                                        Product / Variant <span className="text-rose-500">*</span>
                                    </Label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setComboOpen((o) => !o);
                                            setTimeout(() => searchInputRef.current?.focus(), 50);
                                        }}
                                        className="mt-1 flex h-10 w-full items-center justify-between rounded-md border bg-background px-3 text-left text-sm hover:bg-muted/30"
                                    >
                                        <span className={cn(!selectedVariant && 'text-muted-foreground')}>
                                            {selectedVariant
                                                ? `${selectedVariant.product?.name ?? ''} (${selectedVariant.sku}) · ${selectedVariant.base_unit?.short_name ?? ''}`
                                                : 'Search & select product by name, Bangla, SKU, or barcode...'}
                                        </span>
                                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                    </button>

                                    {comboOpen && (
                                        <div className="absolute z-30 mt-1 w-full rounded-xl border bg-popover p-2 shadow-lg">
                                            <div className="relative mb-2">
                                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    ref={searchInputRef}
                                                    value={variantQuery}
                                                    onChange={(e) => setVariantQuery(e.target.value)}
                                                    placeholder="Type product name, বাংলা, SKU, barcode, category..."
                                                    className="h-9 pl-8 text-xs"
                                                />
                                            </div>
                                            <div className="max-h-64 overflow-y-auto divide-y">
                                                {filteredVariants.length === 0 ? (
                                                    <div className="p-3 text-center text-xs text-muted-foreground">No matching products found.</div>
                                                ) : (
                                                    filteredVariants.map((v) => (
                                                        <button
                                                            key={v.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setData('variant_id', String(v.id));
                                                                setComboOpen(false);
                                                            }}
                                                            className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs hover:bg-muted/50 rounded-md"
                                                        >
                                                            <div>
                                                                <div className="font-medium">
                                                                    {v.product?.name}
                                                                    {v.product?.name_bn ? ` · ${v.product.name_bn}` : ''}
                                                                </div>
                                                                <div className="text-[11px] text-muted-foreground">
                                                                    SKU: <span className="font-mono">{v.sku}</span>
                                                                    {v.base_unit?.short_name ? ` · Unit: ${v.base_unit.short_name}` : ''}
                                                                    {v.product?.category?.name ? ` · ${v.product.category.name}` : ''}
                                                                </div>
                                                            </div>
                                                            {String(v.id) === data.variant_id && <Check className="h-4 w-4 text-emerald-600" />}
                                                        </button>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    )}
                                    <InputError message={errors.variant_id} className="mt-1" />
                                </div>
                            )}

                            {selectedVariant && (
                                <div className="grid grid-cols-2 gap-2.5 rounded-xl border bg-muted/30 p-3 text-xs sm:grid-cols-4">
                                    <div>
                                        <div className="text-muted-foreground">Product</div>
                                        <div className="font-semibold">{selectedVariant.product?.name}</div>
                                        {selectedVariant.product?.name_bn && (
                                            <div className="text-[11px] text-muted-foreground">{selectedVariant.product.name_bn}</div>
                                        )}
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">SKU / Unit</div>
                                        <div className="font-mono font-semibold">{selectedVariant.sku}</div>
                                        <div className="text-[11px] text-muted-foreground">Base: {selectedVariant.base_unit?.short_name ?? '—'}</div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Tracking Policy</div>
                                        <div className="flex flex-wrap gap-1 mt-0.5">
                                            <Badge variant="outline" className="text-[10px]">
                                                Batch: {selectedVariant.track_batches ? 'Yes' : 'No'}
                                            </Badge>
                                            <Badge variant="outline" className="text-[10px]">
                                                Expiry: {selectedVariant.track_expiry ? 'Mandatory' : 'Optional'}
                                            </Badge>
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Existing Batches</div>
                                        <div className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                                            {selectedVariant.existing_batches_count ?? 0} registered
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label>Provisional Internal Batch Code</Label>
                                    <Input value={batchCode} disabled className="mt-1 font-mono font-bold bg-muted/50" />
                                </div>
                                <div>
                                    <Label htmlFor="manufacturer_batch_number">Manufacturer Batch / Lot Number</Label>
                                    <Input
                                        id="manufacturer_batch_number"
                                        value={data.manufacturer_batch_number}
                                        onChange={(e) => setData('manufacturer_batch_number', e.target.value)}
                                        placeholder="e.g. LOT-2026-12A"
                                        className="mt-1 font-mono"
                                    />
                                    <InputError message={errors.manufacturer_batch_number} className="mt-1" />
                                </div>
                            </div>

                            {matchingLot && (
                                <div className={cn('rounded-xl border p-3 text-xs', lotDateConflict ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300')}>
                                    <div className="flex items-center gap-1.5 font-semibold">
                                        <AlertTriangle className="h-4 w-4 shrink-0" />
                                        Matching Manufacturer Lot Found ({matchingLot.batch_code})
                                    </div>
                                    <div className="mt-1">
                                        {lotDateConflict || 'This manufacturer lot is already registered for this product. You can reuse the existing batch instead of creating a duplicate.'}
                                    </div>
                                </div>
                            )}
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="2. Dates & Storage Notes" description="Asia/Dhaka calendar dates and handling remarks.">
                        <div className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="manufacturing_date">Manufacturing Date</Label>
                                    <Input
                                        id="manufacturing_date"
                                        type="date"
                                        value={data.manufacturing_date}
                                        onChange={(e) => setData('manufacturing_date', e.target.value)}
                                        className="mt-1"
                                    />
                                    <InputError message={errors.manufacturing_date} className="mt-1" />
                                </div>
                                <div>
                                    <Label htmlFor="expiry_date">
                                        Expiry Date {expiryRequired ? <span className="text-rose-500">*</span> : <span className="text-muted-foreground">(Optional)</span>}
                                    </Label>
                                    <Input
                                        id="expiry_date"
                                        type="date"
                                        value={data.expiry_date}
                                        onChange={(e) => setData('expiry_date', e.target.value)}
                                        className="mt-1"
                                    />
                                    <InputError message={errors.expiry_date || missingExpiryError || dateOrderError || undefined} className="mt-1" />
                                </div>
                            </div>

                            <div>
                                <Label htmlFor="notes">Storage & Quality Notes</Label>
                                <textarea
                                    id="notes"
                                    rows={3}
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                    placeholder="Storage temperature, handling instructions, quality observations, supplier provenance..."
                                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                                <InputError message={errors.notes} className="mt-1" />
                            </div>
                        </div>
                    </ErpSectionCard>
                </div>

                {/* Right Column (~35%): Live Batch Preview */}
                <div className="space-y-4">
                    <ErpSectionCard title="Live Batch Preview" description="Metadata-only preview (0 stock impact)">
                        <div className="space-y-3 text-xs">
                            <div className="flex items-center justify-between border-b pb-2">
                                <span className="text-muted-foreground">Internal Code</span>
                                <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">{batchCode}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Product</span>
                                <span className="font-medium text-right">{selectedVariant?.product?.name ?? 'Not Selected'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">SKU</span>
                                <span className="font-mono">{selectedVariant?.sku ?? '—'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Manufacturer Lot</span>
                                <span className="font-mono">{data.manufacturer_batch_number || 'Not Recorded'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Manufacturing Date</span>
                                <span className="font-mono">{data.manufacturing_date || 'Not Recorded'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Expiry Date</span>
                                <span className="font-mono">{data.expiry_date || 'Not Recorded'}</span>
                            </div>

                            <div className={cn('rounded-xl border p-3 space-y-2', shelfLife.color)}>
                                <div className="flex items-center justify-between font-semibold">
                                    <span className="flex items-center gap-1.5">
                                        <CalendarClock className="h-4 w-4" />
                                        {shelfLife.label}
                                    </span>
                                    {shelfLife.remainingDays !== null && (
                                        <span className="font-mono">{shelfLife.remainingDays}d left</span>
                                    )}
                                </div>
                                {shelfLife.totalDays !== null && (
                                    <div className="text-[11px]">Total Shelf Life: {shelfLife.totalDays} days</div>
                                )}
                                {shelfLife.percentRemaining !== null && (
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                                        <div className={cn('h-full transition-all', shelfLife.barColor)} style={{ width: `${shelfLife.percentRemaining}%` }} />
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-1.5 rounded-lg border bg-muted/30 px-2.5 py-2 text-[11px] text-muted-foreground">
                                {disabledReason ? (
                                    <>
                                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                        <span>{disabledReason}</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                        <span>Ready to register batch metadata</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </ErpSectionCard>
                </div>
            </div>

            {/* Permanent Action Footer */}
            <div className="sticky bottom-0 z-20 -mx-4 mt-auto flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Package className="h-4 w-4 text-indigo-600" />
                    <span>{disabledReason ?? 'Metadata-only registration (no stock or cost layer created).'}</span>
                </div>
                <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" asChild>
                        <Link href={cancelHref}>Cancel</Link>
                    </Button>
                    <Button type="submit" size="sm" disabled={!canSubmit} className="bg-indigo-600 text-white hover:bg-indigo-700">
                        {processing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                        {processing ? 'Registering...' : submitLabel}
                    </Button>
                </div>
            </div>
        </form>
    );
}
