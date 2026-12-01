import { Link } from '@inertiajs/react';
import { ArrowLeft, CalendarClock, Layers, Save } from 'lucide-react';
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
    track_expiry?: boolean;
    product?: { id: number; name: string } | null;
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
    const selectedVariant = variants.find((v) => String(v.id) === data.variant_id);

    return (
        <form onSubmit={onSubmit} className="erp-animate-in space-y-6 p-4 md:p-6">
            <PageHeader
                title={isEdit ? `Edit ${batchCode}` : 'Register Batch'}
                description={
                    isEdit
                        ? 'Update lot metadata, manufacturing date, and expiry date.'
                        : 'Register batch metadata for an inventory-bearing variant (does not create stock).'
                }
                icon={Layers}
                accent="violet"
                meta={
                    <Badge variant="secondary" className="font-mono text-xs">
                        {batchCode}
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
                        <Button type="submit" size="sm" disabled={processing} className="bg-violet-600 text-white hover:bg-violet-700">
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    </>
                }
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                    <ErpSectionCard
                        title="Batch & Expiry Metadata"
                        description="Lot tracking and shelf-life dates"
                        icon={CalendarClock}
                        accent="violet"
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Product Variant {isEdit ? '(Immutable)' : '*'}</Label>
                                {isEdit ? (
                                    <Input value={readOnlyVariantLabel ?? ''} disabled className="h-[42px] bg-muted/40" />
                                ) : (
                                    <Select value={data.variant_id ?? ''} onValueChange={(v) => setData('variant_id', v)}>
                                        <SelectTrigger className="h-[42px]">
                                            <SelectValue placeholder="Select variant" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {variants.map((v) => (
                                                <SelectItem key={v.id} value={String(v.id)}>
                                                    {v.product?.name ?? ''} — {v.name} ({v.sku})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                                <InputError message={errors.variant_id} />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Manufacturer Batch / Lot Number</Label>
                                <Input
                                    className="h-[42px]"
                                    placeholder="e.g. LOT-2026-A1"
                                    value={data.manufacturer_batch_number}
                                    onChange={(e) => setData('manufacturer_batch_number', e.target.value)}
                                />
                                <InputError message={errors.manufacturer_batch_number} />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Notes</Label>
                                <Input
                                    className="h-[42px]"
                                    placeholder="Optional storage or quality note"
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                />
                                <InputError message={errors.notes} />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Manufacturing Date</Label>
                                <Input
                                    type="date"
                                    className="h-[42px]"
                                    value={data.manufacturing_date}
                                    onChange={(e) => setData('manufacturing_date', e.target.value)}
                                />
                                <InputError message={errors.manufacturing_date} />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Expiry Date {selectedVariant?.track_expiry ? '*' : ''}</Label>
                                <Input
                                    type="date"
                                    className="h-[42px]"
                                    value={data.expiry_date}
                                    onChange={(e) => setData('expiry_date', e.target.value)}
                                />
                                <InputError message={errors.expiry_date} />
                            </div>
                        </div>
                    </ErpSectionCard>
                </div>

                <aside className="lg:col-span-4">
                    <ErpSectionCard
                        title="Batch Preview"
                        description="Live shelf-life summary"
                        icon={Layers}
                        accent="indigo"
                    >
                        <div className="space-y-2.5 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Batch Code</span>
                                <span className="font-mono font-semibold">{batchCode}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Lot #</span>
                                <span>{data.manufacturer_batch_number || '—'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Mfg Date</span>
                                <span>{data.manufacturing_date || '—'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Expiry Date</span>
                                <span>{data.expiry_date || '—'}</span>
                            </div>
                        </div>
                    </ErpSectionCard>
                </aside>
            </div>
        </form>
    );
}
