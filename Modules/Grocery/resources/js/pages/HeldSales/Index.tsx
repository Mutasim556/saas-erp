import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import { type ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Clock, Eye, PauseCircle, Play, Plus, Printer, RotateCcw, ShieldAlert, Trash2, UserCheck, Wallet } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';

const HeldSalePreviewDialog = lazy(() => import('../../components/pos/HeldSalePreviewDialog'));
import { DataTable } from '@/components/data-table/DataTable';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '../../components/pos/PosTypes';
import { HeldSaleDetailsDialog } from '../../components/sales/HeldSaleDetailsDialog';
import { HeldSaleDeleteDialog } from '../../components/pos/HeldSaleDeleteDialog';

interface HeldSaleRow {
    id: number;
    hold_number: string;
    draft_reference: string | null;
    hold_note: string | null;
    customer_name: string | null;
    customer_phone: string | null;
    items_count: number;
    estimated_total: string;
    status: string;
    held_at: string | null;
    shop?: { id: number; name: string } | null;
    warehouse?: { id: number; name: string } | null;
    held_by?: { id: number; name: string } | null;
    sale_invoice?: { id: number; invoice_number: string } | null;
}

interface Props {
    heldSales: {
        data: HeldSaleRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from?: number | null;
        to?: number | null;
    };
    kpis: {
        active_held: number;
        total_held_value: string;
        my_held_sales: number;
        resumed_today: number;
        completed_today: number;
        expired_sales: number;
    };
    filters: {
        tab: string;
        search: string;
        shop_id: string;
        per_page: number;
    };
    shops: Array<{ id: number; name: string }>;
}

const TABS = [
    { key: 'all', label: 'All Held Sales' },
    { key: 'my', label: 'My Held Sales' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'expired', label: 'Expired' },
] as const;

