import { Head, Link, router } from '@inertiajs/react';
import { Activity, ArrowDownLeft, ArrowUpRight, Filter, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface MovementItem {
    id: number;
    warehouse_name: string;
    warehouse_code: string;
    product_name: string;
    variant_name: string;
    variant_sku: string;
    movement_type: string;
    movement_type_label: string;
    direction: string;
    quantity: string;
    unit_short_name: string;
    balance_before: string;
    balance_after: string;
    notes: string | null;
    created_at: string | null;
}

interface PaginatedMovements {
    data: MovementItem[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface OptionItem {
    value: string;
    label: string;
}

interface WarehouseOption {
    id: number;
    name: string;
    code: string;
}

interface Props {
    movements: PaginatedMovements;
    warehouses: WarehouseOption[];
    movementTypes: OptionItem[];
    directions: OptionItem[];
    filters: {
        search: string;
        warehouse_id: string;
        movement_type: string;
        direction: string;
        date_from: string;
        date_to: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Movements', href: '/grocery/inventory/movements' },
];

export default function StockMovements({ movements, warehouses, movementTypes, directions, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [movementType, setMovementType] = useState(filters.movement_type);
    const [direction, setDirection] = useState(filters.direction);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    const applyFilters = () => {
        router.get(
            '/grocery/inventory/movements',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                movement_type: movementType !== 'all' ? movementType : undefined,
                direction: direction !== 'all' ? direction : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setWarehouseId('all');
        setMovementType('all');
        setDirection('all');
        setDateFrom('');
        setDateTo('');
        router.get('/grocery/inventory/movements', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Movements" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Stock Movements</h1>
                        <p className="text-sm text-muted-foreground">
                            Immutable, auditable ledger of all inventory movements.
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
                            Filter Ledger
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                            <div className="relative lg:col-span-2">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search product, SKU, or notes..."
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

                            <Select value={movementType} onValueChange={setMovementType}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All Types" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Movement Types</SelectItem>
                                    {movementTypes.map((t) => (
                                        <SelectItem key={t.value} value={t.value}>
                                            {t.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select value={direction} onValueChange={setDirection}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All Directions" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Directions</SelectItem>
                                    {directions.map((d) => (
                                        <SelectItem key={d.value} value={d.value}>
                                            {d.label}
                                        </SelectItem>
                                    ))}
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

                        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                                <label className="mb-1 block text-xs text-muted-foreground">From Date</label>
                                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs text-muted-foreground">To Date</label>
                                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Activity className="h-4 w-4" />
                            Movement Entries ({movements.total})
                        </CardTitle>
                        <CardDescription>Showing immutable stock movement records</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {movements.data.length === 0 ? (
                            <div className="py-12 text-center">
                                <Activity className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
                                <p className="text-sm font-medium">No stock movements found</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Adjust your filters or wait until stock transactions are posted.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2.5 font-medium">Product / Variant</th>
                                            <th className="px-3 py-2.5 font-medium">Warehouse</th>
                                            <th className="px-3 py-2.5 font-medium">Type</th>
                                            <th className="px-3 py-2.5 font-medium">Direction</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Quantity</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Before</th>
                                            <th className="px-3 py-2.5 text-right font-medium">After</th>
                                            <th className="px-3 py-2.5 font-medium">Date</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {movements.data.map((m) => (
                                            <tr key={m.id} className="hover:bg-muted/40">
                                                <td className="px-3 py-2.5">
                                                    <div className="font-medium">{m.product_name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {m.variant_name} ({m.variant_sku})
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5">{m.warehouse_name}</td>
                                                <td className="px-3 py-2.5">
                                                    <Badge variant="outline">{m.movement_type_label}</Badge>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    {m.direction === 'in' ? (
                                                        <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400">
                                                            <ArrowDownLeft className="mr-1 h-3 w-3" />
                                                            IN
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-rose-500/15 text-rose-700 hover:bg-rose-500/20 dark:text-rose-400">
                                                            <ArrowUpRight className="mr-1 h-3 w-3" />
                                                            OUT
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-medium">
                                                    {m.quantity} {m.unit_short_name}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-muted-foreground">
                                                    {m.balance_before}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-semibold">
                                                    {m.balance_after}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs text-muted-foreground">
                                                    {m.created_at ? new Date(m.created_at).toLocaleString() : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {movements.last_page > 1 && (
                            <div className="mt-4 flex items-center justify-between border-t pt-4">
                                <span className="text-xs text-muted-foreground">
                                    Page {movements.current_page} of {movements.last_page}
                                </span>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={!movements.prev_page_url}
                                        onClick={() => movements.prev_page_url && router.get(movements.prev_page_url)}
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={!movements.next_page_url}
                                        onClick={() => movements.next_page_url && router.get(movements.next_page_url)}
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
