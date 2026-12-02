import { Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check, Package, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ProductConfigurationPreview, type UnitOption } from './ProductConfigurationPreview';
import { ProductTypeSelector, type ProductTypeValue } from './ProductTypeSelector';

export interface ProductUnitRow {
    unit_id: string;
    numerator: string;
    denominator: string;
    is_purchase_unit: boolean;
    is_sales_unit: boolean;
    is_default_purchase_unit: boolean;
    is_default_sales_unit: boolean;
}

export interface ProductFormData {
    name: string;
    name_bn: string;
    code: string;
    category_id: string;
    subcategory_id: string;
    brand_id: string;
    product_type: ProductTypeValue;
    base_unit_id: string;
    net_content_quantity: string;
    net_content_unit_id: string;
    track_batches: boolean;
    track_expiry: boolean;
    image: File | null;
    remove_image: boolean;
    description: string;
    status: string;
    tax_profile_id?: string;
    tax_inclusion_override?: string;
    product_units: ProductUnitRow[];
}

interface CategoryOption {
    id: number;
    parent_id?: number | null;
    name: string;
    name_bn?: string | null;
}

interface BrandOption {
    id: number;
    name: string;
}

interface ProductFormProps {
    data: ProductFormData;
    setData: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    categories: CategoryOption[];
    subcategories: CategoryOption[];
    brands: BrandOption[];
    units: UnitOption[];
    taxProfiles?: Array<{ id: number; code: string; name: string; classification: string; price_inclusion_mode: string }>;
    existingImageUrl?: string | null;
    onSubmit: (e: React.FormEvent) => void;
    submitLabel: string;
    cancelHref: string;
}

const STEPS = [
    'Basic Info',
    'Units & Packaging',
    'Inventory Tracking',
    'Image & Details',
    'Review & Save',
];

