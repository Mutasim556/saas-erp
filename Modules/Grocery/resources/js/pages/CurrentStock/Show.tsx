import { Head, Link } from '@inertiajs/react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    variant: {
        id: number;
        name: string;
        sku: string;
        product_name: string;
        product_name_bn: string;
        base_unit: string;
        track_batches: boolean;
        track_expiry: boolean;
    };
    locations: {
        warehouse_id: number;
        warehouse_name: string;
        warehouse_code: string;
        shop_name: string;
        quantity_on_hand: string;
        last_movement_at: string | null;
    }[];
    batches: {
        batch_id: number;
        batch_code: string;
        manufacturer_batch_number: string | null;
        warehouse_name: string;
        quantity_on_hand: string;
        batch_status: string;
        expiry_date: string | null;
        expiry_status: string;
        remaining_days: number | null;
        is_eligible_for_sale: boolean;
    }[];
}

export default function CurrentStockShow({ variant, locations, batches }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Current Stock', href: '/grocery/current-stock' },
        { title: variant.sku, href: `/grocery/current-stock/${variant.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Stock: ${variant.sku}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            {variant.product_name} — {variant.name}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            SKU: <span className="font-mono">{variant.sku}</span> · Base Unit: {variant.base_unit}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/current-stock">Back to Current Stock</Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href="/grocery/inventory/movements">View Movements</Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Location Breakdown</CardTitle>
                            <CardDescription>Physical stock by warehouse</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {locations.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    Not initialized in any warehouse yet.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {locations.map((loc) => (
                                        <div
                                            key={loc.warehouse_id}
                                            className="flex items-center justify-between rounded-lg border p-3"
                                        >
                                            <div>
                                                <div className="font-medium">{loc.warehouse_name}</div>
                                                <div className="text-xs text-muted-foreground">{loc.shop_name}</div>
                                            </div>
                                            <div className="font-semibold">
                                                {loc.quantity_on_hand} {variant.base_unit}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Batch Breakdown</CardTitle>
                            <CardDescription>Active and restricted batch stock</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {batches.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    No batch stock recorded for this variant.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {batches.map((b, i) => (
                                        <div key={i} className="flex items-center justify-between rounded-lg border p-3">
                                            <div>
                                                <Link
                                                    href={`/grocery/batches/${b.batch_id}`}
                                                    className="font-medium text-primary hover:underline"
                                                >
                                                    {b.batch_code}
                                                </Link>
                                                <div className="text-xs text-muted-foreground">
                                                    {b.warehouse_name} · {b.expiry_status}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-semibold">
                                                    {b.quantity_on_hand} {variant.base_unit}
                                                </div>
                                                <Badge variant={b.is_eligible_for_sale ? 'outline' : 'destructive'}>
                                                    {b.is_eligible_for_sale ? 'Eligible' : 'Restricted'}
                                                </Badge>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
