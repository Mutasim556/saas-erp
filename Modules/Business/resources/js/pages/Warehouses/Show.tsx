import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';

interface WarehouseDetail {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    type: string;
    type_label: string;
    shop_id: number | null;
    shop_name: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    description: string | null;
    is_default: boolean;
    is_sellable: boolean;
    status: string;
    can_edit: boolean;
}

export default function WarehousesShow({ warehouse }: { warehouse: WarehouseDetail }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Warehouses', href: '/businesses/warehouses' },
        { title: warehouse.name, href: `/businesses/warehouses/${warehouse.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={warehouse.name} />

            <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{warehouse.name}</h1>
                        <p className="text-sm text-muted-foreground">
                            {warehouse.code} &middot; {warehouse.type_label}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{warehouse.status}</Badge>
                        {warehouse.is_default && <Badge className="bg-amber-500 text-white">Default</Badge>}
                        {warehouse.can_edit && (
                            <>
                                <Button asChild size="sm">
                                    <Link href={route('business.warehouses.edit', warehouse.id)}>Edit</Link>
                                </Button>
                                {warehouse.status === 'active' ? (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('business.warehouses.status', warehouse.id), { status: 'inactive' })
                                        }
                                    >
                                        Deactivate
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('business.warehouses.status', warehouse.id), { status: 'active' })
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
                        <CardTitle>Warehouse Details</CardTitle>
                        <CardDescription>Ownership, sellability, and contact details.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">Ownership</dt>
                                <dd className="font-medium">
                                    {warehouse.shop_name ? `Shop: ${warehouse.shop_name}` : 'Independent Business Warehouse'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Sellable</dt>
                                <dd className="font-medium">{warehouse.is_sellable ? 'Yes' : 'No'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Phone</dt>
                                <dd className="font-medium">{warehouse.phone || '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Email</dt>
                                <dd className="font-medium">{warehouse.email || '—'}</dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-xs text-muted-foreground">Address</dt>
                                <dd className="font-medium">{warehouse.address || '—'}</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
