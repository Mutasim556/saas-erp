import { Head, Link, router } from '@inertiajs/react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Eye, FileText, Pencil, Plus, RotateCcw, Search, ShoppingBag, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable, DataTableColumnHeader, useActiveRow } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar } from '@/components/erp-ui';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { PageHeader } from '@/components/page-header';
import { type PaginationMeta } from '@/components/ServerPagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    invoices: PaginationMeta & { data: any[] };
    stats: { total: number; draft: number; cancelled: number };
    filters: { search: string; status: string; per_page?: number };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Purchase List', href: '/grocery/purchases' },
];

export default function PurchasesIndex({ invoices, stats, filters }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [perPage, setPerPage] = useState<number>(filters.per_page || invoices.per_page || 10);
    const { activeRowId, activateRow } = useActiveRow<number>();

    const navigateWithFilters = (page = 1, nextStatus = status, nextPerPage = perPage) => {
        router.get(
            '/grocery/purchases',
            {
                search: search || undefined,
                status: nextStatus !== 'all' ? nextStatus : undefined,
                per_page: nextPerPage,
                page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        router.get('/grocery/purchases', { per_page: perPage }, { preserveState: true, replace: true });
    };

    const columns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'invoice_number',
                accessorKey: 'invoice_number',
                meta: { label: 'Invoice #' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice #" />,
                cell: ({ row }) => {
                    const inv = row.original;
                    return (
                        <Link
                            href={`/grocery/purchases/${inv.id}`}
                            onClick={() => activateRow(inv.id)}
                            className="font-mono font-medium text-primary hover:underline"
                        >
                            {inv.invoice_number}
                        </Link>
                    );
                },
            },
            {
                id: 'supplier',
                accessorFn: (r) => r.supplier?.name ?? '—',
                meta: { label: 'Supplier' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Supplier" />,
                cell: ({ row }) => <span className="font-medium">{row.original.supplier?.name ?? '—'}</span>,
            },
            {
                id: 'warehouse',
                accessorFn: (r) => r.receiving_warehouse?.name ?? '—',
                meta: { label: 'Warehouse' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Warehouse" />,
                cell: ({ row }) => (
                    <span className="text-xs text-muted-foreground">{row.original.receiving_warehouse?.name ?? '—'}</span>
                ),
            },
            {
                id: 'invoice_date',
                accessorKey: 'invoice_date',
                meta: { label: 'Invoice Date' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice Date" />,
                cell: ({ row }) => <span className="whitespace-nowrap">{row.original.invoice_date}</span>,
            },
            {
                id: 'payment_arrangement',
                accessorKey: 'payment_arrangement',
                meta: { label: 'Payment' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Payment" />,
                cell: ({ row }) => <span className="text-xs uppercase">{row.original.payment_arrangement}</span>,
            },
            {
                id: 'document_status',
                accessorKey: 'document_status',
                meta: { label: 'Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
                cell: ({ row }) => (
                    <Badge variant={row.original.document_status === 'cancelled' ? 'destructive' : 'outline'} className="capitalize">
                        {row.original.document_status}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                enableHiding: false,
                enableSorting: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const inv = row.original;
                    return (
                        <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" title="View Invoice" asChild onClick={() => activateRow(inv.id)}>
                                <Link href={`/grocery/purchases/${inv.id}`}>
                                    <Eye className="h-4 w-4" />
                                </Link>
                            </Button>
                            {inv.document_status === 'draft' && (
                                <Button variant="ghost" size="icon" title="Edit Draft" asChild onClick={() => activateRow(inv.id)}>
                                    <Link href={`/grocery/purchases/${inv.id}/edit`}>
                                        <Pencil className="h-4 w-4" />
                                    </Link>
                                </Button>
                            )}
                        </div>
                    );
                },
            },
        ],
        [activateRow],
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Purchase List" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Purchase Invoices"
                    description="Manage purchase invoice headers, supplier references, receiving warehouses, and drafts."
                    icon={ShoppingBag}
                    accent="indigo"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{invoices.total} Documents</Badge>}
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/purchases/export">
                                    <Download className="mr-2 h-4 w-4" />
                                    Export CSV
                                </a>
                            </Button>
                            <Button size="sm" asChild>
                                <Link href="/grocery/purchases/create">
                                    <Plus className="mr-2 h-4 w-4" />
                                    New Purchase
                                </Link>
                            </Button>
                        </>
                    }
                />

                <MetricCardGrid columns={3}>
                    <MetricCard
                        index={0}
                        title="Total Documents"
                        value={stats.total}
                        subtitle="All purchase invoices"
                        icon={ShoppingBag}
                        color="emerald"
                        active={status === 'all'}
                        onClick={resetFilters}
                    />
                    <MetricCard
                        index={1}
                        title="Active Drafts"
                        value={stats.draft}
                        subtitle="Pending posting"
                        icon={FileText}
                        color="indigo"
                        active={status === 'draft'}
                        onClick={() => {
                            const next = status === 'draft' ? 'all' : 'draft';
                            setStatus(next);
                            navigateWithFilters(1, next);
                        }}
                    />
                    <MetricCard
                        index={2}
                        title="Cancelled"
                        value={stats.cancelled}
                        subtitle="Voided drafts"
                        icon={XCircle}
                        color="rose"
                        active={status === 'cancelled'}
                        onClick={() => {
                            const next = status === 'cancelled' ? 'all' : 'cancelled';
                            setStatus(next);
                            navigateWithFilters(1, next);
                        }}
                    />
                </MetricCardGrid>

                <ErpFilterBar>
                    <div className="grid w-full gap-3 sm:grid-cols-3">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search invoice #, supplier..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && navigateWithFilters(1)}
                                className="pl-9"
                            />
                        </div>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="draft">Draft</SelectItem>
                                <SelectItem value="posted">Posted</SelectItem>
                                <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                        <div className="flex items-center justify-end gap-2">
                            <Button size="sm" onClick={() => navigateWithFilters(1)}>
                                Filter
                            </Button>
                            <Button size="sm" variant="ghost" onClick={resetFilters}>
                                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                Clear
                            </Button>
                        </div>
                    </div>
                </ErpFilterBar>

                {invoices.data.length === 0 ? (
                    <EmptyState
                        icon={ShoppingBag}
                        title="No purchase invoices found"
                        description="Create your first purchase invoice to record supplier goods and costs."
                        action={
                            <Button asChild>
                                <Link href="/grocery/purchases/create">
                                    <Plus className="mr-2 h-4 w-4" />
                                    New Purchase
                                </Link>
                            </Button>
                        }
                    />
                ) : (
                    <DataTable
                        tableId="grocery_purchases_directory"
                        columns={columns}
                        data={invoices.data}
                        getRowId={(row) => String(row.id)}
                        manualPagination={invoices.last_page !== undefined}
                        paginationMeta={invoices.last_page !== undefined ? invoices : undefined}
                        onPageChange={(p) => navigateWithFilters(p, status, perPage)}
                        onPerPageChange={(n) => {
                            setPerPage(n);
                            navigateWithFilters(1, status, n);
                        }}
                        defaultColumnPinning={{ left: ['invoice_number'], right: ['actions'] }}
                        activeRowId={activeRowId}
                    />
                )}
            </div>
        </AppLayout>
    );
}
