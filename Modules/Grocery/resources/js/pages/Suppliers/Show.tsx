import { Head, Link, useForm } from '@inertiajs/react';
import { Edit } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    supplier: any;
    variants: { id: number; name: string; sku: string; product?: { name: string } | null }[];
}

export default function SupplierShow({ supplier, variants }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Suppliers', href: '/grocery/suppliers' },
        { title: supplier.supplier_code, href: `/grocery/suppliers/${supplier.id}` },
    ];

    const { data, setData, post, processing } = useForm({
        variant_id: variants[0]?.id ? String(variants[0].id) : '',
    });

    const mapProduct = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/grocery/suppliers/${supplier.id}/products`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={supplier.name} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold tracking-tight">{supplier.name}</h1>
                            <Badge variant="outline">{supplier.status}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Code: {supplier.supplier_code} · Payment: {supplier.payment_terms_type}
                        </p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link href={`/grocery/suppliers/${supplier.id}/edit`}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Supplier
                        </Link>
                    </Button>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Supplied Products ({supplier.products?.length ?? 0})</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <form onSubmit={mapProduct} className="flex flex-col gap-3 sm:flex-row">
                            <Select value={data.variant_id} onValueChange={(v) => setData('variant_id', v)}>
                                <SelectTrigger className="flex-1">
                                    <SelectValue placeholder="Select variant to map" />
                                </SelectTrigger>
                                <SelectContent>
                                    {variants.map((v) => (
                                        <SelectItem key={v.id} value={String(v.id)}>
                                            {v.product?.name ?? ''} — {v.name} ({v.sku})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button type="submit" disabled={processing}>
                                Map Product
                            </Button>
                        </form>

                        <div className="space-y-2">
                            {(supplier.products ?? []).map((p: any) => (
                                <div key={p.id} className="flex items-center justify-between rounded-lg border p-3">
                                    <span>
                                        {p.variant?.product?.name ?? ''} — {p.variant?.name ?? ''} ({p.variant?.sku ?? ''})
                                    </span>
                                    <Badge variant="outline">{p.status}</Badge>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
