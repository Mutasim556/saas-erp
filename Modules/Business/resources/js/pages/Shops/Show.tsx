import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';

interface ShopDetail {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    slug: string;
    type: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    division: string | null;
    district: string | null;
    upazila: string | null;
    postal_code: string | null;
    is_primary: boolean;
    status: string;
    opened_at: string | null;
    can_edit: boolean;
}

export default function ShopsShow({ shop }: { shop: ShopDetail }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Shops', href: '/businesses/shops' },
        { title: shop.name, href: `/businesses/shops/${shop.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={shop.name} />

            <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{shop.name}</h1>
                        <p className="text-sm text-muted-foreground">
                            {shop.code} &middot; {shop.type}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{shop.status}</Badge>
                        {shop.is_primary && <Badge className="bg-amber-500 text-white">Primary</Badge>}
                        {shop.can_edit && (
                            <>
                                <Button asChild size="sm">
                                    <Link href={route('business.shops.edit', shop.id)}>Edit Shop</Link>
                                </Button>
                                {shop.status === 'active' ? (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => router.patch(route('business.shops.status', shop.id), { status: 'inactive' })}
                                    >
                                        Deactivate
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => router.patch(route('business.shops.status', shop.id), { status: 'active' })}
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
                        <CardTitle>Shop Details</CardTitle>
                        <CardDescription>Contact and location information.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">Phone</dt>
                                <dd className="font-medium">{shop.phone || '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Email</dt>
                                <dd className="font-medium">{shop.email || '—'}</dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-xs text-muted-foreground">Address</dt>
                                <dd className="font-medium">{shop.address || '—'}</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
