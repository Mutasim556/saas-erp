import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Link } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';
import { CATEGORY_COLORS, CATEGORY_ICONS, getCategoryColor, getCategoryIcon } from '../lib/category-icons';

export interface CategoryFormData {
    name: string;
    name_bn: string;
    code: string;
    description: string;
    icon: string;
    color: string;
    sort_order: number | string;
    status?: string;
    image: File | null;
}

interface CategoryFormProps {
    data: CategoryFormData;
    setData: <K extends keyof CategoryFormData>(key: K, value: CategoryFormData[K]) => void;
    errors: Partial<Record<keyof CategoryFormData, string>>;
    processing: boolean;
    submitLabel: string;
    cancelHref: string;
    isEdit?: boolean;
    onSubmit: FormEventHandler;
}

export function CategoryForm({
    data,
    setData,
    errors,
    processing,
    submitLabel,
    cancelHref,
    isEdit = false,
    onSubmit,
}: CategoryFormProps) {
    const PreviewIcon = getCategoryIcon(data.icon);
    const previewColor = getCategoryColor(data.color);

    return (
        <form onSubmit={onSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Category Information</CardTitle>
                        <CardDescription>English &amp; Bangla names, code, and display order.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Category Name *</Label>
                                <Input
                                    id="name"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Rice and Grains"
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="name_bn">Bangla Name (optional)</Label>
                                <Input
                                    id="name_bn"
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                    placeholder="যেমন: চাল ও শস্য"
                                />
                                <InputError message={errors.name_bn} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="code">Category Code {isEdit ? '*' : '(optional)'}</Label>
                                <Input
                                    id="code"
                                    required={isEdit}
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value)}
                                    placeholder="Auto-generated (CAT-0001)"
                                />
                                <InputError message={errors.code} />
                            </div>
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

                        <div className="grid gap-2">
                            <Label htmlFor="image">Category Image (optional, max 2MB)</Label>
                            <Input
                                id="image"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={(e) => setData('image', e.target.files?.[0] ?? null)}
                            />
                            <InputError message={errors.image} />
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Icon &amp; Color Accent</CardTitle>
                        <CardDescription>Choose a visual icon and semantic color.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>Icon</Label>
                            <div className="grid grid-cols-7 gap-2">
                                {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setData('icon', key)}
                                        aria-label={key}
                                        className={`flex size-10 items-center justify-center rounded-lg border transition-all duration-150 motion-reduce:transition-none ${
                                            data.icon === key
                                                ? 'border-[var(--grocery-primary)] bg-[var(--grocery-primary)]/10 text-[var(--grocery-primary)]'
                                                : 'border-border hover:bg-muted'
                                        }`}
                                    >
                                        <Icon className="size-4" aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                            <InputError message={errors.icon} />
                        </div>

                        <div className="space-y-2">
                            <Label>Color</Label>
                            <div className="flex flex-wrap gap-2">
                                {Object.entries(CATEGORY_COLORS).map(([key, cfg]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setData('color', key)}
                                        aria-label={cfg.label}
                                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all duration-150 motion-reduce:transition-none ${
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

            {/* Live Preview */}
            <div className="space-y-4">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Live Preview</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-start gap-3 rounded-lg border border-border/70 p-4">
                            <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${previewColor.iconClass}`}>
                                <PreviewIcon className="size-5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <p className="truncate font-medium">{data.name || 'Category Name'}</p>
                                {data.name_bn && <p className="truncate text-xs text-muted-foreground">{data.name_bn}</p>}
                                <Badge variant="outline" className="text-[10px]">
                                    {data.code || 'CAT-0001'}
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