export default function HeldSalesIndex({ heldSales, kpis, filters, shops }: Props) {
    const [tab, setTab] = useState(filters.tab ?? 'all');
    const [search, setSearch] = useState(filters.search ?? '');
    const [shopId, setShopId] = useState(filters.shop_id ?? 'all');
    const [activeId, setActiveId] = useState<number | null>(null);
    const [detailsId, setDetailsId] = useState<number | null>(null);
    const [previewId, setPreviewId] = useState<number | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
    const [restoringId, setRestoringId] = useState<number | null>(null);
    const [resumingId, setResumingId] = useState<number | null>(null);
    const [resumeError, setResumeError] = useState<string | null>(null);

    const handleRestoreFromTrash = async (id: number) => {
        if (restoringId !== null) return;
        setActiveId(id);
        setRestoringId(id);
        try {
            await axios.post(`/grocery/pos/held-sales/${id}/restore`);
            router.reload({ only: ['heldSales', 'kpis'], preserveScroll: true });
        } catch (err: any) {
            setResumeError(err?.response?.data?.message || 'Unable to restore held sale.');
        } finally {
            setRestoringId(null);
        }
    };

    const handleResumeFromList = async (id: number) => {
        if (resumingId !== null) return;
        setActiveId(id);
        setResumingId(id);
        setResumeError(null);
        try {
            await axios.post(`/grocery/pos/held-sales/${id}/resume`);
            router.visit(`/grocery/pos?held_sale_id=${id}`);
        } catch (err: any) {
            setResumeError(err?.response?.data?.message || err?.message || 'Unable to resume held sale.');
            setResumingId(null);
        }
    };

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/held-sales',
            {
                tab: overrides.tab ?? tab,
                search: overrides.search ?? search,
                shop_id: overrides.shop_id ?? shopId,
                per_page: overrides.per_page ?? filters.per_page,
                page: overrides.page ?? 1,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const columns = useMemo<ColumnDef<HeldSaleRow>[]>(
        () => [
            {
                accessorKey: 'hold_number',
                header: 'Held Ref',
                cell: ({ row }) => (
                    <div>
                        <div className="font-mono font-bold text-indigo-700 dark:text-indigo-300">{row.original.hold_number}</div>
                        {row.original.hold_note && <div className="text-[11px] text-muted-foreground truncate max-w-[160px]">{row.original.hold_note}</div>}
                    </div>
                ),
            },
            {
                id: 'customer',
                header: 'Customer',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.customer_name ?? 'Walk-in'}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">{row.original.customer_phone ?? '—'}</div>
                    </div>
                ),
            },
            {
                accessorKey: 'items_count',
                header: 'Items',
                cell: ({ row }) => <span className="font-mono">{row.original.items_count}</span>,
            },
            {
                accessorKey: 'estimated_total',
                header: 'Held Total',
                cell: ({ row }) => <span className="font-mono font-bold">{formatBdt(row.original.estimated_total)}</span>,
            },
            {
                id: 'shop',
                header: 'Shop / Cashier',
                cell: ({ row }) => (
                    <div className="text-xs">
                        <div>{row.original.shop?.name ?? '—'}</div>
                        <div className="text-[11px] text-muted-foreground">{row.original.held_by?.name ?? '—'}</div>
                    </div>
                ),
            },
            {
                accessorKey: 'held_at',
                header: 'Held At',
                cell: ({ row }) => <span className="font-mono text-xs">{String(row.original.held_at ?? '').slice(0, 16).replace('T', ' ')}</span>,
            },
            {
                accessorKey: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <Badge variant="outline" className="capitalize">
                        {String(row.original.status).replace(/_/g, ' ')}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                header: 'Actions',
                cell: ({ row }) => (
                    <div className="flex items-center gap-1">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                setActiveId(row.original.id);
                                setPreviewId(row.original.id);
                            }}
                        >
                            <Printer className="mr-1 h-3.5 w-3.5" /> Preview
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                setActiveId(row.original.id);
                                setDetailsId(row.original.id);
                            }}
                        >
                            <Eye className="mr-1 h-3.5 w-3.5" /> Details
                        </Button>
                        {tab !== 'trash' && ['held', 'in_progress'].includes(row.original.status) && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={resumingId !== null}
                                onClick={() => void handleResumeFromList(row.original.id)}
                                className="bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                                <Play className="mr-1 h-3.5 w-3.5" />
                                {resumingId === row.original.id ? 'Resuming...' : row.original.status === 'in_progress' ? 'Continue' : 'Resume'}
                            </Button>
                        )}
                        {tab !== 'trash' && row.original.status !== 'completed' && (
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                title="Delete Held Sale"
                                aria-label={`Delete ${row.original.hold_number}`}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => {
                                    setActiveId(row.original.id);
                                    setDeleteTarget(row.original);
                                }}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        )}
                        {tab === 'trash' && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={restoringId !== null}
                                onClick={() => void handleRestoreFromTrash(row.original.id)}
                            >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                {restoringId === row.original.id ? 'Restoring...' : 'Restore'}
                            </Button>
                        )}
                    </div>
                ),
            },
        ],
        [],
    );

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Held Sales', href: '/grocery/held-sales' },
            ]}
        >
            <Head title="Held Sales" />

            <div className="space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">Held Sales</h1>
                        <p className="text-xs text-muted-foreground">
                            Manage parked POS carts, resume held sales, inspect hold history, and prevent duplicate or lost transactions.
                        </p>
                    </div>
                    <Button type="button" size="sm" asChild className="bg-indigo-600 text-white hover:bg-indigo-700">
                        <Link href="/grocery/pos">
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> Open POS
                        </Link>
                    </Button>
                </div>

                <MetricCardGrid columns={6}>
                    <MetricCard index={0} title="Active Held Sales" value={String(kpis.active_held)} subtitle="Held & in progress" icon={PauseCircle} color="violet" active={tab === 'held'} onClick={() => navigateWith({ tab: tab === 'held' ? 'all' : 'held', page: 1 })} />
                    <MetricCard index={1} title="Total Held Value" value={formatBdt(kpis.total_held_value)} subtitle="Estimated draft total" icon={Wallet} color="blue" />
                    <MetricCard index={2} title="My Held Sales" value={String(kpis.my_held_sales)} subtitle="Held by me" icon={UserCheck} color="teal" active={tab === 'my'} onClick={() => navigateWith({ tab: tab === 'my' ? 'all' : 'my', page: 1 })} />
                    <MetricCard index={3} title="Resumed Today" value={String(kpis.resumed_today)} subtitle="Claimed today" icon={Clock} color="amber" active={tab === 'in_progress'} onClick={() => navigateWith({ tab: tab === 'in_progress' ? 'all' : 'in_progress', page: 1 })} />
                    <MetricCard index={4} title="Completed Today" value={String(kpis.completed_today)} subtitle="Checked out today" icon={CheckCircle2} color="emerald" active={tab === 'completed'} onClick={() => navigateWith({ tab: tab === 'completed' ? 'all' : 'completed', page: 1 })} />
                    <MetricCard index={5} title="Expired Sales" value={String(kpis.expired_sales)} subtitle="Past expiry" icon={ShieldAlert} color="rose" active={tab === 'expired'} onClick={() => navigateWith({ tab: tab === 'expired' ? 'all' : 'expired', page: 1 })} />
                </MetricCardGrid>

                <div className="flex flex-wrap items-center gap-1.5">
                    {TABS.map((t) => (
                        <Button
                            key={t.key}
                            type="button"
                            size="sm"
                            variant={tab === t.key ? 'default' : 'outline'}
                            className="h-8 text-xs"
                            onClick={() => {
                                setTab(t.key);
                                applyFilters({ tab: t.key, page: 1 });
                            }}
                        >
                            {t.label}
                        </Button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyFilters({ search, page: 1 })}
                        placeholder="Search hold ref, note, customer name or phone..."
                        className="h-8 max-w-xs text-xs"
                    />
                    <select
                        value={shopId}
                        onChange={(e) => {
                            setShopId(e.target.value);
                            applyFilters({ shop_id: e.target.value, page: 1 });
                        }}
                        className="h-8 rounded-md border bg-background px-2 text-xs"
                    >
                        <option value="all">All Shops</option>
                        {shops.map((s) => (
                            <option key={s.id} value={String(s.id)}>{s.name}</option>
                        ))}
                    </select>
                    <Button type="button" size="sm" variant="secondary" className="h-8 text-xs" onClick={() => applyFilters({ page: 1 })}>
                        Apply
                    </Button>
                </div>

                <DataTable
                    tableId="grocery-held-sales"
                    columns={columns}
                    data={heldSales.data}
                    getRowId={(r: HeldSaleRow) => String(r.id)}
                    activeRowId={activeId ? String(activeId) : null}
                    manualPagination={true}
                    paginationMeta={{
                        current_page: heldSales.current_page,
                        last_page: heldSales.last_page,
                        per_page: heldSales.per_page,
                        total: heldSales.total,
                        from: heldSales.from ?? null,
                        to: heldSales.to ?? null,
                    }}
                    onPageChange={(page) => applyFilters({ page })}
                    onPerPageChange={(per_page) => applyFilters({ per_page, page: 1 })}
                />
            </div>

            <HeldSaleDetailsDialog
                open={detailsId !== null}
                onOpenChange={(v) => {
                    if (!v) setDetailsId(null);
                }}
                heldSaleId={detailsId}
                onMutated={() => applyFilters({ page: heldSales.current_page })}
            />

            <Suspense fallback={null}>
                <HeldSalePreviewDialog
                    open={previewId !== null}
                    onOpenChange={(v) => {
                        if (!v) setPreviewId(null);
                    }}
                    heldSaleId={previewId}
                />
            </Suspense>

            <HeldSaleDeleteDialog
                open={deleteTarget !== null}
                onOpenChange={(v) => {
                    if (!v) setDeleteTarget(null);
                }}
                heldSale={deleteTarget}
                onDeleted={() => router.reload({ only: ['heldSales', 'kpis'], preserveScroll: true })}
            />
        </AppLayout>
    );
}
