import { Head, router, useForm } from '@inertiajs/react';
import { Archive, Layers, LayoutGrid, List, Plus, Search, Tag } from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '@/components/stat-card';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface AttributeValue {
    id: number;
    value: string;
    value_bn: string | null;
    status: string;
}

interface AttributeItem {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    status: string;
    values: AttributeValue[];
}

interface Props {
    attributes: {
        data: AttributeItem[];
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
        archived: number;
        values: number;
    };
    filters: { search: string; status: string };
    can: { create: boolean; update: boolean };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Product Attributes', href: '/grocery/product-attributes' },
];

export default function AttributesIndex({ attributes, stats, filters, can }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
    const [newValues, setNewValues] = useState<Record<number, string>>({});

    const { data, setData, post, processing, reset } = useForm({
        name: '',
        name_bn: '',
    });

    const applyFilters = (next: Partial<typeof filters>) => {
        router.get(
            '/grocery/product-attributes',
            {
                search: next.search ?? search,
                status: next.status ?? filters.status,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCreateAttribute = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/product-attributes', {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    };

    const handleAddValue = (attrId: number) => {
        const val = (newValues[attrId] ?? '').trim();
        if (!val) return;
        router.post(
            `/grocery/product-attributes/${attrId}/values`,
            { value: val },
            {
                preserveScroll: true,
                onSuccess: () => setNewValues((prev) => ({ ...prev, [attrId]: '' })),
            }
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Product Attributes" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
                        <Layers className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Product Attributes</h1>
                        <p className="text-sm text-muted-foreground">
                            Manage dynamic attributes (Weight, Volume, Flavor, Size) and their reusable values.
                        </p>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard title="Total Attributes" value={stats.total} icon={Layers} />
                    <StatCard title="Active Attributes" value={stats.active} icon={Layers} />
                    <StatCard title="Total Values" value={stats.values} icon={Tag} />
                </div>

                {can.create && (
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Add New Attribute</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleCreateAttribute} className="flex flex-col gap-3 sm:flex-row">
                                <Input
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Attribute name (e.g. Volume, Flavor)"
                                    required
                                />
                                <Input
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                    placeholder="Bangla name (optional)"
                                />
                                <Button type="submit" disabled={processing}>
                                    <Plus className="mr-1.5 h-4 w-4" />
                                    Add Attribute
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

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
                                placeholder="Search attributes..."
                                className="pl-9"
                            />
                        </form>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant={filters.status === 'all' ? 'default' : 'outline'}
                                onClick={() => applyFilters({ status: 'all' })}
                            >
                                All
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={filters.status === 'active' ? 'default' : 'outline'}
                                onClick={() => applyFilters({ status: 'active' })}
                            >
                                Active
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={filters.status === 'inactive' ? 'default' : 'outline'}
                                onClick={() => applyFilters({ status: 'inactive' })}
                            >
                                Inactive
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
                    </CardContent>
                </Card>

                {attributes.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Layers className="mb-3 h-10 w-10 text-muted-foreground/60" />
                            <h3 className="text-base font-medium">No attributes found</h3>
                        </CardContent>
                    </Card>
                ) : viewMode === 'grid' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {attributes.data.map((attr) => (
                            <Card key={attr.id}>
                                <CardContent className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="font-semibold">{attr.name}</div>
                                            {attr.name_bn && (
                                                <div className="text-xs text-muted-foreground">{attr.name_bn}</div>
                                            )}
                                            <Badge variant="secondary" className="mt-1 font-mono text-[10px]">
                                                {attr.code}
                                            </Badge>
                                        </div>
                                        <StatusSwitch
                                            status={attr.status}
                                            url={`/grocery/product-attributes/${attr.id}/status`}
                                            disabled={!can.update}
                                            label={attr.name}
                                        />
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                        {attr.values.map((val) => (
                                            <Badge key={val.id} variant="outline" className="text-xs">
                                                {val.value}
                                            </Badge>
                                        ))}
                                    </div>

                                    {can.update && (
                                        <div className="flex gap-2 pt-2">
                                            <Input
                                                value={newValues[attr.id] ?? ''}
                                                onChange={(e) =>
                                                    setNewValues((prev) => ({ ...prev, [attr.id]: e.target.value }))
                                                }
                                                placeholder="Add value (e.g. 500mL)"
                                                className="h-8 text-xs"
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="h-8"
                                                onClick={() => handleAddValue(attr.id)}
                                            >
                                                Add
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Card className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Attribute</th>
                                    <th className="px-4 py-3 font-medium">Code</th>
                                    <th className="px-4 py-3 font-medium">Values</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {attributes.data.map((attr) => (
                                    <tr key={attr.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-3 font-medium">
                                            {attr.name}
                                            {attr.name_bn && (
                                                <div className="text-xs text-muted-foreground">{attr.name_bn}</div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs">{attr.code}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1">
                                                {attr.values.map((val) => (
                                                    <Badge key={val.id} variant="outline" className="text-[11px]">
                                                        {val.value}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusSwitch
                                                status={attr.status}
                                                url={`/grocery/product-attributes/${attr.id}/status`}
                                                disabled={!can.update}
                                                label={attr.name}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {attributes.last_page > 1 && (
                    <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
                        <p className="text-xs text-muted-foreground">
                            Showing {attributes.from ?? 0} to {attributes.to ?? 0} of {attributes.total} attributes
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                            {attributes.links.map((link, idx) => (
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
