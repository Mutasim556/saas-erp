import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Barcode, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface VariantOption {
    id: number;
    name: string;
    sku: string | null;
    variant_units: Array<{
        id: number;
        unit?: { name: string; short_name: string };
    }>;
}

interface Props {
    variants: VariantOption[];
    symbologies: Array<{ value: string; label: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Barcode Management', href: '/grocery/barcodes' },
    { title: 'Add Barcode', href: '/grocery/barcodes/create' },
];

export default function CreateBarcode({ variants, symbologies }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        variant_id: '',
        variant_unit_id: '',
        source: 'internal',
        symbology: 'code128',
        barcode: '',
        is_primary: true,
        description: '',
    });

    const selectedVariant = variants.find((v) => String(v.id) === data.variant_id);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/barcodes');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Add Barcode" />

            <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                        <Barcode className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Add Barcode</h1>
                        <p className="text-sm text-muted-foreground">
                            Assign a manufacturer barcode or generate an internal Code 128 barcode for a variant unit.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Barcode Details</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label>Product Variant *</Label>
                                <Select
                                    value={data.variant_id}
                                    onValueChange={(v) => {
                                        setData('variant_id', v);
                                        setData('variant_unit_id', '');
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select variant" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {variants.map((v) => (
                                            <SelectItem key={v.id} value={String(v.id)}>
                                                {v.name} {v.sku ? `(${v.sku})` : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Transaction Unit *</Label>
                                <Select
                                    value={data.variant_unit_id}
                                    onValueChange={(v) => setData('variant_unit_id', v)}
                                    disabled={!selectedVariant}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(selectedVariant?.variant_units ?? []).map((vu) => (
                                            <SelectItem key={vu.id} value={String(vu.id)}>
                                                {vu.unit?.name} ({vu.unit?.short_name})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Source *</Label>
                                <Select value={data.source} onValueChange={(v) => setData('source', v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="internal">Internal (Auto-generated)</SelectItem>
                                        <SelectItem value="manufacturer">Manufacturer (Manual / Scanner)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Symbology *</Label>
                                <Select value={data.symbology} onValueChange={(v) => setData('symbology', v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {symbologies.map((s) => (
                                            <SelectItem key={s.value} value={s.value}>
                                                {s.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {data.source === 'manufacturer' && (
                                <div className="space-y-2 sm:col-span-2">
                                    <Label>Barcode Value *</Label>
                                    <Input
                                        value={data.barcode}
                                        onChange={(e) => setData('barcode', e.target.value)}
                                        placeholder="Scan or enter EAN-13, EAN-8, UPC-A, or Code 128"
                                        required
                                    />
                                    {errors.barcode && <p className="text-xs text-destructive">{errors.barcode}</p>}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <div className="flex justify-end gap-3">
                        <Button type="button" variant="outline" asChild>
                            <Link href="/grocery/barcodes">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Cancel
                            </Link>
                        </Button>
                        <Button type="submit" disabled={processing}>
                            <Save className="mr-1.5 h-4 w-4" />
                            {processing ? 'Saving...' : 'Save Barcode'}
                        </Button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
