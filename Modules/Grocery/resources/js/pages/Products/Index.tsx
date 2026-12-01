import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    CheckCircle2,
    Edit,
    Eye,
    LayoutGrid,
    List,
    Package,
    PackageCheck,
    Plus,
    Scale,
    Search,
    Upload,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface ProductItem {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    product_type: 'loose' | 'packaged';
    image: string | null;
    status: string;
    category?: { name: string };
    brand?: { name: string } | null;
    base_unit?: { name: string; short_name: string };
}

interface Props {
    products: {
        data: ProductItem[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        current_page: number;
        last_page: number;
        from: number | null;
        to: number | null;
        total: number;
    };
    stats: {
        total: number;
        active: number;
        loose: number;
        packaged: number;
        archived: number;
    };
    filters: {
        search: string;
        product_type: string;
        status: string;
    };
    can: {
        create: boolean;
        update: boolean;
        delete: boolean;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Products', href: '/grocery/products' },
];

export default function ProductsIndex({ products, stats, filters, can }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

    const applyFilters = (next: Partial<typeof filters>) => {
        router.get(
            '/grocery/products',
            {
                search: next.search ?? search,
                product_type: next.product_type ?? filters.product_type,
                status: next.status ?? filters.status,
            },
            { preserveState: true, replace: true }
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Products" />

            <div className="erp-animate-in space-y-6 p-4 sm:p-6">
                <PageHeader
                    title="Products"
                    description="Manage loose and packaged grocery products, base units, and packaging conversions."
                    icon={Package}
                    accent="emerald"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            {stats.total} SKUs
                        </Badge>
                    }
                    actions={
                        <>
                            {can.create && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href="/grocery/products/import">
                                        <Upload className="mr-2 h-4 w-4" />
                                        Import
                                    </Link>
                                </Button>
                            )}
                            {can.create && (
                                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" asChild>
                                    <Link href="/grocery/products/create">
                                        <Plus className="mr-2 h-4 w-4" />
                                        Add Product
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Products" value={stats.total} subtitle="All catalog items" icon={Package} color="indigo" />
                    <StatCard title="Active Products" value={stats.active} subtitle="Available for trade" icon={CheckCircle2} color="emerald" />
                    <StatCard title="Loose Products" value={stats.loose} subtitle="Weight / bulk items" icon={Scale} color="amber" />
                    <StatCard title="Packaged Products" value={stats.packaged} subtitle="Fixed unit packs" icon={PackageCheck} color="blue" />
                </div>

                <ErpFilterBar>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters({ search });
                        }}
                        className="relative flex-1 lg:max-w-sm"
                    >
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by name, code, category, brand..."
                            className="pl-9"
                        />
                    </form>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant={filters.product_type === 'all' ? 'default' : 'outline'}
                            onClick={() => applyFilters({ product_type: 'all' })}
                        >
                            All
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={filters.product_type === 'loose' ? 'default' : 'outline'}
                            onClick={() => applyFilters({ product_type: 'loose' })}
                        >
                            Loose
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={filters.product_type === 'packaged' ? 'default' : 'outline'}
                            onClick={() => applyFilters({ product_type: 'packaged' })}
                        >
                            Packaged
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={filters.status === 'archived' ? 'secondary' : 'outline'}
                            onClick={() =>
                                applyFilters({ status: filters.status === 'archived' ? 'all' : 'archived' })
                            }
                        >
                            <Archive className="mr-1.5 h-3.5 w-3.5" />
                            Archived ({stats.archived})
                        </Button>

                        <div className="flex rounded-lg border p-0.5">
                            <Button
                                type="button"
                                variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setViewMode('grid')}
                            >
                                <LayoutGrid className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setViewMode('table')}
                            >
                                <List className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </ErpFilterBar>

                {products.data.length === 0 ? (
                    <EmptyState
                        icon={Package}
                        title="No products found"
                        description="Create your first loose or packaged grocery product or adjust your active filters."
                        action={
                            can.create ? (
                                <Button size="sm" asChild>
                                    <Link href="/grocery/products/create">
                                        <Plus className="mr-2 h-4 w-4" />
                                        Add Product
                                    </Link>
                                </Button>
                            ) : undefined
                        }
                    />
                ) : viewMode === 'grid' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {products.data.map((product) => (
                            <Card key={product.id} className="transition-all hover:border-emerald-500/40 hover:shadow-md">
                                <CardContent className="flex h-full flex-col justify-between p-4">
                                    <div className="space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                {product.image ? (
                                                    <img
                                                        src={`/storage/${product.image}`}
                                                        alt={product.name}
                                                        className="h-10 w-10 shrink-0 rounded-xl border object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                                                        <Package className="h-5 w-5" />
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <Link
                                                        href={`/grocery/products/${product.id}`}
                                                        className="block truncate font-semibold hover:text-emerald-600"
                                                    >
                                                        {product.name}
                                                    </Link>
                                                    {product.name_bn && (
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            {product.name_bn}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <StatusSwitch
                                                status={product.status}
                                                url={`/grocery/products/${product.id}/status`}
                                                disabled={!can.update}
                                                label={product.name}
                                            />
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            <Badge variant="secondary" className="font-mono text-[11px]">
                                                {product.code}
                                            </Badge>
                                            <Badge variant="outline" className="text-[11px] capitalize">
                                                {product.product_type}
                                            </Badge>
                                            {product.base_unit && (
                                                <Badge variant="outline" className="text-[11px]">
                                                    {product.base_unit.short_name}
                                                </Badge>
                                            )}
                                            {product.category && (
                                                <Badge variant="outline" className="text-[11px]">
                                                    {product.category.name}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-4 flex items-center justify-end gap-1 border-t pt-3">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                            <Link href={`/grocery/products/${product.id}`}>
                                                <Eye className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                        {can.update && (
                                            <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                <Link href={`/grocery/products/${product.id}/edit`}>
                                                    <Edit className="h-4 w-4" />
                                                </Link>
                                            </Button>
                                        )}
                                        {can.update && product.status !== 'archived' && (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-muted-foreground hover:text-amber-600"
                                                onClick={() => router.patch(`/grocery/products/${product.id}/archive`, {}, { preserveScroll: true })}
                                            >
                                                <Archive className="h-4 w-4" />
                                            </Button>
                                        )}
                                        {can.update && product.status === 'archived' && (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-emerald-600"
                                                onClick={() => router.patch(`/grocery/products/${product.id}/restore`, {}, { preserveScroll: true })}
                                            >
                                                <ArchiveRestore className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Card className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Product</th>
                                    <th className="px-4 py-3 font-medium">Code</th>
                                    <th className="px-4 py-3 font-medium">Category</th>
                                    <th className="px-4 py-3 font-medium">Type</th>
                                    <th className="px-4 py-3 font-medium">Base Unit</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {products.data.map((product) => (
                                    <tr key={product.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-3 font-medium">{product.name}</td>
                                        <td className="px-4 py-3 font-mono text-xs">{product.code}</td>
                                        <td className="px-4 py-3">{product.category?.name ?? '—'}</td>
                                        <td className="px-4 py-3 capitalize">{product.product_type}</td>
                                        <td className="px-4 py-3">{product.base_unit?.short_name ?? '—'}</td>
                                        <td className="px-4 py-3">
                                            <StatusSwitch
                                                status={product.status}
                                                url={`/grocery/products/${product.id}/status`}
                                                disabled={!can.update}
                                                label={product.name}
                                            />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                    <Link href={`/grocery/products/${product.id}`}>
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                                {can.update && (
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                        <Link href={`/grocery/products/${product.id}/edit`}>
                                                            <Edit className="h-4 w-4" />
                                                        </Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {products.last_page > 1 && (
                    <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
                        <p className="text-xs text-muted-foreground">
                            Showing {products.from ?? 0} to {products.to ?? 0} of {products.total} products
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                            {products.links.map((link, idx) => (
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
