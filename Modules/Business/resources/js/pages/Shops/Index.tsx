import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, PauseCircle, Plus, Search, Star, Store } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

interface ShopItem {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    slug: string;
    type: string;
    phone: string | null;
    email: string | null;
    division: string | null;
    district: string | null;
    logo_url: string | null;
    is_primary: boolean;
    status: string;
    is_current: boolean;
}

interface ShopsIndexProps {
    shops: {
        data: ShopItem[];
    };
    filters: {
        search: string;
        status: string;
        type: string;
    };
    stats: {
        total: number;
        active: number;
        inactive: number;
    };
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Shops', href: '/businesses/shops' }];

export default function ShopsIndex({ shops, filters, stats, canCreate }: ShopsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [type, setType] = useState(filters.type);

    const applyFilters: FormEventHandler = (e) => {
        e.preventDefault();
        router.get(route('business.shops.index'), { search, status, type }, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Shops" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Shops</h1>
                        <p className="text-sm text-muted-foreground">Manage outlets and retail locations for your business.</p>
                    </div>
                    {canCreate && (
                        <Button asChild size="sm" className="gap-1.5 self-start">
                            <Link href={route('business.shops.create')}>
                                <Plus className="size-4" aria-hidden="true" />
                                <span>Create Shop</span>
                            </Link>
                        </Button>
                    )}
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <StatCard title="Total Shops" value={stats.total} icon={Store} color="indigo" />
                    <StatCard title="Active Shops" value={stats.active} icon={CheckCircle2} color="emerald" />
                    <StatCard title="Inactive Shops" value={stats.inactive} icon={PauseCircle} color="amber" />
                </div>

                {/* Filters */}
                <form onSubmit={applyFilters} className="flex flex-col gap-3 sm:flex-row sm:items-center">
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
                        <option value="retail">Retail</option>
                        <option value="wholesale">Wholesale</option>
                        <option value="both">Both</option>
                    </select>
                    <Button type="submit" variant="secondary" size="sm">
                        Filter
                    </Button>
                </form>

                {/* Shop Grid */}
                {shops.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                            <Store className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                            <p className="text-sm font-medium">No shops found</p>
                            <p className="mt-1 text-xs text-muted-foreground">Create your first shop to start managing outlets.</p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {shops.data.map((shop) => (
                            <Card key={shop.id} className="flex flex-col justify-between">
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <CardTitle className="flex items-center gap-1.5 truncate text-base">
                                                <span className="truncate">{shop.name}</span>
                                                {shop.is_primary && (
                                                    <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Primary shop" />
                                                )}
                                            </CardTitle>
                                            <CardDescription className="truncate">
                                                {shop.code} &middot; {shop.type}
                                            </CardDescription>
                                        </div>
                                        <Badge variant={shop.status === 'active' ? 'secondary' : 'outline'}>
                                            {shop.status}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="text-xs text-muted-foreground">
                                        {shop.district || shop.division ? `${shop.district ?? ''} ${shop.division ?? ''}` : 'No location set'}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {shop.status === 'active' && (
                                            <Button
                                                size="sm"
                                                variant={shop.is_current ? 'secondary' : 'default'}
                                                onClick={() => router.post(route('business.shops.switch', shop.id))}
                                            >
                                                {shop.is_current ? 'Current Shop' : 'Switch'}
                                            </Button>
                                        )}
                                        <Button size="sm" variant="outline" asChild>
                                            <Link href={route('business.shops.show', shop.id)}>Details</Link>
                                        </Button>
                                        {shop.status === 'active' && !shop.is_primary && canCreate && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => router.post(route('business.shops.primary', shop.id))}
                                            >
                                                Set Primary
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
