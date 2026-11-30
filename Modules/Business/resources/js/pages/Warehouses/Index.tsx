import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { Building2, CheckCircle2, Plus, Search, Star, Store, Warehouse as WarehouseIcon } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

interface WarehouseItem {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    type: string;
    type_label: string;
    shop_id: number | null;
    shop_name: string | null;
    phone: string | null;
    is_default: boolean;
    is_sellable: boolean;
    status: string;
}

interface WarehousesIndexProps {
    warehouses: {
        data: WarehouseItem[];
    };
    shops: Array<{ id: number; name: string; code: string }>;
    filters: {
        search: string;
        status: string;
        type: string;
        shop_id: string;
    };
    stats: {
        total: number;
        active: number;
        shop: number;
        independent: number;
    };
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Warehouses', href: '/businesses/warehouses' }];

export default function WarehousesIndex({ warehouses, shops, filters, stats, canCreate }: WarehousesIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [type, setType] = useState(filters.type);
    const [shopId, setShopId] = useState(filters.shop_id);

    const applyFilters: FormEventHandler = (e) => {
        e.preventDefault();
        router.get(
            route('business.warehouses.index'),
            { search, status, type, shop_id: shopId },
            { preserveState: true, replace: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Warehouses" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Warehouses</h1>
                        <p className="text-sm text-muted-foreground">Manage shop-linked and independent stock locations.</p>
                    </div>
                    {canCreate && (
                        <Button asChild size="sm" className="gap-1.5 self-start">
                            <Link href={route('business.warehouses.create')}>
                                <Plus className="size-4" aria-hidden="true" />
                                <span>Create Warehouse</span>
                            </Link>
                        </Button>
                    )}
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Warehouses" value={stats.total} icon={WarehouseIcon} color="indigo" />
                    <StatCard title="Active" value={stats.active} icon={CheckCircle2} color="emerald" />
                    <StatCard title="Shop Locations" value={stats.shop} icon={Store} color="blue" />
                    <StatCard title="Independent" value={stats.independent} icon={Building2} color="violet" />
                </div>

                {/* Filters */}
                <form onSubmit={applyFilters} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="relative flex-1 sm:max-w-xs">
                        <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden="true" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name or code..."
                            className="pl-9"
                        />
                    </div>
                    <select
                        value={shopId}
                        onChange={(e) => setShopId(e.target.value)}
                        className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                        aria-label="Filter by shop"
                    >
                        <option value="">All Locations</option>
                        <option value="independent">Independent Only</option>
                        {shops.map((s) => (
                            <option key={s.id} value={String(s.id)}>
                                {s.name} ({s.code})
                            </option>
                        ))}
                    </select>
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                        aria-label="Filter by status"
                    >
                        <option value="">All Statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="archived">Archived</option>
                    </select>
                    <select
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                        className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                        aria-label="Filter by type"
                    >
                        <option value="">All Types</option>
                        <option value="sales_floor">Sales Floor</option>
                        <option value="backroom">Backroom</option>
                        <option value="central_warehouse">Central Warehouse</option>
                        <option value="godown">Godown</option>
                        <option value="cold_storage">Cold Storage</option>
                        <option value="distribution_center">Distribution Center</option>
                        <option value="quarantine">Quarantine</option>
                        <option value="damaged_stock">Damaged Stock</option>
                        <option value="other">Other</option>
                    </select>
                    <Button type="submit" variant="secondary" size="sm">
                        Filter
                    </Button>
                </form>

                {/* Warehouse Grid */}
                {warehouses.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                            <WarehouseIcon className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                            <p className="text-sm font-medium">No warehouses found</p>
                            <p className="mt-1 text-xs text-muted-foreground">Create a shop or independent warehouse to get started.</p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {warehouses.data.map((w) => (
                            <Card key={w.id} className="flex flex-col justify-between">
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <CardTitle className="flex items-center gap-1.5 truncate text-base">
                                                <span className="truncate">{w.name}</span>
                                                {w.is_default && (
                                                    <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Default warehouse" />
                                                )}
                                            </CardTitle>
                                            <CardDescription className="truncate">
                                                {w.code} &middot; {w.type_label}
                                            </CardDescription>
                                        </div>
                                        <Badge variant={w.status === 'active' ? 'secondary' : 'outline'}>
                                            {w.status}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex flex-wrap gap-2 text-xs">
                                        <Badge variant="outline">
                                            {w.shop_name ? `Shop: ${w.shop_name}` : 'Independent'}
                                        </Badge>
                                        <Badge variant={w.is_sellable ? 'secondary' : 'outline'}>
                                            {w.is_sellable ? 'Sellable' : 'Non-sellable'}
                                        </Badge>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button size="sm" variant="outline" asChild>
                                            <Link href={route('business.warehouses.show', w.id)}>Details</Link>
                                        </Button>
                                        {w.shop_id && w.status === 'active' && w.is_sellable && !w.is_default && canCreate && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => router.post(route('business.warehouses.default', w.id))}
                                            >
                                                Set Default
                                            </Button>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