export function ProductForm({
    data,
    setData,
    errors,
    processing,
    categories,
    subcategories,
    brands,
    units,
    taxProfiles = [],
    existingImageUrl,
    onSubmit,
    submitLabel,
    cancelHref,
}: ProductFormProps) {
    const [step, setStep] = useState(0);

    const filteredSubcategories = subcategories.filter(
        (s) => String(s.parent_id) === data.category_id
    );

    const handleCategoryChange = (val: string) => {
        setData('category_id', val);
        setData('subcategory_id', '');
    };

    const addUnitRow = () => {
        setData('product_units', [
            ...data.product_units,
            {
                unit_id: '',
                numerator: '1',
                denominator: '1',
                is_purchase_unit: true,
                is_sales_unit: false,
                is_default_purchase_unit: false,
                is_default_sales_unit: false,
            },
        ]);
    };

    const updateUnitRow = (index: number, patch: Partial<ProductUnitRow>) => {
        const next = data.product_units.map((row, idx) =>
            idx === index ? { ...row, ...patch } : row
        );
        setData('product_units', next);
    };

    const removeUnitRow = (index: number) => {
        setData(
            'product_units',
            data.product_units.filter((_, idx) => idx !== index)
        );
    };

    const selectedCategory = categories.find((c) => String(c.id) === data.category_id);
    const selectedBrand = brands.find((b) => String(b.id) === data.brand_id);
    const selectedBaseUnit = units.find((u) => String(u.id) === data.base_unit_id);

    return (
        <form onSubmit={onSubmit} className="space-y-6">
            {/* Stepper */}
            <div className="flex flex-wrap gap-2">
                {STEPS.map((label, idx) => (
                    <button
                        key={label}
                        type="button"
                        onClick={() => setStep(idx)}
                        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                            step === idx
                                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : idx < step
                                  ? 'border-emerald-500/30 bg-card text-foreground'
                                  : 'border-border bg-card text-muted-foreground'
                        }`}
                    >
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">
                            {idx < step ? <Check className="h-3 w-3 text-emerald-600" /> : idx + 1}
                        </span>
                        {label}
                    </button>
                ))}
            </div>

            {/* Step 1: Basic Info */}
            {step === 0 && (
                <div className="space-y-6">
                    <ProductTypeSelector
                        value={data.product_type}
                        onChange={(val) => {
                            setData('product_type', val);
                            setData('base_unit_id', '');
                        }}
                    />

                    <Card>
                        <CardHeader>
                            <CardTitle>Basic Product Information</CardTitle>
                            <CardDescription>
                                Name, category hierarchy, optional brand, and internal product code.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label>Product Name (English) *</Label>
                                <Input
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Miniket Rice"
                                    required
                                />
                                {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Product Name (Bangla)</Label>
                                <Input
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                    placeholder="e.g. মিনিকেট চাল"
                                />
                                {errors.name_bn && <p className="text-xs text-destructive">{errors.name_bn}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Category *</Label>
                                <Select value={data.category_id} onValueChange={handleCategoryChange}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {categories.map((c) => (
                                            <SelectItem key={c.id} value={String(c.id)}>
                                                {c.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.category_id && <p className="text-xs text-destructive">{errors.category_id}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Subcategory (Optional)</Label>
                                <Select
                                    value={data.subcategory_id || 'none'}
                                    onValueChange={(v) => setData('subcategory_id', v === 'none' ? '' : v)}
                                    disabled={!data.category_id || filteredSubcategories.length === 0}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select subcategory" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">None</SelectItem>
                                        {filteredSubcategories.map((s) => (
                                            <SelectItem key={s.id} value={String(s.id)}>
                                                {s.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.subcategory_id && <p className="text-xs text-destructive">{errors.subcategory_id}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Brand (Optional)</Label>
                                <Select
                                    value={data.brand_id || 'none'}
                                    onValueChange={(v) => setData('brand_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select brand" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">None</SelectItem>
                                        {brands.map((b) => (
                                            <SelectItem key={b.id} value={String(b.id)}>
                                                {b.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.brand_id && <p className="text-xs text-destructive">{errors.brand_id}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label>Product Code (Optional)</Label>
                                <Input
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value)}
                                    placeholder="Auto-generated if blank (e.g. PRD-0001)"
                                />
                                {errors.code && <p className="text-xs text-destructive">{errors.code}</p>}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Step 2: Units & Packaging */}
            {step === 1 && (
                <div className="space-y-6">
                    <ProductConfigurationPreview
                        productType={data.product_type}
                        units={units}
                        baseUnitId={data.base_unit_id}
                        onBaseUnitChange={(id) => setData('base_unit_id', id)}
                        netContentQuantity={data.net_content_quantity}
                        onNetContentQuantityChange={(v) => setData('net_content_quantity', v)}
                        netContentUnitId={data.net_content_unit_id}
                        onNetContentUnitChange={(id) => setData('net_content_unit_id', id)}
                    />
                    {errors.base_unit_id && <p className="text-xs text-destructive">{errors.base_unit_id}</p>}

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-base">Additional Purchase & Sales Units</CardTitle>
                                <CardDescription>
                                    Configure product-specific packaging ratios (e.g. 1 sack = 50 kg, 1 carton = 12 bottles).
                                </CardDescription>
                            </div>
                            <Button type="button" variant="outline" size="sm" onClick={addUnitRow}>
                                <Plus className="mr-1.5 h-4 w-4" />
                                Add Unit
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {data.product_units.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    Base unit is automatically enabled for both purchase and sales. Add extra units here if needed.
                                </p>
                            ) : (
                                data.product_units.map((row, idx) => (
                                    <div key={idx} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-12 sm:items-end">
                                        <div className="space-y-1 sm:col-span-3">
                                            <Label className="text-xs">Unit</Label>
                                            <Select
                                                value={row.unit_id}
                                                onValueChange={(v) => updateUnitRow(idx, { unit_id: v })}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Unit" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {units.map((u) => (
                                                        <SelectItem key={u.id} value={String(u.id)}>
                                                            {u.name} ({u.short_name})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1 sm:col-span-2">
                                            <Label className="text-xs">Numerator</Label>
                                            <Input
                                                value={row.numerator}
                                                onChange={(e) => updateUnitRow(idx, { numerator: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1 sm:col-span-2">
                                            <Label className="text-xs">Denominator</Label>
                                            <Input
                                                value={row.denominator}
                                                onChange={(e) => updateUnitRow(idx, { denominator: e.target.value })}
                                            />
                                        </div>
                                        <div className="flex items-center gap-3 sm:col-span-4">
                                            <label className="flex items-center gap-1.5 text-xs">
                                                <input
                                                    type="checkbox"
                                                    checked={row.is_purchase_unit}
                                                    onChange={(e) => updateUnitRow(idx, { is_purchase_unit: e.target.checked })}
                                                />
                                                Purchase
                                            </label>
                                            <label className="flex items-center gap-1.5 text-xs">
                                                <input
                                                    type="checkbox"
                                                    checked={row.is_sales_unit}
                                                    onChange={(e) => updateUnitRow(idx, { is_sales_unit: e.target.checked })}
                                                />
                                                Sales
                                            </label>
                                        </div>
                                        <div className="flex justify-end sm:col-span-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-destructive"
                                                onClick={() => removeUnitRow(idx)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Step 3: Inventory Tracking */}
            {step === 2 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Inventory Tracking Preferences</CardTitle>
                        <CardDescription>
                            Configure batch and expiry tracking behavior for future stock movements.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <label className="flex items-center justify-between rounded-xl border p-4">
                            <div>
                                <div className="text-sm font-medium">Track Batches</div>
                                <div className="text-xs text-muted-foreground">
                                    Separate stock by purchase batch for cost and lot traceability.
                                </div>
                            </div>
                            <input
                                type="checkbox"
                                className="h-4 w-4"
                                checked={data.track_batches}
                                onChange={(e) => setData('track_batches', e.target.checked)}
                            />
                        </label>

                        <label className="flex items-center justify-between rounded-xl border p-4">
                            <div>
                                <div className="text-sm font-medium">Track Expiry Dates</div>
                                <div className="text-xs text-muted-foreground">
                                    Automatically enables batch tracking for expiry date management.
                                </div>
                            </div>
                            <input
                                type="checkbox"
                                className="h-4 w-4"
                                checked={data.track_expiry}
                                onChange={(e) => {
                                    setData('track_expiry', e.target.checked);
                                    if (e.target.checked) setData('track_batches', true);
                                }}
                            />
                        </label>

                        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Tax &amp; VAT Profile</Label>
                                <select
                                    value={data.tax_profile_id ?? ''}
                                    onChange={(e) => setData('tax_profile_id', e.target.value)}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="">Inherit Category / Business Default</option>
                                    {taxProfiles.map((tp) => (
                                        <option key={tp.id} value={tp.id}>
                                            {tp.code} — {tp.name} ({tp.classification})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tax Inclusion Mode</Label>
                                <select
                                    value={data.tax_inclusion_override ?? 'inherit'}
                                    onChange={(e) => setData('tax_inclusion_override', e.target.value)}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="inherit">Inherit Profile / Default</option>
                                    <option value="exclusive">Tax Exclusive</option>
                                    <option value="inclusive">Tax Inclusive</option>
                                </select>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Step 4: Image & Details */}
            {step === 3 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Image & Description</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>Product Image (JPG, PNG, WEBP, max 2MB)</Label>
                            <Input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) => setData('image', e.target.files?.[0] ?? null)}
                            />
                            {existingImageUrl && (
                                <div className="flex items-center gap-3 pt-2">
                                    <img
                                        src={existingImageUrl}
                                        alt={data.name}
                                        className="h-16 w-16 rounded-lg border object-cover"
                                    />
                                    <label className="flex items-center gap-1.5 text-xs text-destructive">
                                        <input
                                            type="checkbox"
                                            checked={data.remove_image}
                                            onChange={(e) => setData('remove_image', e.target.checked)}
                                        />
                                        Remove existing image
                                    </label>
                                </div>
                            )}
                            {errors.image && <p className="text-xs text-destructive">{errors.image}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label>Description</Label>
                            <textarea
                                rows={3}
                                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder="Optional product notes..."
                            />
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Step 5: Review & Save */}
            {step === 4 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Package className="h-5 w-5 text-emerald-600" />
                            Review Product Configuration
                        </CardTitle>
                        <CardDescription>
                            Pricing and opening stock are intentionally not required here; purchase costs are recorded per purchase transaction.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Name</span>
                            <span className="font-medium">{data.name || '—'} {data.name_bn ? `(${data.name_bn})` : ''}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Product Type</span>
                            <Badge variant="outline" className="capitalize">{data.product_type}</Badge>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Category</span>
                            <span className="font-medium">{selectedCategory?.name ?? '—'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Brand</span>
                            <span className="font-medium">{selectedBrand?.name ?? 'None'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Base Inventory Unit</span>
                            <span className="font-medium">
                                {selectedBaseUnit ? `${selectedBaseUnit.name} (${selectedBaseUnit.short_name})` : '—'}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Tracking</span>
                            <span className="font-medium">
                                {data.track_expiry ? 'Batch + Expiry' : data.track_batches ? 'Batch Only' : 'Standard'}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between">
                <Button type="button" variant="outline" asChild>
                    <Link href={cancelHref}>Cancel</Link>
                </Button>

                <div className="flex items-center gap-2">
                    {step > 0 && (
                        <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
                            <ArrowLeft className="mr-1.5 h-4 w-4" />
                            Previous
                        </Button>
                    )}
                    {step < STEPS.length - 1 ? (
                        <Button type="button" onClick={() => setStep(step + 1)}>
                            Next
                            <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                    ) : (
                        <Button type="submit" disabled={processing}>
                            <Save className="mr-1.5 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    )}
                </div>
            </div>
        </form>
    );
}
