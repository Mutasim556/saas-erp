import { Head, Link, router } from '@inertiajs/react';
import { Boxes, CheckCircle2, Filter, Layers, Plus, RotateCcw, Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface BatchItem {
    id: number;
    batch_code: string;
    manufacturer_batch_number: string | null;
    manufacturing_date: string | null;
    expiry_date: string | null;
    status: string;
    balances_sum_quantity_on_hand: string | null;
    variant: {
        id: number;
        sku: string;
        name: string;
        product?: { id: number; name: string } | null;
        base_unit?: { id: number; short_name: string } | null;
    } | null;
}

interface Props {
    batches: {
        data: BatchItem[];
        current_page: number;
        last_page: number;
        total: number;
    };
    stats: { total: number; active: number; blocked: number; with_stock: number };
    variants: { id: number; sku: string; name: string; product?: { id: number; name: string } | null }[];
    filters: { search: string; status: string; variant_id: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Batch Management', href: '/grocery/batches' },
];

const statusBadge = (status: string) => {
    switch (status) {
        case 'active':
            return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">Active</Badge>;
        case 'blocked':
            return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400">Blocked</Badge>;
        default:
            return <Badge variant="secondary">{status}</Badge>;
    }
};

export default function BatchIndex({ batches, stats, variants, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [variantId, setVariantId] = useState(filters.variant_id);

    const applyFilters = () => {
        router.get(
            '/grocery/batches',
            {
                search: search || undefined,
                status: status !== 'all' ? status : undefined,
                variant_id: variantId !== 'all' ? variantId : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        setVariantId('all');
        router.get('/grocery/batches', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Batch Management" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Batch Management</h1>
                        <p className="text-sm text-muted-foreground">
                            Track internal batches, manufacturer lot numbers, expiry dates, and warehouse batch balances.
                        </p>
                    </div>
                    <Button asChild>
                        <Link href="/grocery/batches/create">
                            <Plus className="mr-2 h-4 w-4" />
                            Register Batch
                        </Link>
                    </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Total Batches</CardTitle>
                            <Layers className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.total}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Active Batches</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.active}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Blocked / Quarantined</CardTitle>
                            <ShieldAlert className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.blocked}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">With Positive Stock</CardTitle>
                            <Boxes className="h-4 w-4 text-indigo-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.with_stock}</div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Filter className="h-4 w-4" />
                            Filter Batches
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="relative">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search batch code, lot, SKU..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    className="pl-8"
                                />
                            </div>

                            <Select value={variantId} onValueChange={setVariantId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All Variants" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Variants</SelectItem>
                                    {variants.map((v) => (
                                        <SelectItem key={v.id} value={String(v.id)}>
                                            {v.product?.name ?? ''} — {v.name} ({v.sku})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select value={status} onValueChange={setStatus}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All Statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Statuses</SelectItem>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="blocked">Blocked</SelectItem>
                                    <SelectItem value="archived">Archived</SelectItem>
                                </SelectContent>
                            </Select>

                            <div className="flex gap-2">
                                <Button onClick={applyFilters} className="flex-1">
                                    Apply
                                </Button>
                                <Button variant="outline" size="icon" onClick={resetFilters} title="Reset filters">
                                    <RotateCcw className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Batches ({batches.total})</CardTitle>
                        <CardDescription>Click a batch code to view warehouse balances and movement history</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {batches.data.length === 0 ? (
                            <div className="py-12 text-center">
                                <Layers className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
                                <p className="text-sm font-medium">No batches registered yet</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Register a batch to track lot numbers, expiry dates, and batch-level stock.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2.5 font-medium">Batch Code</th>
                                            <th className="px-3 py-2.5 font-medium">Product / Variant</th>
                                            <th className="px-3 py-2.5 font-medium">Manufacturer Lot</th>
                                            <th className="px-3 py-2.5 font-medium">Expiry Date</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Total Stock</th>
                                            <th className="px-3 py-2.5 font-medium">Status</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {batches.data.map((b) => (
                                            <tr key={b.id} className="hover:bg-muted/40">
                                                <td className="px-3 py-2.5 font-medium">
                                                    <Link href={`/grocery/batches/${b.id}`} className="text-primary hover:underline">
                                                        {b.batch_code}
                                                    </Link>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <div className="font-medium">{b.variant?.product?.name ?? '—'}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {b.variant?.name} ({b.variant?.sku})
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5">{b.manufacturer_batch_number ?? '—'}</td>
                                                <td className="px-3 py-2.5">{b.expiry_date ?? '—'}</td>
                                                <td className="px-3 py-2.5 text-right font-medium">
                                                    {b.balances_sum_quantity_on_hand ?? '0'}{' '}
                                                    {b.variant?.base_unit?.short_name ?? ''}
                                                </td>
                                                <td className="px-3 py-2.5">{statusBadge(b.status)}</td>
                                                <td className="px-3 py-2.5 text-right">
                                                    <Button variant="ghost" size="sm" asChild>
                                                        <Link href={`/grocery/batches/${b.id}`}>View</Link>
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
