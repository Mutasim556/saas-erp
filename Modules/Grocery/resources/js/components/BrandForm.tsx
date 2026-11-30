import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Link } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';
import { CATEGORY_COLORS, getCategoryColor } from '../lib/category-icons';

export interface BrandFormData {
    name: string;
    name_bn: string;
    code: string;
    manufacturer: string;
    country_code: string;
    website: string;
    color: string;
    description: string;
    sort_order: number | string;
    logo: File | null;
}

interface BrandFormProps {
    data: BrandFormData;
    setData: <K extends keyof BrandFormData>(key: K, value: BrandFormData[K]) => void;
    errors: Partial<Record<keyof BrandFormData, string>>;
    processing: boolean;
    submitLabel: string;
    cancelHref: string;
    isEdit?: boolean;
    onSubmit: FormEventHandler;
}

export function BrandForm({
    data,
    setData,
    errors,
    processing,
    submitLabel,
    cancelHref,
    isEdit = false,
    onSubmit,
}: BrandFormProps) {
    const previewColor = getCategoryColor(data.color);
    const initials = (data.name || 'BR').slice(0, 2).toUpperCase();

    return (
        <form onSubmit={onSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Brand Information</CardTitle>
                        <CardDescription>English &amp; Bangla names, code, and manufacturer details.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Brand Name *</Label>
                                <Input
                                    id="name"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Radhuni"
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="name_bn">Bangla Name (optional)</Label>
                                <Input
                                    id="name_bn"
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                    placeholder="যেমন: রাঁধুনী"
                                />
                                <InputError message={errors.name_bn} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="code">Brand Code {isEdit ? '*' : '(optional)'}</Label>
                                <Input
                                    id="code"
                                    required={isEdit}
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value)}
                                    placeholder="Auto-generated (BRD-0001)"
                                />
                                <InputError message={errors.code} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="manufacturer">Manufacturer (optional)</Label>
                                <Input
                                    id="manufacturer"
                                    value={data.manufacturer}
                                    onChange={(e) => setData('manufacturer', e.target.value)}
                                />
                                <InputError message={errors.manufacturer} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="country_code">Country (2-letter)</Label>
                                <Input
                                    id="country_code"
                                    maxLength={2}
                                    value={data.country_code}
                                    onChange={(e) => setData('country_code', e.target.value.toUpperCase())}
                                    placeholder="BD"
                                />
                                <InputError message={errors.country_code} />
                            </div>
                            <div className="grid gap-2 sm:col-span-2">
                                <Label htmlFor="website">Website (optional)</Label>
                                <Input
                                    id="website"
                                    type="url"
                                    value={data.website}
                                    onChange={(e) => setData('website', e.target.value)}
                                    placeholder="https://example.com"
                                />
                                <InputError message={errors.website} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="sort_order">Sort Order</Label>
                                <Input
                                    id="sort_order"
                                    type="number"
                                    min={0}
                                    value={data.sort_order}
                                    onChange={(e) => setData('sort_order', e.target.value)}
                                />
                                <InputError message={errors.sort_order} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="logo">Brand Logo (optional, max 2MB)</Label>
                                <Input
                                    id="logo"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => setData('logo', e.target.files?.[0] ?? null)}
                                />
                                <InputError message={errors.logo} />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="description">Description (optional)</Label>
                            <Input
                                id="description"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                            />
                            <InputError message={errors.description} />
                        </div>

                        <div className="space-y-2">
                            <Label>Accent Color</Label>
                            <div className="flex flex-wrap gap-2">
                                {Object.entries(CATEGORY_COLORS).map(([key, cfg]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setData('color', key)}
                                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all ${
                                            data.color === key
                                                ? 'border-foreground font-medium'
                                                : 'border-border text-muted-foreground hover:border-foreground/40'
                                        }`}
                                    >
                                        <span className={`size-2.5 rounded-full ${cfg.swatchClass}`} />
                                        <span>{cfg.label}</span>
                                    </button>
                                ))}
                            </div>
                            <InputError message={errors.color} />
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="space-y-4">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Live Preview</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-start gap-3 rounded-lg border border-border/70 p-4">
                            <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${previewColor.iconClass}`}>
                                {initials}
                            </div>
                            <div className="min-w-0 space-y-1">
                                <p className="truncate font-medium">{data.name || 'Brand Name'}</p>
                                {data.name_bn && <p className="truncate text-xs text-muted-foreground">{data.name_bn}</p>}
                                <Badge variant="outline" className="text-[10px]">
                                    {data.code || 'BRD-0001'}
                                </Badge>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <div className="flex flex-col gap-2">
                    <Button type="submit" disabled={processing} className="w-full gap-2">
                        {processing && <LoaderCircle className="size-4 animate-spin" />}
                        {submitLabel}
                    </Button>
                    <Button type="button" variant="outline" asChild className="w-full">
                        <Link href={cancelHref}>Cancel</Link>
                    </Button>
                </div>
            </div>
        </form>
    );
}
