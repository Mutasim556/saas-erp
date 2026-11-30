import { Link } from '@inertiajs/react';
import { ArrowLeft, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const UNIT_COLORS = [
    { value: 'emerald', label: 'Emerald' },
    { value: 'teal', label: 'Teal' },
    { value: 'cyan', label: 'Cyan' },
    { value: 'sky', label: 'Sky' },
    { value: 'blue', label: 'Blue' },
    { value: 'indigo', label: 'Indigo' },
    { value: 'violet', label: 'Violet' },
    { value: 'amber', label: 'Amber' },
    { value: 'orange', label: 'Orange' },
    { value: 'rose', label: 'Rose' },
    { value: 'slate', label: 'Slate' },
];

export interface UnitTypeOption {
    value: string;
    label: string;
    label_bn: string;
    default_allow_decimal: boolean;
    default_precision: number;
}

export interface UnitFormData {
    name: string;
    name_bn: string;
    short_name: string;
    short_name_bn: string;
    code: string;
    unit_type: string;
    allow_decimal: boolean;
    decimal_precision: number;
    is_base_unit: boolean;
    description: string;
    color: string;
    status: string;
    sort_order: number;
}

interface UnitFormProps {
    data: UnitFormData;
    setData: <K extends keyof UnitFormData>(key: K, value: UnitFormData[K]) => void;
    errors: Partial<Record<keyof UnitFormData, string>>;
    processing: boolean;
    unitTypes: UnitTypeOption[];
    onSubmit: (e: React.FormEvent) => void;
    submitLabel: string;
    cancelHref: string;
}

export function UnitForm({
    data,
    setData,
    errors,
    processing,
    unitTypes,
    onSubmit,
    submitLabel,
    cancelHref,
}: UnitFormProps) {
    const handleTypeChange = (value: string) => {
        setData('unit_type', value);
        const matched = unitTypes.find((t) => t.value === value);
        if (matched) {
            setData('allow_decimal', matched.default_allow_decimal);
            setData('decimal_precision', matched.default_precision);
        }
    };

    const handleAllowDecimalChange = (checked: boolean) => {
        setData('allow_decimal', checked);
        if (!checked) {
            setData('decimal_precision', 0);
        } else if (data.decimal_precision === 0) {
            setData('decimal_precision', 2);
        }
    };

    return (
        <form onSubmit={onSubmit} className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Unit Information</CardTitle>
                    <CardDescription>
                        Define the English and Bangla names, short symbol, and measurement type.
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="name">Unit Name (English) *</Label>
                        <Input
                            id="name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="e.g. Kilogram"
                            required
                        />
                        {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="name_bn">Unit Name (Bangla)</Label>
                        <Input
                            id="name_bn"
                            value={data.name_bn}
                            onChange={(e) => setData('name_bn', e.target.value)}
                            placeholder="e.g. কেজি"
                        />
                        {errors.name_bn && <p className="text-xs text-destructive">{errors.name_bn}</p>}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="short_name">Short Name / Symbol *</Label>
                        <Input
                            id="short_name"
                            value={data.short_name}
                            onChange={(e) => setData('short_name', e.target.value)}
                            placeholder="e.g. kg, pcs, L"
                            required
                        />
                        {errors.short_name && <p className="text-xs text-destructive">{errors.short_name}</p>}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="short_name_bn">Short Name (Bangla)</Label>
                        <Input
                            id="short_name_bn"
                            value={data.short_name_bn}
                            onChange={(e) => setData('short_name_bn', e.target.value)}
                            placeholder="e.g. কেজি, পিস"
                        />
                        {errors.short_name_bn && <p className="text-xs text-destructive">{errors.short_name_bn}</p>}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="unit_type">Unit Type *</Label>
                        <Select value={data.unit_type} onValueChange={handleTypeChange}>
                            <SelectTrigger id="unit_type">
                                <SelectValue placeholder="Select unit type" />
                            </SelectTrigger>
                            <SelectContent>
                                {unitTypes.map((type) => (
                                    <SelectItem key={type.value} value={type.value}>
                                        {type.label} ({type.label_bn})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {errors.unit_type && <p className="text-xs text-destructive">{errors.unit_type}</p>}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="code">Unit Code (Optional)</Label>
                        <Input
                            id="code"
                            value={data.code}
                            onChange={(e) => setData('code', e.target.value)}
                            placeholder="Auto-generated if blank (e.g. UNIT-001)"
                        />
                        {errors.code && <p className="text-xs text-destructive">{errors.code}</p>}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Decimal & Conversion Settings</CardTitle>
                    <CardDescription>
                        Configure fractional quantity support and base unit designation for future unit conversions.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                    <div className="flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-0.5">
                            <Label htmlFor="allow_decimal" className="text-sm font-medium">
                                Allow Decimal Quantities
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                Enable for loose weight or liquid items (e.g. 1.25 kg, 0.5 L). Disable for countable items.
                            </p>
                        </div>
                        <input
                            id="allow_decimal"
                            type="checkbox"
                            className="h-4 w-4 rounded border-input text-emerald-600 focus:ring-emerald-500"
                            checked={data.allow_decimal}
                            onChange={(e) => handleAllowDecimalChange(e.target.checked)}
                        />
                    </div>

                    {data.allow_decimal && (
                        <div className="space-y-2 sm:max-w-xs">
                            <Label htmlFor="decimal_precision">Decimal Precision (0–4)</Label>
                            <Select
                                value={String(data.decimal_precision)}
                                onValueChange={(v) => setData('decimal_precision', Number(v))}
                            >
                                <SelectTrigger id="decimal_precision">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1">1 decimal place (0.1)</SelectItem>
                                    <SelectItem value="2">2 decimal places (0.01)</SelectItem>
                                    <SelectItem value="3">3 decimal places (0.001)</SelectItem>
                                    <SelectItem value="4">4 decimal places (0.0001)</SelectItem>
                                </SelectContent>
                            </Select>
                            {errors.decimal_precision && (
                                <p className="text-xs text-destructive">{errors.decimal_precision}</p>
                            )}
                        </div>
                    )}

                    <div className="flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-0.5">
                            <Label htmlFor="is_base_unit" className="text-sm font-medium">
                                Base Unit
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                Mark as the primary reference unit for its type (e.g. kg for Weight, L for Volume).
                            </p>
                        </div>
                        <input
                            id="is_base_unit"
                            type="checkbox"
                            className="h-4 w-4 rounded border-input text-emerald-600 focus:ring-emerald-500"
                            checked={data.is_base_unit}
                            onChange={(e) => setData('is_base_unit', e.target.checked)}
                        />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="color">Badge Color</Label>
                            <Select value={data.color} onValueChange={(v) => setData('color', v)}>
                                <SelectTrigger id="color">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {UNIT_COLORS.map((c) => (
                                        <SelectItem key={c.value} value={c.value}>
                                            {c.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="sort_order">Sort Order</Label>
                            <Input
                                id="sort_order"
                                type="number"
                                min={0}
                                value={data.sort_order}
                                onChange={(e) => setData('sort_order', Number(e.target.value) || 0)}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="description">Description</Label>
                        <textarea
                            id="description"
                            rows={3}
                            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="Optional notes on how this unit is used..."
                        />
                        {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
                    </div>
                </CardContent>
            </Card>

            <div className="flex items-center justify-end gap-3">
                <Button type="button" variant="outline" asChild>
                    <Link href={cancelHref}>
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Cancel
                    </Link>
                </Button>
                <Button type="submit" disabled={processing}>
                    <Save className="mr-2 h-4 w-4" />
                    {processing ? 'Saving...' : submitLabel}
                </Button>
            </div>
        </form>
    );
}
