import { Head, Link, router } from '@inertiajs/react';
import {
    Boxes,
    CheckCircle2,
    Download,
    Eye,
    Layers,
    PackageX,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface StockRow {
    variant_id: number;
    product_name: string;
    product_name_bn: string;
    variant_name: string;
    sku: string;
    category_name: string;
    base_unit: string;
    physical_quantity: string;
    eligible_quantity: string;
    restricted_quantity: string;
    stock_status: string;
    stock_status_label: string;
    batch_count: number;
    earliest_expiry: string | null;
}

interface Props {
    items: StockRow[];
    stats: {
        total_variants: number;
        in_stock: number;
        zero_stock: number;
        not_initialized: number;
        restricted: number;
        with_expired: number;
    };
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string; code: string; shop_id: number | null }[];
    filters: { search: string; shop_id: string; warehouse_id: string; stock_status: string };
    retrievedAt: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Current Stock', href: '/grocery/current-stock' },
];

const stockBadge = (status: string, label: string) => {
    switch (status) {
        case 'in_stock':
            return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">{label}</Badge>;
        case 'restricted':
            return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400">{label}</Badge>;
        case 'fully_restricted':
        case 'zero_stock':
            return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400">{label}</Badge>;
        default:
            return <Badge variant="secondary">{label}</Badge>;
    }
};

export default function CurrentStockIndex({ items, stats, shops, warehouses, filters, retrievedAt }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [shopId, setShopId] = useState(filters.shop_id);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [stockStatus, setStockStatus] = useState(filters.stock_status);

    const applyFilters = (overrideStatus?: string) => {
        const nextStatus = overrideStatus ?? stockStatus;
        if (overrideStatus !== undefined) setStockStatus(overrideStatus);

        router.get(
            '/grocery/current-stock',
            {
                search: search || undefined,
                shop_id: shopId !== 'all' ? shopId : undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                stock_status: nextStatus !== 'all' ? nextStatus : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setShopId('all');
        setWarehouseId('all');
        setStockStatus('all');
        router.get('/grocery/current-stock', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Current Stock" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Current Stock"
                    description="Authoritative physical, eligible, and restricted stock across business, shop, and warehouse scopes."
                    icon={Boxes}
                    accent="blue"
                    meta={
                        <Badge variant="outline" className="text-xs font-normal">
                            Synced {new Date(retrievedAt).toLocaleTimeString()}
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" onClick={() => router.reload()}>
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Refresh
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/current-stock/export">
                                    <Download className="mr-2 h-4 w-4" />
                                    Export CSV
                                </a>
                            </Button>
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <button type="button" className="text-left" onClick={() => applyFilters('all')}>
                        <StatCard title="Tracked Variants" value={stats.total_variants} subtitle="Click to show all" icon={Layers} color="indigo" />
                    </button>
                    <button type="button" className="text-left" onClick={() => applyFilters('in_stock')}>
                        <StatCard title="In Stock" value={stats.in_stock} subtitle="Eligible for sale" icon={CheckCircle2} color="emerald" />
                    </button>
                    <button type="button" className="text-left" onClick={() => applyFilters('restricted')}>
                        <StatCard title="Restricted" value={stats.restricted} subtitle="Expired or quarantined" icon={ShieldAlert} color="amber" />
                    </button>
                    <button type="button" className="text-left" onClick={() => applyFilters('not_initialized')}>
                        <StatCard title="Not Initialized" value={stats.not_initialized} subtitle="No stock movements yet" icon={PackageX} color="rose" />
                    </button>
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search product, Bangla, SKU..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-9"
                            />
                        </div>

                        <Select value={shopId} onValueChange={setShopId}>
                            <SelectTrigger>
                                <SelectValue placeholder="All Shops" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Shops</SelectItem>
                                {shops.map((s) => (
                                    <SelectItem key={s.id} value={String(s.id)}>
                                        {s.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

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
                                <SelectValue placeholder="All Statuses" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="in_stock">In Stock</SelectItem>
                                <SelectItem value="restricted">Restricted Stock</SelectItem>
                                <SelectItem value="fully_restricted">Fully Restricted</SelectItem>
                                <SelectItem value="zero_stock">Zero Recorded Stock</SelectItem>
                                <SelectItem value="not_initialized">Not Initialized</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => applyFilters()}>
                            Apply Filters
                        </Button>
                        <Button variant="outline" size="icon" className="h-9 w-9" onClick={resetFilters} title="Reset filters">
                            <RotateCcw className="h-4 w-4" />
                        </Button>
                    </div>
                </ErpFilterBar>

                <ErpSectionCard
                    title={`Inventory Variants (${items.length})`}
                    description="Authoritative physical vs. eligible stock"
                    icon={Boxes}
                    accent="blue"
                    contentClassName="p-0"
                >
                    {items.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={Boxes}
                                title="No variants match your filters"
                                description="Adjust your shop, warehouse, or stock status filters to view stock balances."
                                action={
                                    <Button variant="outline" size="sm" onClick={resetFilters}>
                                        <RotateCcw className="mr-2 h-4 w-4" />
                                        Reset Filters
                                    </Button>
                                }
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Product / Variant</th>
                                        <th className="px-4 py-3 font-medium">SKU</th>
                                        <th className="px-4 py-3 text-right font-medium">Physical</th>
                                        <th className="px-4 py-3 text-right font-medium">Eligible</th>
                                        <th className="px-4 py-3 text-right font-medium">Restricted</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {items.map((row) => (
                                        <tr key={row.variant_id} className="transition-colors hover:bg-muted/35">
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-foreground">{row.product_name}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {row.variant_name}
                                                    {row.product_name_bn ? ` · ${row.product_name_bn}` : ''}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{row.sku}</td>
                                            <td className="px-4 py-3 text-right font-medium tabular-nums">
                                                {row.physical_quantity} {row.base_unit}
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                {row.eligible_quantity} {row.base_unit}
                                            </td>
                                            <td className="px-4 py-3 text-right text-amber-600 dark:text-amber-400 tabular-nums">
                                                {row.restricted_quantity} {row.base_unit}
                                            </td>
                                            <td className="px-4 py-3">
                                                {stockBadge(row.stock_status, row.stock_status_label)}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Button variant="ghost" size="sm" asChild>
                                                    <Link href={`/grocery/current-stock/${row.variant_id}`}>
                                                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                                                        Details
                                                    </Link>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </ErpSectionCard>
            </div>
        </AppLayout>
    );
}
