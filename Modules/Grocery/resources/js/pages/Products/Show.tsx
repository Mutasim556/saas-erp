import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Edit, Package } from 'lucide-react';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    product: {
        id: number;
        name: string;
        name_bn: string | null;
        code: string;
        product_type: string;
        track_batches: boolean;
        track_expiry: boolean;
        image: string | null;
        description: string | null;
        status: string;
        net_content_quantity: string | null;
        category?: { name: string };
        subcategory?: { name: string } | null;
        brand?: { name: string } | null;
        base_unit?: { name: string; short_name: string };
        net_content_unit?: { name: string; short_name: string } | null;
        product_units?: Array<{
            id: number;
            numerator: string;
            denominator: string;
            is_purchase_unit: boolean;
            is_sales_unit: boolean;
            unit?: { name: string; short_name: string };
        }>;
    };
    can: { update: boolean };
}

export default function ShowProduct({ product, can }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Products', href: '/grocery/products' },
        { title: product.name, href: `/grocery/products/${product.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={product.name} />

            <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        {product.image ? (
                            <img
                                src={`/storage/${product.image}`}
                                alt={product.name}
                                className="h-14 w-14 rounded-xl border object-cover"
                            />
                        ) : (
                            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                                <Package className="h-7 w-7" />
                            </div>
                        )}
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl font-semibold sm:text-2xl">{product.name}</h1>
                                <Badge variant="secondary" className="font-mono">{product.code}</Badge>
                                <Badge variant="outline" className="capitalize">{product.product_type}</Badge>
                            </div>
                            {product.name_bn && (
                                <p className="text-sm text-muted-foreground">{product.name_bn}</p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <StatusSwitch
                            status={product.status}
                            url={`/grocery/products/${product.id}/status`}
                            disabled={!can.update}
                            label={product.name}
                        />
                        {can.update && (
                            <Button size="sm" asChild>
                                <Link href={`/grocery/products/${product.id}/edit`}>
                                    <Edit className="mr-1.5 h-4 w-4" />
                                    Edit
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/products">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Classification</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Category</span>
                                <span className="font-medium">{product.category?.name ?? '—'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Subcategory</span>
                                <span className="font-medium">{product.subcategory?.name ?? '—'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Brand</span>
                                <span className="font-medium">{product.brand?.name ?? 'None'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Pricing</span>
                                <Badge variant="outline">Pricing Not Configured</Badge>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Units & Tracking</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Base Unit</span>
                                <span className="font-medium">
                                    {product.base_unit?.name} ({product.base_unit?.short_name})
                                </span>
                            </div>
                            {product.net_content_quantity && product.net_content_unit && (
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Net Content</span>
                                    <span className="font-medium">
                                        {product.net_content_quantity} {product.net_content_unit.short_name}
                                    </span>
                                </div>
                            )}
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Batch Tracking</span>
                                <span className="font-medium">{product.track_batches ? 'Enabled' : 'Disabled'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Expiry Tracking</span>
                                <span className="font-medium">{product.track_expiry ? 'Enabled' : 'Disabled'}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {product.product_units && product.product_units.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Configured Purchase & Sales Units</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            {product.product_units.map((pu) => (
                                <div key={pu.id} className="flex items-center justify-between rounded-lg border px-3 py-2">
                                    <span className="font-medium">
                                        1 {pu.unit?.short_name} = {pu.numerator}
                                        {Number(pu.denominator) !== 1 ? `/${pu.denominator}` : ''}{' '}
                                        {product.base_unit?.short_name}
                                    </span>
                                    <div className="flex gap-1.5">
                                        {pu.is_purchase_unit && <Badge variant="secondary">Purchase</Badge>}
                                        {pu.is_sales_unit && <Badge variant="outline">Sales</Badge>}
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
