import { DataTable } from '@/components/data-table';
import { ErpFilterBar } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { Activity, ArrowLeftRight, Boxes, Building2, CheckCircle2, Coins, Eye, LayoutGrid, List, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Star, Store, Warehouse as WarehouseIcon } from 'lucide-react';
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
    warehouses: { data: WarehouseItem[] };
    shops: Array<{ id: number; name: string; code: string }>;
    filters: { search: string; status: string; type: string; shop_id: string };
    stats: { total: number; active: number; shop: number; independent: number };
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Warehouses', href: '/businesses/warehouses' }];

export default function WarehousesIndex({ warehouses, shops, filters, stats, canCreate }: WarehousesIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status || 'all');
    const [shopId, setShopId] = useState(filters.shop_id || 'all');
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailRow, setDetailRow] = useState<WarehouseItem | null>(null);

    const applyFilters = (override?: { status?: string; shop_id?: string }) => {
        const nextStatus = override?.status ?? status;
        const nextShop = override?.shop_id ?? shopId;
        router.get(
            route('business.warehouses.index'),
            {
                search: search || undefined,
                status: nextStatus !== 'all' ? nextStatus : undefined,
                shop_id: nextShop !== 'all' ? nextShop : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const handleSubmit: FormEventHandler = (e) => {
        e.preventDefault();
        applyFilters();
    };

    const columns: ColumnDef<WarehouseItem>[] = [
        {
            accessorKey: 'name',
            header: 'Warehouse',
            cell: ({ row }) => (
                <div>
                    <div className="flex items-center gap-1.5 font-medium">
                        {row.original.name}
                        {row.original.is_default && <Badge className="bg-amber-500/15 text-amber-700">Default</Badge>}
                    </div>
                    {row.original.name_bn && <div className="text-xs text-muted-foreground">{row.original.name_bn}</div>}
                    <div className="font-mono text-[11px] text-muted-foreground">{row.original.code}</div>
                </div>
            ),
        },
        {
            accessorKey: 'shop_name',
            header: 'Ownership',
            cell: ({ row }) => row.original.shop_name ? <Badge variant="outline">{row.original.shop_name}</Badge> : <Badge variant="secondary">Independent</Badge>,
        },
        { accessorKey: 'type_label', header: 'Type' },
        {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }) => <Badge className={row.original.status === 'active' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-500/15 text-slate-700'}>{row.original.status}</Badge>,
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => { setActiveRowId(row.original.id); setDetailRow(row.original); }}>
                        <Eye className="mr-1 h-3.5 w-3.5" /> Details
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={() => setActiveRowId(row.original.id)}><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onClick={() => router.visit(`/businesses/warehouses/${row.original.id}/edit`)}>
                                <Pencil className="mr-2 h-4 w-4" /> Edit Warehouse
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/current-stock?warehouse_id=${row.original.id}`)}>
                                <Boxes className="mr-2 h-4 w-4 text-blue-600" /> View Current Stock
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/inventory/balances?warehouse_id=${row.original.id}`)}>
                                <Boxes className="mr-2 h-4 w-4 text-indigo-600" /> View Stock Balances
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/inventory/movements?warehouse_id=${row.original.id}`)}>
                                <Activity className="mr-2 h-4 w-4 text-emerald-600" /> View Stock Movements
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/valuation?warehouse_id=${row.original.id}`)}>
                                <Coins className="mr-2 h-4 w-4 text-amber-600" /> View Valuation
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => router.visit(`/grocery/stock-transfers/create?source_warehouse_id=${row.original.id}`)}>
                                <ArrowLeftRight className="mr-2 h-4 w-4 text-teal-600" /> Create Transfer Request
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Warehouses" />

            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Warehouses"
                    description="Manage shop-linked and independent stock locations, default warehouses, and inventory access."
                    icon={WarehouseIcon}
                    accent="indigo"
                    actions={
                        <div className="flex items-center gap-2">
                            <div className="flex rounded-lg border p-0.5">
                                <Button variant={viewMode === 'grid' ? 'secondary' : 'ghost'} size="sm" onClick={() => setViewMode('grid')}>
                                    <LayoutGrid className="mr-1.5 h-3.5 w-3.5" /> Grid
                                </Button>
                                <Button variant={viewMode === 'table' ? 'secondary' : 'ghost'} size="sm" onClick={() => setViewMode('table')}>
                                    <List className="mr-1.5 h-3.5 w-3.5" /> Table
                                </Button>
                            </div>
                            {canCreate && (
                                <Button asChild size="sm">
                                    <Link href={route('business.warehouses.create')}>
                                        <Plus className="mr-1.5 h-4 w-4" /> Create Warehouse
                                    </Link>
                                </Button>
                            )}
                        </div>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    <button type="button" className="rounded-xl text-left" onClick={() => { setStatus('all'); setShopId('all'); applyFilters({ status: 'all', shop_id: 'all' }); }}>
                        <StatCard title="Total Warehouses" value={stats.total} subtitle="All authorized locations" icon={WarehouseIcon} color="indigo" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => { setStatus('active'); applyFilters({ status: 'active' }); }}>
                        <StatCard title="Active Warehouses" value={stats.active} subtitle="Operational storage sites" icon={CheckCircle2} color="emerald" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => { setShopId(shops[0]?.id ? String(shops[0].id) : 'all'); applyFilters({ shop_id: shops[0]?.id ? String(shops[0].id) : 'all' }); }}>
                        <StatCard title="Shop-Linked" value={stats.shop} subtitle="Assigned to retail branches" icon={Store} color="blue" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => { setShopId('independent'); applyFilters({ shop_id: 'independent' }); }}>
                        <StatCard title="Independent" value={stats.independent} subtitle="Central / distribution hubs" icon={Building2} color="violet" />
                    </button>
                </div>

                <ErpFilterBar>
                    <form onSubmit={handleSubmit} className="grid flex-1 gap-3 sm:grid-cols-3">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Search name, Bangla, code..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
                        </div>
                        <Select value={shopId} onValueChange={setShopId}>
                            <SelectTrigger><SelectValue placeholder="All Ownership" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Ownership</SelectItem>
                                <SelectItem value="independent">Independent Warehouses</SelectItem>
                                {shops.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger><SelectValue placeholder="All Statuses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                            </SelectContent>
                        </Select>
                    </form>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => applyFilters()}>Apply</Button>
                        <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setStatus('all'); setShopId('all'); router.get(route('business.warehouses.index')); }}>
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                </ErpFilterBar>

                {viewMode === 'grid' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {warehouses.data.map((wh) => (
                            <Card key={wh.id} className="flex flex-col justify-between transition-shadow hover:shadow-md">
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <CardTitle className="flex items-center gap-1.5 text-base">
                                                {wh.name}
                                                {wh.is_default && <Star className="h-4 w-4 fill-amber-400 text-amber-500" />}
                                            </CardTitle>
                                            <CardDescription className="font-mono text-xs">{wh.code} • {wh.type_label}</CardDescription>
                                        </div>
                                        <Badge className={wh.status === 'active' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-500/15 text-slate-700'}>{wh.status}</Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    <div className="flex flex-wrap gap-1.5">
                                        <Badge variant="outline">{wh.shop_name ?? 'Independent Warehouse'}</Badge>
                                        <Badge variant="secondary">{wh.is_sellable ? 'Saleable' : 'Restricted'}</Badge>
                                    </div>
                                    <div className="flex items-center justify-between border-t pt-3">
                                        <Button variant="outline" size="sm" onClick={() => setDetailRow(wh)}>
                                            <Eye className="mr-1.5 h-3.5 w-3.5" /> Details
                                        </Button>
                                        <div className="flex gap-1.5">
                                            <Button variant="ghost" size="sm" asChild>
                                                <Link href={`/grocery/current-stock?warehouse_id=${wh.id}`}>View Stock</Link>
                                            </Button>
                                            <Button variant="ghost" size="sm" asChild>
                                                <Link href={`/businesses/warehouses/${wh.id}/edit`}>Edit</Link>
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <DataTable
                        columns={columns}
                        data={warehouses.data}
                        getRowId={(row) => String(row.id)}
                        activeRowId={activeRowId ? String(activeRowId) : undefined}
                        onRowClick={(row) => setActiveRowId(row.id)}
                    />
                )}
            </div>

            <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
                <DialogContent className="max-w-2xl p-0 overflow-hidden">
                    <DialogHeader className="bg-gradient-to-r from-indigo-600 to-blue-600 p-5 text-white">
                        <DialogTitle className="text-white">{detailRow?.name} ({detailRow?.code})</DialogTitle>
                        <div className="text-xs text-white/85">{detailRow?.type_label} • {detailRow?.shop_name ?? 'Independent Warehouse'}</div>
                    </DialogHeader>
                    {detailRow && (
                        <div className="grid gap-3 p-5 text-sm sm:grid-cols-2">
                            <div><span className="text-muted-foreground">Bangla Name:</span> <strong>{detailRow.name_bn || '—'}</strong></div>
                            <div><span className="text-muted-foreground">Status:</span> <strong>{detailRow.status}</strong></div>
                            <div><span className="text-muted-foreground">Default:</span> <strong>{detailRow.is_default ? 'Yes' : 'No'}</strong></div>
                            <div><span className="text-muted-foreground">Saleable:</span> <strong>{detailRow.is_sellable ? 'Yes' : 'Restricted'}</strong></div>
                            <div><span className="text-muted-foreground">Phone:</span> <strong>{detailRow.phone || '—'}</strong></div>
                        </div>
                    )}
                    {detailRow && (
                        <DialogFooter className="flex flex-wrap justify-between gap-2 border-t bg-muted/30 px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => setDetailRow(null)}>Close</Button>
                            <div className="flex flex-wrap gap-2">
                                <Button variant="outline" size="sm" onClick={() => router.visit(`/grocery/current-stock?warehouse_id=${detailRow.id}`)}>View Current Stock</Button>
                                <Button variant="outline" size="sm" onClick={() => router.visit(`/grocery/inventory/balances?warehouse_id=${detailRow.id}`)}>View Balances</Button>
                                <Button size="sm" onClick={() => router.visit(`/grocery/stock-transfers/create?source_warehouse_id=${detailRow.id}`)}>New Transfer</Button>
                            </div>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
