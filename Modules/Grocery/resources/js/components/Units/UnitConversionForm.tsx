import { Link } from '@inertiajs/react';
import { ArrowLeft, ArrowLeftRight, Calculator, Save } from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface UnitConversionOption {
    id: number;
    name: string;
    short_name: string;
    unit_type: string;
}

export interface UnitConversionFormData {
    [key: string]: any;
    from_unit_id?: string;
    to_unit_id?: string;
    numerator: string;
    denominator: string;
    description: string;
    status: string;
}

interface UnitConversionFormProps {
    data: UnitConversionFormData;
    setData: <K extends keyof UnitConversionFormData>(key: K, value: UnitConversionFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    units?: UnitConversionOption[];
    readOnlyPair?: { fromLabel: string; toLabel: string };
    isEdit?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
}

export function UnitConversionForm({
    data,
    setData,
    errors,
    processing,
    units = [],
    readOnlyPair,
    isEdit = false,
    cancelHref,
    submitLabel,
    onSubmit,
}: UnitConversionFormProps) {
    const selectedFrom = units.find((u) => String(u.id) === data.from_unit_id);
    const compatibleTargets = selectedFrom
        ? units.filter((u) => u.unit_type === selectedFrom.unit_type && u.id !== selectedFrom.id)
        : units;
    const selectedTo = compatibleTargets.find((u) => String(u.id) === data.to_unit_id);

    const num = Number(data.numerator) || 0;
    const den = Number(data.denominator) || 1;
    const factor = den > 0 ? num / den : 0;

    const fromShort = readOnlyPair?.fromLabel ?? selectedFrom?.short_name ?? 'From Unit';
    const toShort = readOnlyPair?.toLabel ?? selectedTo?.short_name ?? 'To Unit';

    return (
        <form onSubmit={onSubmit} className="erp-animate-in space-y-6 p-4 sm:p-6">
            <PageHeader
                title={isEdit ? `Edit Conversion: ${fromShort} → ${toShort}` : 'Create Custom Conversion'}
                description="Define an exact mathematical conversion ratio between two compatible units."
                icon={ArrowLeftRight}
                accent="emerald"
                actions={
                    <>
                        <Button type="button" variant="outline" size="sm" asChild>
                            <Link href={cancelHref}>
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Cancel
                            </Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={processing} className="bg-emerald-600 text-white hover:bg-emerald-700">
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    </>
                }
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard
                        title="Conversion Relationship & Exact Ratio"
                        description="Reverse conversions are calculated automatically without duplicate records."
                        icon={ArrowLeftRight}
                        accent="emerald"
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            {isEdit && readOnlyPair ? (
                                <>
                                    <div className="space-y-1.5">
                                        <Label>Source Unit (Immutable)</Label>
                                        <Input value={readOnlyPair.fromLabel} disabled className="h-[42px] bg-muted/40" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Target Unit (Immutable)</Label>
                                        <Input value={readOnlyPair.toLabel} disabled className="h-[42px] bg-muted/40" />
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="space-y-1.5">
                                        <Label>Source Unit *</Label>
                                        <Select
                                            value={data.from_unit_id ?? ''}
                                            onValueChange={(v) => {
                                                setData('from_unit_id', v);
                                                setData('to_unit_id', '');
                                            }}
                                        >
                                            <SelectTrigger className="h-[42px]">
                                                <SelectValue placeholder="Select source unit" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {units.map((u) => (
                                                    <SelectItem key={u.id} value={String(u.id)}>
                                                        {u.name} ({u.short_name}) — {u.unit_type}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <InputError message={errors.from_unit_id} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Target Unit *</Label>
                                        <Select
                                            value={data.to_unit_id ?? ''}
                                            onValueChange={(v) => setData('to_unit_id', v)}
                                            disabled={!data.from_unit_id}
                                        >
                                            <SelectTrigger className="h-[42px]">
                                                <SelectValue placeholder="Select compatible target" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {compatibleTargets.map((u) => (
                                                    <SelectItem key={u.id} value={String(u.id)}>
                                                        {u.name} ({u.short_name})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <InputError message={errors.to_unit_id} />
                                    </div>
                                </>
                            )}

                            <div className="space-y-1.5">
                                <Label>Numerator *</Label>
                                <Input
                                    type="number"
                                    step="any"
                                    min="0.000001"
                                    className="h-[42px]"
                                    value={data.numerator}
                                    onChange={(e) => setData('numerator', e.target.value)}
                                    required
                                />
                                <InputError message={errors.numerator} />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Denominator *</Label>
                                <Input
                                    type="number"
                                    step="any"
                                    min="0.000001"
                                    className="h-[42px]"
                                    value={data.denominator}
                                    onChange={(e) => setData('denominator', e.target.value)}
                                    required
                                />
                                <InputError message={errors.denominator} />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Status</Label>
                                <Select value={data.status} onValueChange={(v) => setData('status', v)}>
                                    <SelectTrigger className="h-[42px]">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.status} />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Description (Optional)</Label>
                                <Input
                                    className="h-[42px]"
                                    placeholder="e.g. 1 Mon = 40 Kilograms"
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                />
                                <InputError message={errors.description} />
                            </div>
                        </div>
                    </ErpSectionCard>
                </div>

                <aside className="lg:col-span-4">
                    <ErpSectionCard
                        title="Live Ratio Preview"
                        description="Calculated exact factor"
                        icon={Calculator}
                        accent="indigo"
                    >
                        <div className="space-y-3 text-sm">
                            <div className="rounded-xl border bg-muted/30 p-4 text-center">
                                <div className="text-xs text-muted-foreground">Conversion Formula</div>
                                <div className="mt-1 text-base font-bold text-foreground">
                                    1 {fromShort} = {factor > 0 ? factor.toFixed(4).replace(/\.?0+$/, '') : '—'} {toShort}
                                </div>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Status</span>
                                <Badge variant={data.status === 'active' ? 'default' : 'secondary'}>{data.status}</Badge>
                            </div>
                        </div>
                    </ErpSectionCard>
                </aside>
            </div>
        </form>
    );
}
