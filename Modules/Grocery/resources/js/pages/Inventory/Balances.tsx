import { Head, Link, router } from '@inertiajs/react';
import { Boxes, Filter, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface BalanceItem {
    id: number;
    warehouse: { id: number; name: string; code: string } | null;
    product_name: string;
    product_code: string;
    variant_name: string;
    variant_sku: string;
    unit_short_name: string;
    on_hand_quantity: string;
    reserved_quantity: string;
    available_quantity: string;
    last_movement_at: string | null;
}

interface PaginatedBalances {
    data: BalanceItem[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface WarehouseOption {
    id: number;
    name: string;
    code: string;
}

interface Props {
    balances: PaginatedBalances;
    warehouses: WarehouseOption[];
    filters: {
        search: string;
        warehouse_id: string;
        stock_status: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Balances', href: '/grocery/inventory/balances' },
];

export default function StockBalances({ balances, warehouses, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [stockStatus, setStockStatus] = useState(filters.stock_status);

    const applyFilters = () => {
        router.get(
            '/grocery/inventory/balances',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                stock_status: stockStatus !== 'all' ? stockStatus : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setWarehouseId('all');
        setStockStatus('all');
        router.get('/grocery/inventory/balances', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Balances" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Stock Balances</h1>
                        <p className="text-sm text-muted-foreground">
                            Authoritative physical stock projection per product variant and warehouse.
                        </p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link href="/grocery/inventory">Back to Overview</Link>
                    </Button>
                </div>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Filter className="h-4 w-4" />
                            Filter Balances
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="relative">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search product or SKU..."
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

                            <Select value={stockStatus} onValueChange={setStockStatus}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All Stock Statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Stock Statuses</SelectItem>
                                    <SelectItem value="in_stock">In Stock (Available &gt; 0)</SelectItem>
                                    <SelectItem value="out_of_stock">Out of Stock (0)</SelectItem>
                                    <SelectItem value="reserved">Has Reserved Stock</SelectItem>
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
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Boxes className="h-4 w-4" />
                            Balance Records ({balances.total})
                        </CardTitle>
                        <CardDescription>Physical on-hand, reserved, and available quantities</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {balances.data.length === 0 ? (
                            <div className="py-12 text-center">
                                <Boxes className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
                                <p className="text-sm font-medium">No stock balances recorded yet</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Balances are created automatically when stock movements are posted.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2.5 font-medium">Product / Variant</th>
                                            <th className="px-3 py-2.5 font-medium">Warehouse</th>
                                            <th className="px-3 py-2.5 text-right font-medium">On-Hand</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Reserved</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Available</th>
                                            <th className="px-3 py-2.5 font-medium">Last Movement</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {balances.data.map((b) => (
                                            <tr key={b.id} className="hover:bg-muted/40">
                                                <td className="px-3 py-2.5">
                                                    <div className="font-medium">{b.product_name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {b.variant_name} ({b.variant_sku})
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    {b.warehouse ? (
                                                        <div className="flex items-center gap-2">
                                                            <span>{b.warehouse.name}</span>
                                                            {b.warehouse.code && (
                                                                <Badge variant="outline" className="text-xs">
                                                                    {b.warehouse.code}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-medium">
                                                    {b.on_hand_quantity} {b.unit_short_name}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-muted-foreground">
                                                    {b.reserved_quantity} {b.unit_short_name}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-semibold">
                                                    {b.available_quantity} {b.unit_short_name}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs text-muted-foreground">
                                                    {b.last_movement_at
                                                        ? new Date(b.last_movement_at).toLocaleString()
                                                        : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {balances.last_page > 1 && (
                            <div className="mt-4 flex items-center justify-between border-t pt-4">
                                <span className="text-xs text-muted-foreground">
                                    Page {balances.current_page} of {balances.last_page}
                                </span>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={!balances.prev_page_url}
                                        onClick={() => balances.prev_page_url && router.get(balances.prev_page_url)}
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={!balances.next_page_url}
                                        onClick={() => balances.next_page_url && router.get(balances.next_page_url)}
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
