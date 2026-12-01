import { Head, Link, router } from '@inertiajs/react';
import { Download, FileText, Filter, Plus, RotateCcw, Search, ShoppingBag, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    invoices: { data: any[]; total: number };
    stats: { total: number; draft: number; cancelled: number };
    filters: { search: string; status: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Purchase List', href: '/grocery/purchases' },
];

export default function PurchasesIndex({ invoices, stats, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);

    const applyFilters = () => {
        router.get(
            '/grocery/purchases',
            { search: search || undefined, status: status !== 'all' ? status : undefined },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        router.get('/grocery/purchases', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Purchase List" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Purchase Invoices</h1>
                        <p className="text-sm text-muted-foreground">
                            Manage purchase invoice headers, supplier references, receiving warehouses, and drafts.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <a href="/grocery/purchases/export">
                                <Download className="mr-2 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button asChild>
                            <Link href="/grocery/purchases/create">
                                <Plus className="mr-2 h-4 w-4" />
                                New Purchase
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Total Documents</CardTitle>
                            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.total}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Active Drafts</CardTitle>
                            <FileText className="h-4 w-4 text-indigo-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.draft}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Cancelled</CardTitle>
                            <XCircle className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.cancelled}</div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Filter className="h-4 w-4" />
                            Filter Purchases
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3 sm:grid-cols-3">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search invoice #, supplier..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-8"
                            />
                        </div>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="draft">Draft</SelectItem>
                                <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                        <div className="flex gap-2">
                            <Button onClick={applyFilters} className="flex-1">
                                Apply
                            </Button>
                            <Button variant="outline" size="icon" onClick={resetFilters}>
                                <RotateCcw className="h-4 w-4" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Purchase Documents ({invoices.total})</CardTitle>
                        <CardDescription>Click an invoice number to view or edit draft</CardDescription>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        {invoices.data.length === 0 ? (
                            <p className="py-10 text-center text-sm text-muted-foreground">No purchase invoices yet.</p>
                        ) : (
                            <table className="w-full text-left text-sm">
                                <thead className="border-b text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-3 py-2.5 font-medium">Invoice #</th>
                                        <th className="px-3 py-2.5 font-medium">Supplier</th>
                                        <th className="px-3 py-2.5 font-medium">Warehouse</th>
                                        <th className="px-3 py-2.5 font-medium">Invoice Date</th>
                                        <th className="px-3 py-2.5 font-medium">Payment</th>
                                        <th className="px-3 py-2.5 font-medium">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {invoices.data.map((inv) => (
                                        <tr key={inv.id} className="hover:bg-muted/40">
                                            <td className="px-3 py-2.5 font-medium">
                                                <Link href={`/grocery/purchases/${inv.id}`} className="text-primary hover:underline">
                                                    {inv.invoice_number}
                                                </Link>
                                            </td>
                                            <td className="px-3 py-2.5">{inv.supplier?.name ?? '—'}</td>
                                            <td className="px-3 py-2.5">{inv.receiving_warehouse?.name ?? '—'}</td>
                                            <td className="px-3 py-2.5">{inv.invoice_date}</td>
                                            <td className="px-3 py-2.5 uppercase">{inv.payment_arrangement}</td>
                                            <td className="px-3 py-2.5">
                                                <Badge variant="outline">{inv.document_status}</Badge>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
