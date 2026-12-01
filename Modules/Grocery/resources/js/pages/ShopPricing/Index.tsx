import { Head, Link, router } from '@inertiajs/react';
import { Store } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    shops: Array<{ id: number; name: string }>;
    selectedShopId: number;
    variants: {
        data: Array<{ id: number; name: string; sku: string | null; base_unit?: { short_name: string } }>;
    };
    overrides: Record<number, Array<{ pricing_channel: string; pricing_mode: string; manual_price: string | null }>>;
    filters: { search: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Shop Pricing', href: '/grocery/shop-pricing' },
];

export default function ShopPricingIndex({ shops, selectedShopId, variants, overrides, filters }: Props) {
    const [search, setSearch] = useState(filters.search);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Shop Pricing" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
                            <Store className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">Shop-Specific Pricing</h1>
                            <p className="text-sm text-muted-foreground">
                                Inherit business prices or configure shop-level overrides and adjustments.
                            </p>
                        </div>
                    </div>

                    <Button variant="outline" size="sm" asChild>
                        <Link href="/grocery/shop-pricing/comparison">Price Comparison</Link>
                    </Button>
                </div>

                <Card>
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="w-full sm:max-w-xs">
                            <Select
                                value={String(selectedShopId)}
                                onValueChange={(v) =>
                                    router.get('/grocery/shop-pricing', { shop_id: v, search }, { preserveState: true, replace: true })
                                }
                            >
                                <SelectTrigger><SelectValue placeholder="Select shop" /></SelectTrigger>
                                <SelectContent>
                                    {shops.map((s) => (
                                        <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                router.get('/grocery/shop-pricing', { shop_id: selectedShopId, search }, { preserveState: true, replace: true });
                            }}
                            className="flex-1 sm:max-w-sm"
                        >
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search variants or SKUs..."
                            />
                        </form>
                    </CardContent>
                </Card>

                <Card className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-medium">Variant</th>
                                <th className="px-4 py-3 font-medium">SKU</th>
                                <th className="px-4 py-3 font-medium">Base Unit</th>
                                <th className="px-4 py-3 font-medium">Shop Mode</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {variants.data.map((v) => {
                                const ov = overrides[v.id]?.[0];
                                return (
                                    <tr key={v.id}>
                                        <td className="px-4 py-3 font-medium">{v.name}</td>
                                        <td className="px-4 py-3 font-mono text-xs">{v.sku ?? '—'}</td>
                                        <td className="px-4 py-3">{v.base_unit?.short_name ?? '—'}</td>
                                        <td className="px-4 py-3">
                                            <Badge variant={ov ? 'default' : 'outline'}>
                                                {ov ? ov.pricing_mode : 'Inherit Business Price'}
                                            </Badge>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </Card>
            </div>
        </AppLayout>
    );
}
