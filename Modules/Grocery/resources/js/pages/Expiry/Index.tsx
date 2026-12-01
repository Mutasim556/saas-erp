import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Clock, Download, Filter, RotateCcw, Search, Settings, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface ExpiryItem {
    id: number;
    batch_id: number;
    batch_code: string;
    manufacturer_batch_number: string | null;
    expiry_date: string | null;
    product_name: string;
    variant_name: string;
    variant_sku: string;
    warehouse_name: string;
    quantity_on_hand: string;
    unit_short_name: string;
    expiry_status: string;
    expiry_status_label: string;
    remaining_days: number | null;
    is_eligible_for_sale: boolean;
}

interface Props {
    items: ExpiryItem[];
    stats: {
        total: number;
        safe: number;
        expiring_soon: number;
        near_expiry: number;
        critical: number;
        expires_today: number;
        expired: number;
        unknown: number;
    };
    warehouses: { id: number; name: string; code: string }[];
    filters: { search: string; warehouse_id: string; expiry_status: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Expiry Management', href: '/grocery/expiry' },
];

const expiryBadge = (status: string, label: string) => {
    switch (status) {
        case 'safe':
            return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">{label}</Badge>;
        case 'expiring_soon':
            return <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-400">{label}</Badge>;
        case 'near_expiry':
            return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400">{label}</Badge>;
        case 'critical':
        case 'expires_today':
            return <Badge className="bg-orange-500/15 text-orange-700 dark:text-orange-400">{label}</Badge>;
        case 'expired':
            return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400">{label}</Badge>;
        default:
            return <Badge variant="secondary">{label}</Badge>;
    }
};

export default function ExpiryIndex({ items, stats, warehouses, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [expiryStatus, setExpiryStatus] = useState(filters.expiry_status);

    const applyFilters = (overrideStatus?: string) => {
        const nextStatus = overrideStatus ?? expiryStatus;
        if (overrideStatus !== undefined) {
            setExpiryStatus(overrideStatus);
        }
        router.get(
            '/grocery/expiry',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                expiry_status: nextStatus !== 'all' ? nextStatus : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setWarehouseId('all');
        setExpiryStatus('all');
        router.get('/grocery/expiry', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Expiry Management" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Expiry Management</h1>
                        <p className="text-sm text-muted-foreground">
                            Monitor batch-wise expiry dates, remaining shelf life, and sale eligibility across warehouses.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <a href="/grocery/expiry/export">
                                <Download className="mr-2 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button asChild>
                            <Link href="/grocery/expiry/settings">
                                <Settings className="mr-2 h-4 w-4" />
                                Expiry Settings
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="cursor-pointer transition hover:border-primary/50" onClick={() => applyFilters('safe')}>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Safe</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.safe}</div>
                        </CardContent>
                    </Card>

                    <Card className="cursor-pointer transition hover:border-primary/50" onClick={() => applyFilters('near_expiry')}>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Near Expiry</CardTitle>
                            <Clock className="h-4 w-4 text-amber-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.near_expiry + stats.expiring_soon}</div>
                        </CardContent>
                    </Card>

                    <Card className="cursor-pointer transition hover:border-primary/50" onClick={() => applyFilters('critical')}>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Critical / Today</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-orange-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.critical + stats.expires_today}</div>
                        </CardContent>
                    </Card>

                    <Card className="cursor-pointer transition hover:border-primary/50" onClick={() => applyFilters('expired')}>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Expired</CardTitle>
                            <ShieldAlert className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.expired}</div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Filter className="h-4 w-4" />
                            Filter Expiry Records
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="relative">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search product, SKU, or batch..."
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

                            <Select value={expiryStatus} onValueChange={setExpiryStatus}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All Classifications" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Classifications</SelectItem>
                                    <SelectItem value="safe">Safe</SelectItem>
                                    <SelectItem value="expiring_soon">Expiring Soon</SelectItem>
                                    <SelectItem value="near_expiry">Near Expiry</SelectItem>
                                    <SelectItem value="critical">Critical</SelectItem>
                                    <SelectItem value="expires_today">Expires Today</SelectItem>
                                    <SelectItem value="expired">Expired</SelectItem>
                                    <SelectItem value="unknown">Unknown</SelectItem>
                                </SelectContent>
                            </Select>

                            <div className="flex gap-2">
                                <Button onClick={() => applyFilters()} className="flex-1">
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
                        <CardTitle className="text-base">Batch-Location Expiry ({items.length})</CardTitle>
                        <CardDescription>Positive-stock batch balances evaluated in business-local time</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {items.length === 0 ? (
                            <div className="py-12 text-center">
                                <Clock className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
                                <p className="text-sm font-medium">No batch stock records match your filters</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b text-xs text-muted-foreground uppercase">
                                        <tr>
                                            <th className="px-3 py-2.5 font-medium">Batch</th>
                                            <th className="px-3 py-2.5 font-medium">Product / Variant</th>
                                            <th className="px-3 py-2.5 font-medium">Warehouse</th>
                                            <th className="px-3 py-2.5 font-medium">Expiry Date</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Remaining</th>
                                            <th className="px-3 py-2.5 text-right font-medium">Quantity</th>
                                            <th className="px-3 py-2.5 font-medium">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {items.map((item) => (
                                            <tr key={item.id} className="hover:bg-muted/40">
                                                <td className="px-3 py-2.5 font-medium">
                                                    <Link href={`/grocery/batches/${item.batch_id}`} className="text-primary hover:underline">
                                                        {item.batch_code}
                                                    </Link>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <div className="font-medium">{item.product_name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {item.variant_name} ({item.variant_sku})
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5">{item.warehouse_name}</td>
                                                <td className="px-3 py-2.5">{item.expiry_date ?? '—'}</td>
                                                <td className="px-3 py-2.5 text-right">
                                                    {item.remaining_days !== null ? `${item.remaining_days}d` : '—'}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-medium">
                                                    {item.quantity_on_hand} {item.unit_short_name}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    {expiryBadge(item.expiry_status, item.expiry_status_label)}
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
