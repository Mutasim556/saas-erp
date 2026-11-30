import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { getCategoryColor } from '../../lib/category-icons';

interface BrandDetail {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    slug: string;
    manufacturer: string | null;
    country_code: string | null;
    website: string | null;
    logo_url: string | null;
    color: string;
    description: string | null;
    sort_order: number;
    status: string;
    can_edit: boolean;
}

export default function BrandsShow({ brand }: { brand: BrandDetail }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Brands', href: '/grocery/brands' },
        { title: brand.name, href: `/grocery/brands/${brand.id}` },
    ];

    const color = getCategoryColor(brand.color);

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title={brand.name} />

            <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${color.iconClass}`}>
                            {brand.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{brand.name}</h1>
                            {brand.name_bn && <p className="text-sm text-muted-foreground">{brand.name_bn}</p>}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{brand.status}</Badge>
                        {brand.can_edit && (
                            <>
                                <Button asChild size="sm">
                                    <Link href={route('grocery.brands.edit', brand.id)}>Edit</Link>
                                </Button>
                                {brand.status === 'active' ? (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('grocery.brands.status', brand.id), { status: 'inactive' })
                                        }
                                    >
                                        Deactivate
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('grocery.brands.status', brand.id), { status: 'active' })
                                        }
                                    >
                                        Activate
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Brand Details</CardTitle>
                        <CardDescription>Code, manufacturer, and metadata.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">Code</dt>
                                <dd className="font-medium">{brand.code}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Slug</dt>
                                <dd className="font-medium">{brand.slug}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Manufacturer</dt>
                                <dd className="font-medium">{brand.manufacturer || '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Country</dt>
                                <dd className="font-medium">{brand.country_code || '—'}</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </GroceryLayout>
    );
}
