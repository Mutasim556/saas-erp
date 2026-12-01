import { Head } from '@inertiajs/react';
import { Card } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    shops: Array<{ id: number; name: string }>;
    variants: {
        data: Array<{ id: number; name: string; sku: string | null; base_unit?: { short_name: string } }>;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Shop Pricing', href: '/grocery/shop-pricing' },
    { title: 'Price Comparison', href: '/grocery/shop-pricing/comparison' },
];

export default function ShopPriceComparison({ shops, variants }: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Shop Price Comparison" />

            <div className="space-y-6 p-4 sm:p-6">
                <div>
                    <h1 className="text-xl font-semibold sm:text-2xl">Shop Price Comparison</h1>
                    <p className="text-sm text-muted-foreground">
                        Compare effective retail and wholesale prices across your business shops.
                    </p>
                </div>

                <Card className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-medium">Variant</th>
                                <th className="px-4 py-3 font-medium">SKU</th>
                                {shops.map((s) => (
                                    <th key={s.id} className="px-4 py-3 font-medium">{s.name}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {variants.data.map((v) => (
                                <tr key={v.id}>
                                    <td className="px-4 py-3 font-medium">{v.name}</td>
                                    <td className="px-4 py-3 font-mono text-xs">{v.sku ?? '—'}</td>
                                    {shops.map((s) => (
                                        <td key={s.id} className="px-4 py-3 text-xs text-muted-foreground">
                                            Inherited
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            </div>
        </AppLayout>
    );
}
