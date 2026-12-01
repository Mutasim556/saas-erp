import { Head, Link, router } from '@inertiajs/react';
import { Barcode, Check, Copy, Eye, Search, Settings, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface VariantSkuItem {
    id: number;
    product_id: number;
    code: string;
    sku: string | null;
    name: string;
    status: string;
    product?: {
        id: number;
        name: string;
        code: string;
        category?: { name: string };
        brand?: { name: string } | null;
    };
    base_unit?: { short_name: string };
}

interface Props {
    variants: {
        data: VariantSkuItem[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        from: number | null;
        to: number | null;
        total: number;
        last_page: number;
    };
    stats: {
        total: number;
        assigned: number;
        missing: number;
        coverage_percent: number;
    };
    filters: { search: string; coverage: string };
    can: { update: boolean };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'SKU Management', href: '/grocery/skus' },
];

export default function SkusIndex({ variants, stats, filters, can }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [copiedId, setCopiedId] = useState<number | null>(null);

    const applyFilters = (next: Partial<typeof filters>) => {
        router.get(
            '/grocery/skus',
            {
                search: next.search ?? search,
                coverage: next.coverage ?? filters.coverage,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCopy = (id: number, sku: string) => {
        navigator.clipboard?.writeText(sku);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 1500);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="SKU Management" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                            <Barcode className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">SKU Management</h1>
                            <p className="text-sm text-muted-foreground">
                                Business-scoped Stock Keeping Units for every inventory-bearing product variant.
                            </p>
                        </div>
                    </div>

                    {can.update && (
                        <div className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/grocery/skus/settings">
                                    <Settings className="mr-1.5 h-4 w-4" />
                                    SKU Settings
                                </Link>
                            </Button>
                            {stats.missing > 0 && (
                                <Button
                                    size="sm"
                                    onClick={() => router.post('/grocery/skus/generate-missing', {}, { preserveScroll: true })}
                                >
                                    <Sparkles className="mr-1.5 h-4 w-4" />
                                    Generate Missing SKUs ({stats.missing})
                                </Button>
                            )}
                        </div>
                    )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Variants" value={stats.total} icon={Barcode} />
                    <StatCard title="Assigned SKUs" value={stats.assigned} icon={Barcode} />
                    <StatCard title="Missing SKUs" value={stats.missing} icon={Barcode} />
                    <StatCard title="Coverage" value={`${stats.coverage_percent}%`} icon={Sparkles} />
                </div>

                <Card>
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters({ search });
                            }}
                            className="relative flex-1 sm:max-w-sm"
                        >
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by SKU, variant, or product..."
                                className="pl-9"
                            />
                        </form>

                        <div className="flex flex-wrap gap-2">
                            {(['all', 'assigned', 'missing'] as const).map((cov) => (
                                <Button
                                    key={cov}
                                    type="button"
                                    size="sm"
                                    variant={filters.coverage === cov ? 'default' : 'outline'}
                                    onClick={() => applyFilters({ coverage: cov })}
                                    className="capitalize"
                                >
                                    {cov}
                                </Button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <Card className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-medium">SKU</th>
                                <th className="px-4 py-3 font-medium">Variant</th>
                                <th className="px-4 py-3 font-medium">Product</th>
                                <th className="px-4 py-3 font-medium">Category</th>
                                <th className="px-4 py-3 font-medium">Base Unit</th>
                                <th className="px-4 py-3 text-right font-medium">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {variants.data.map((v) => (
                                <tr key={v.id} className="hover:bg-muted/30">
                                    <td className="px-4 py-3">
                                        {v.sku ? (
                                            <div className="flex items-center gap-1.5">
                                                <Badge variant="secondary" className="font-mono text-xs">
                                                    {v.sku}
                                                </Badge>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7"
                                                    onClick={() => handleCopy(v.id, v.sku!)}
                                                >
                                                    {copiedId === v.id ? (
                                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                                    ) : (
                                                        <Copy className="h-3.5 w-3.5" />
                                                    )}
                                                </Button>
                                            </div>
                                        ) : (
                                            <Badge variant="outline" className="text-amber-600">
                                                Missing
                                            </Badge>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 font-medium">{v.name}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{v.product?.name ?? '—'}</td>
                                    <td className="px-4 py-3">{v.product?.category?.name ?? '—'}</td>
                                    <td className="px-4 py-3">{v.base_unit?.short_name ?? '—'}</td>
                                    <td className="px-4 py-3 text-right">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                            <Link href={`/grocery/products/${v.product_id}`}>
                                                <Eye className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>

                {variants.last_page > 1 && (
                    <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
                        <p className="text-xs text-muted-foreground">
                            Showing {variants.from ?? 0} to {variants.to ?? 0} of {variants.total} variants
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                            {variants.links.map((link, idx) => (
                                <Button
                                    key={idx}
                                    type="button"
                                    size="sm"
                                    variant={link.active ? 'default' : 'outline'}
                                    disabled={!link.url}
                                    onClick={() => link.url && router.visit(link.url, { preserveState: true, preserveScroll: true })}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
