import { Head, Link, router } from '@inertiajs/react';
import { Boxes, CheckCircle2, FileText, Filter, Plus, RotateCcw, Search, Undo2 } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface OpeningStockDoc {
    id: number;
    reference_number: string;
    opening_date: string;
    status: string;
    items_count: number;
    warehouse: { id: number; name: string; code: string; shop?: { id: number; name: string } | null } | null;
    creator: { id: number; name: string } | null;
    poster: { id: number; name: string } | null;
}

interface Props {
    documents: {
        data: OpeningStockDoc[];
        current_page: number;
        last_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    stats: { total: number; draft: number; posted: number; reversed: number };
    warehouses: { id: number; name: string; code: string }[];
    filters: { search: string; warehouse_id: string; status: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Opening Stock', href: '/grocery/opening-stock' },
];

const statusBadge = (status: string) => {
    switch (status) {
        case 'posted':
            return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">Posted</Badge>;
        case 'draft':
            return <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-400">Draft</Badge>;
        case 'reversed':
            return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400">Reversed</Badge>;
        default:
            return <Badge variant="secondary">{status}</Badge>;
    }
};

export default function OpeningStockIndex({ documents, stats, warehouses, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [status, setStatus] = useState(filters.status);

    const applyFilters = () => {
        router.get(
            '/grocery/opening-stock',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                status: status !== 'all' ? status : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setWarehouseId('all');
        setStatus('all');
        router.get('/grocery/opening-stock', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Opening Stock" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Opening Stock</h1>
                        <p className="text-sm text-muted-foreground">
                            Record initial warehouse inventory quantities and known opening acquisition costs.
                        </p>
                    </div>
                    <Button asChild>
                        <Link href="/grocery/opening-stock/create">
                            <Plus className="mr-2 h-4 w-4" />
                            New Opening Stock
                        </Link>
                    </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Total Documents</CardTitle>
                            <FileText className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.total}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
                            <Boxes className="h-4 w-4 text-indigo-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.draft}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Posted</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.posted}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Reversed</CardTitle>
                            <Undo2 className="h-4 w-4 text-amber-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.reversed}</div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Filter className="h-4 w-4" />
                            Filter Documents
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="relative">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search reference or notes..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                    className="pl-8"
                                />
                            </div>

                            <Select value={warehouseId} onValueChange={setWarehouseId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All Warehouses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Warehouses</SelectItem>
                                    {warehouses.map((wh) => (
                                        <SelectItem key={wh.id} value={String(wh.id)}>
                                            {wh.name}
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
                                    <SelectItem value="draft">Draft</SelectItem>
                                    <SelectItem value="posted">Posted</SelectItem>
                                    <SelectItem value="cancelled">Cancelled</SelectItem>
                                    <SelectItem value="reversed">Reversed</SelectItem>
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
                        <CardTitle className="text-base">Opening Stock Documents ({documents.total})</CardTitle>
                        <CardDescription>Click a document to view details, post, or export</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {documents.data.length === 0 ? (
                            <div className="py-12 text-center">
                                <Boxes className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
                                <p className="text-sm font-medium">No opening stock documents yet</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Create a new opening stock draft to initialize warehouse inventory.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2.5 font-medium">Reference</th>
                                            <th className="px-3 py-2.5 font-medium">Opening Date</th>
                                            <th className="px-3 py-2.5 font-medium">Warehouse</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Lines</th>
                                            <th className="px-3 py-2.5 font-medium">Status</th>
                                            <th className="px-3 py-2.5 font-medium">Created By</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {documents.data.map((doc) => (
                                            <tr key={doc.id} className="hover:bg-muted/40">
                                                <td className="px-3 py-2.5 font-medium">
                                                    <Link
                                                        href={`/grocery/opening-stock/${doc.id}`}
                                                        className="text-primary hover:underline"
                                                    >
                                                        {doc.reference_number}
                                                    </Link>
                                                </td>
                                                <td className="px-3 py-2.5">{doc.opening_date}</td>
                                                <td className="px-3 py-2.5">
                                                    {doc.warehouse?.name ?? '—'}
                                                    {doc.warehouse?.shop && (
                                                        <span className="ml-1 text-xs text-muted-foreground">
                                                            ({doc.warehouse.shop.name})
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-right">{doc.items_count}</td>
                                                <td className="px-3 py-2.5">{statusBadge(doc.status)}</td>
                                                <td className="px-3 py-2.5 text-muted-foreground">
                                                    {doc.creator?.name ?? '—'}
                                                </td>
                                                <td className="px-3 py-2.5 text-right">
                                                    <Button variant="ghost" size="sm" asChild>
                                                        <Link href={`/grocery/opening-stock/${doc.id}`}>View</Link>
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
