import { Link } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, Layers, Save, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface BatchVariantOption {
    id: number;
    sku: string;
    name: string;
    track_batches?: boolean;
    track_expiry?: boolean;
    existing_batches_count?: number;
    base_unit?: { id: number; name?: string; short_name: string } | null;
    product?: { id: number; name: string; name_bn?: string | null; code?: string | null; product_type?: string | null } | null;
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

function formatVariantOption(v: BatchVariantOption) {
    const prodName = v.product?.name || '';
    const varName = v.name && v.name !== prodName ? ` — ${v.name}` : '';
    const bn = v.product?.name_bn ? ` (${v.product.name_bn})` : '';
    return `${prodName}${varName}${bn} · ${v.sku}`;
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
    const [variantQuery, setVariantQuery] = useState('');
    const selectedVariant = variants.find((v) => String(v.id) === data.variant_id);

    const filteredVariants = useMemo(() => {
        const q = variantQuery.trim().toLowerCase();
        if (!q) return variants;
        return variants.filter(
            (v) =>
                v.sku.toLowerCase().includes(q) ||
                (v.product?.name ?? '').toLowerCase().includes(q) ||
                (v.product?.name_bn ?? '').toLowerCase().includes(q) ||
                (v.name ?? '').toLowerCase().includes(q),
        );
    }, [variants, variantQuery]);

    const shelfLife = useMemo(() => {
        if (!data.expiry_date) {
            return { label: 'Unknown Expiry', color: 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300', remainingDays: null, totalDays: null };
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const exp = new Date(`${data.expiry_date}T00:00:00`);
        const remainingDays = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const totalDays = data.manufacturing_date
            ? Math.round((exp.getTime() - new Date(`${data.manufacturing_date}T00:00:00`).getTime()) / (1000 * 60 * 60 * 24))
            : null;

        if (remainingDays < 0) {
            return { label: 'Expired', color: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300', remainingDays, totalDays };
        }
        if (remainingDays <= 7) {
            return { label: remainingDays === 0 ? 'Expiring Today' : 'Critical', color: 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300', remainingDays, totalDays };
        }
        if (remainingDays <= 30) {
            return { label: 'Near Expiry', color: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300', remainingDays, totalDays };
        }
        if (remainingDays <= 90) {
            return { label: 'Early Warning', color: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300', remainingDays, totalDays };
        }
        return { label: 'Safe Shelf Life', color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', remainingDays, totalDays };
    }, [data.manufacturing_date, data.expiry_date]);

    const dateOrderError =
        data.manufacturing_date && data.expiry_date && data.manufacturing_date > data.expiry_date
            ? 'Manufacturing date cannot be later than expiry date.'
            : null;

    const canSubmit = !processing && !dateOrderError && (isEdit || Boolean(data.variant_id));

    return (
        <form onSubmit={onSubmit} className="erp-animate-in flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
            <PageHeader
                title={isEdit ? `Edit ${batchCode}` : 'Register Batch'}
                description={
                    isEdit
                        ? 'Update lot metadata, manufacturing date, and expiry date.'
                        : 'Register batch metadata for an inventory-bearing variant (does not create physical stock).'
                }
                icon={Layers}
                accent="violet"
                meta={
                    <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="font-mono text-xs">{batchCode}</Badge>
                        <Badge variant="outline" className="text-xs">Metadata Only</Badge>
                    </div>
                }
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard title="Batch Identity & Dates" description="Select product variant and enter lot & shelf-life dates." icon={CalendarClock} accent="violet">
                        <div className="grid gap-4 sm:grid-cols-2">
                            {isEdit ? (
                                <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs">Product Variant</Label>
                                    <Input value={readOnlyVariantLabel || ''} disabled className="bg-muted/40" />
                                </div>
                            ) : (
                                <div className="space-y-2 sm:col-span-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <Label className="text-xs">Product Variant *</Label>
                                        <div className="relative w-64">
                                            <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input
                                                className="h-7 pl-8 text-xs"
                                                placeholder="Search English, Bangla, SKU..."
                                                value={variantQuery}
                                                onChange={(e) => setVariantQuery(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <Select value={data.variant_id || ''} onValueChange={(v) => setData('variant_id', v)}>
                                        <SelectTrigger><SelectValue placeholder="Select a product variant..." /></SelectTrigger>
                                        <SelectContent>
                                            {filteredVariants.map((v) => (
                                                <SelectItem key={v.id} value={String(v.id)}>
                                                    {formatVariantOption(v)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.variant_id} />
                                </div>
                            )}

                            {selectedVariant && (
                                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/5 p-3 text-xs sm:col-span-2">
                                    <span>Base Unit: <strong>{selectedVariant.base_unit?.short_name || 'pcs'}</strong></span>
                                    <span>·</span>
                                    <Badge variant="outline" className="text-[11px]">
                                        Batch Tracking: {selectedVariant.track_batches ? 'Enabled' : 'Optional'}
                                    </Badge>
                                    <Badge variant="outline" className="text-[11px]">
                                        Expiry Tracking: {selectedVariant.track_expiry ? 'Required' : 'Optional'}
                                    </Badge>
                                    <span className="ml-auto text-muted-foreground">
                                        Existing Batches: <strong>{selectedVariant.existing_batches_count ?? 0}</strong>
                                    </span>
                                </div>
                            )}

                            <div className="space-y-1 sm:col-span-2">
                                <Label className="text-xs">Manufacturer Batch / Lot Number</Label>
                                <Input
                                    value={data.manufacturer_batch_number}
                                    onChange={(e) => setData('manufacturer_batch_number', e.target.value)}
                                    placeholder="e.g. MFG-LOT-2026-01 (leave blank for internal batch only)"
                                />
                                <InputError message={errors.manufacturer_batch_number} />
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs">Manufacturing Date</Label>
                                <Input
                                    type="date"
                                    value={data.manufacturing_date}
                                    onChange={(e) => setData('manufacturing_date', e.target.value)}
                                />
                                <InputError message={errors.manufacturing_date} />
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs">
                                    Expiry Date {selectedVariant?.track_expiry ? '*' : '(Optional)'}
                                </Label>
                                <Input
                                    type="date"
                                    value={data.expiry_date}
                                    onChange={(e) => setData('expiry_date', e.target.value)}
                                    required={Boolean(selectedVariant?.track_expiry)}
                                />
                                {dateOrderError && <p className="text-xs text-destructive">{dateOrderError}</p>}
                                <InputError message={errors.expiry_date} />
                            </div>

                            <div className="space-y-1 sm:col-span-2">
                                <Label className="text-xs">Storage & Quality Notes</Label>
                                <Input
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                    placeholder="Storage condition, supplier provenance, or handling notes..."
                                />
                                <InputError message={errors.notes} />
                            </div>
                        </div>
                    </ErpSectionCard>
                </div>

                <aside className="lg:col-span-4">
                    <div className="lg:sticky lg:top-6">
                        <ErpSectionCard title="Live Batch Preview" description="Metadata & shelf-life summary" icon={Layers} accent="indigo">
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Internal Code</span>
                                    <span className="font-mono font-semibold">{batchCode}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <span className="text-muted-foreground">Product</span>
                                    <span className="text-right font-medium">{selectedVariant?.product?.name || readOnlyVariantLabel || 'Not selected'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Mfg Lot #</span>
                                    <span className="font-mono">{data.manufacturer_batch_number || 'Internal Only'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Mfg Date</span>
                                    <span>{data.manufacturing_date || 'Not Recorded'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Expiry Date</span>
                                    <span className="font-medium">{data.expiry_date || 'Not Recorded'}</span>
                                </div>
                                {shelfLife.totalDays !== null && shelfLife.totalDays >= 0 && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Total Shelf Life</span>
                                        <span className="font-mono">{shelfLife.totalDays} days</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between border-t pt-3">
                                    <span className="text-muted-foreground">Classification</span>
                                    <Badge variant="outline" className={shelfLife.color}>
                                        {shelfLife.label}
                                        {shelfLife.remainingDays !== null ? ` (${shelfLife.remainingDays}d)` : ''}
                                    </Badge>
                                </div>
                                <div className="rounded-lg border bg-muted/30 p-2.5 text-xs">
                                    {dateOrderError ? (
                                        <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {dateOrderError}
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                            Physical stock enters via Purchases, Opening Stock, or Transfers.
                                        </span>
                                    )}
                                </div>
                            </div>
                        </ErpSectionCard>
                    </div>
                </aside>
            </div>

            <div className="sticky bottom-0 z-30 -mx-4 mt-auto border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">Registers batch identity only — zero stock or financial impact.</span>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" type="button" asChild>
                            <Link href={cancelHref}>
                                <ArrowLeft className="mr-1.5 h-4 w-4" /> Cancel
                            </Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={!canSubmit} className="bg-violet-600 text-white hover:bg-violet-700">
                            <Save className="mr-1.5 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
