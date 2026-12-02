import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { Boxes, CheckCircle2, Eye, FileText, Filter, Plus, RotateCcw, Search, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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
    documents: { data: OpeningStockDoc[] };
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
            return <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-400">Draft</Badge>;
        case 'reversed':
            return <Badge className="bg-violet-500/15 text-violet-700 dark:text-violet-400">Reversed</Badge>;
        default:
            return <Badge variant="secondary">{status}</Badge>;
    }
};

export default function OpeningStockIndex({ documents, stats, warehouses, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id);
    const [status, setStatus] = useState(filters.status);
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [detailRow, setDetailRow] = useState<OpeningStockDoc | null>(null);

    const applyFilters = (overrideStatus?: string) => {
        const nextStatus = overrideStatus ?? status;
        if (overrideStatus !== undefined) setStatus(overrideStatus);
        router.get(
            '/grocery/opening-stock',
            {
                search: search || undefined,
                warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
                status: nextStatus !== 'all' ? nextStatus : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const columns: ColumnDef<OpeningStockDoc>[] = [
        { accessorKey: 'reference_number', header: 'Reference', cell: ({ row }) => <span className="font-mono font-medium">{row.original.reference_number}</span> },
        { accessorKey: 'opening_date', header: 'Opening Date' },
        { accessorKey: 'warehouse.name', header: 'Warehouse', cell: ({ row }) => row.original.warehouse?.name ?? '—' },
        { accessorKey: 'items_count', header: 'Lines', cell: ({ row }) => <Badge variant="outline">{row.original.items_count}</Badge> },
        { accessorKey: 'status', header: 'Status', cell: ({ row }) => statusBadge(row.original.status) },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => (
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => { setActiveRowId(row.original.id); setDetailRow(row.original); }}>
                        <Eye className="mr-1 h-3.5 w-3.5" /> Details
                    </Button>
                    <Button variant="ghost" size="sm" asChild>
                        <Link href={`/grocery/opening-stock/${row.original.id}`}>Open</Link>
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Opening Stock" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Opening Stock"
                    description="Initialize warehouse stock balances with historical acquisition costs (separate from purchases)."
                    icon={Boxes}
                    accent="emerald"
                    actions={
                        <Button asChild size="sm">
                            <Link href="/grocery/opening-stock/create">
                                <Plus className="mr-1.5 h-4 w-4" /> New Opening Stock
                            </Link>
                        </Button>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('all')}>
                        <StatCard title="Total Documents" value={stats.total} subtitle="All opening stock vouchers" icon={FileText} color="indigo" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('draft')}>
                        <StatCard title="Drafts" value={stats.draft} subtitle="Pending posting review" icon={Boxes} color="blue" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('posted')}>
                        <StatCard title="Posted Documents" value={stats.posted} subtitle="Active initialized balances" icon={CheckCircle2} color="emerald" />
                    </button>
                    <button type="button" className="rounded-xl text-left" onClick={() => applyFilters('reversed')}>
                        <StatCard title="Reversed" value={stats.reversed} subtitle="Authorized reversals" icon={Undo2} color="violet" />
                    </button>
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-3">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Search reference, notes..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyFilters()} className="pl-9" />
                        </div>
                        <Select value={warehouseId} onValueChange={setWarehouseId}>
                            <SelectTrigger><SelectValue placeholder="All Warehouses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Warehouses</SelectItem>
                                {warehouses.map((w) => <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger><SelectValue placeholder="All Statuses" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="draft">Draft</SelectItem>
                                <SelectItem value="posted">Posted</SelectItem>
                                <SelectItem value="reversed">Reversed</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => applyFilters()}><Filter className="mr-1.5 h-3.5 w-3.5" /> Apply</Button>
                        <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setWarehouseId('all'); setStatus('all'); router.get('/grocery/opening-stock', {}, { preserveState: true, replace: true }); }}>
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
                        </Button>
                    </div>
                </ErpFilterBar>

                {documents.data.length === 0 ? (
                    <EmptyState
                        icon={Boxes}
                        title="No opening stock documents yet"
                        description="Opening Stock is used for initial inventory initialization or migration. Inventory acquired through purchases is already tracked in Current Stock."
                        action={
                            <Button asChild size="sm">
                                <Link href="/grocery/opening-stock/create"><Plus className="mr-1.5 h-4 w-4" /> Create Opening Stock</Link>
                            </Button>
                        }
                    />
                ) : (
                    <DataTable
                        columns={columns}
                        data={documents.data}
                        getRowId={(row) => String(row.id)}
                        activeRowId={activeRowId ? String(activeRowId) : undefined}
                        onRowClick={(row) => setActiveRowId(row.id)}
                    />
                )}
            </div>

            <Dialog open={!!detailRow} onOpenChange={(o) => !o && setDetailRow(null)}>
                <DialogContent className="max-w-xl p-0 overflow-hidden">
                    <DialogHeader className="bg-gradient-to-r from-emerald-600 to-teal-600 p-5 text-white">
                        <DialogTitle className="text-white">{detailRow?.reference_number}</DialogTitle>
                        <div className="text-xs text-white/85">{detailRow?.warehouse?.name} • {detailRow?.opening_date}</div>
                    </DialogHeader>
                    {detailRow && (
                        <div className="space-y-2 p-5 text-sm">
                            <div><strong>Status:</strong> {detailRow.status}</div>
                            <div><strong>Lines:</strong> {detailRow.items_count}</div>
                            <div><strong>Created By:</strong> {detailRow.creator?.name ?? '—'}</div>
                            <div><strong>Posted By:</strong> {detailRow.poster?.name ?? '—'}</div>
                        </div>
                    )}
                    {detailRow && (
                        <DialogFooter className="flex justify-between border-t bg-muted/30 px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => setDetailRow(null)}>Close</Button>
                            <Button size="sm" onClick={() => router.visit(`/grocery/opening-stock/${detailRow.id}`)}>Open Full Document</Button>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
