import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    ArrowRightLeft,
    ChevronDown,
    ChevronUp,
    Coins,
    Download,
    Eye,
    FilterX,
    Layers,
    Plus,
    RotateCcw,
    ShieldAlert,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '../../components/pos/PosTypes';
import { SalesReturnDetailsDialog } from '../../components/sales/SalesReturnDetailsDialog';
import { SalesReturnPreviewDialog } from '../../components/sales/SalesReturnPreviewDialog';

interface SalesReturnRow {
    id: number;
    draft_reference: string | null;
    return_number: string | null;
    return_date: string;
    document_status: string;
    refund_status: string;
    approval_status?: string;
    reason_code: string;
    lines_count?: number;
    total_return_entitlement: string;
    cash_refund_amount: string;
    electronic_refund_amount: string;
    due_reduction_amount: string;
    advance_restored_amount: string;
    new_advance_created_amount: string;
    exchange_credit_applied_amount: string;
    sale_invoice?: { id: number; invoice_number: string; final_total: string } | null;
    exchange_sale_invoice?: { id: number; invoice_number: string } | null;
    customer?: { id: number; name: string; customer_code: string; primary_phone?: string | null } | null;
    shop?: { id: number; name: string } | null;
    receiving_warehouse?: { id: number; name: string } | null;
    operator?: { id: number; name: string } | null;
}

interface Props {
    returns: {
        data: SalesReturnRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from?: number | null;
        to?: number | null;
    };
    kpis: {
        total_returns: number;
        posted_returns: number;
        draft_returns: number;
        total_entitlement: string;
        cash_refunded: string;
        electronic_refunded: string;
        cash_and_elec_refunded: string;
        due_adjustments: string;
        advance_restored: string;
        new_advance_credits: string;
        exchange_credits: string;
        due_and_advance_adjusted: string;
        pending_refunds: string;
        pending_approvals: number;
        saleable_conditions_count: number;
        restricted_conditions_count: number;
        restored_cost_total: string | null;
        impaired_cost_total: string | null;
    };
    filters: {
        search: string;
        status: string;
        refund_status: string;
        approval_status: string;
        reason_code: string;
        condition_type: string;
        shop_id: string;
        warehouse_id: string;
        operator_id: string;
        customer_id: string;
        refund_method_id: string;
        date_preset: string;
        date_from: string | null;
        date_to: string | null;
        per_page: number;
    };
    filterOptions: {
        shops: Array<{ id: number; name: string }>;
        warehouses: Array<{ id: number; name: string }>;
        operators: Array<{ id: number; name: string }>;
        paymentMethods: Array<{ id: number; name: string }>;
    };
    canViewCost: boolean;
}

const DATE_PRESETS = [
    { key: 'all', label: 'All Dates' },
    { key: 'today', label: 'Today' },
    { key: 'yesterday', label: 'Yesterday' },
    { key: 'this_week', label: 'This Week' },
    { key: 'this_month', label: 'This Month' },
    { key: 'last_month', label: 'Last Month' },
    { key: 'custom', label: 'Custom' },
] as const;

export default function SalesReturnsIndex({ returns, kpis, filters, filterOptions, canViewCost }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? 'all');
    const [refundStatus, setRefundStatus] = useState(filters.refund_status ?? 'all');
    const [approvalStatus, setApprovalStatus] = useState(filters.approval_status ?? 'all');
    const [reasonCode, setReasonCode] = useState(filters.reason_code ?? 'all');
    const [conditionType, setConditionType] = useState(filters.condition_type ?? 'all');
    const [shopId, setShopId] = useState(filters.shop_id ?? 'all');
    const [warehouseId, setWarehouseId] = useState(filters.warehouse_id ?? 'all');
    const [operatorId, setOperatorId] = useState(filters.operator_id ?? 'all');
    const [refundMethodId, setRefundMethodId] = useState(filters.refund_method_id ?? 'all');
    const [datePreset, setDatePreset] = useState(filters.date_preset ?? 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
    const [dateTo, setDateTo] = useState(filters.date_to ?? '');
    const [showSecondaryKpis, setShowSecondaryKpis] = useState(false);

    const [activeId, setActiveId] = useState<number | null>(null);
    const [detailsId, setDetailsId] = useState<number | null>(null);
    const [previewReturn, setPreviewReturn] = useState<any>(null);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/grocery/sales-returns',
            {
                search: overrides.search ?? search,
                status: overrides.status ?? status,
                refund_status: overrides.refund_status ?? refundStatus,
                approval_status: overrides.approval_status ?? approvalStatus,
                reason_code: overrides.reason_code ?? reasonCode,
                condition_type: overrides.condition_type ?? conditionType,
                shop_id: overrides.shop_id ?? shopId,
                warehouse_id: overrides.warehouse_id ?? warehouseId,
                operator_id: overrides.operator_id ?? operatorId,
                refund_method_id: overrides.refund_method_id ?? refundMethodId,
                date_preset: overrides.date_preset ?? datePreset,
                date_from: overrides.date_from ?? (dateFrom || undefined),
                date_to: overrides.date_to ?? (dateTo || undefined),
                per_page: overrides.per_page ?? filters.per_page,
                page: overrides.page ?? 1,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        setRefundStatus('all');
        setApprovalStatus('all');
        setReasonCode('all');
        setConditionType('all');
        setShopId('all');
        setWarehouseId('all');
        setOperatorId('all');
        setRefundMethodId('all');
        setDatePreset('all');
        setDateFrom('');
        setDateTo('');
        router.get('/grocery/sales-returns', { per_page: filters.per_page }, { preserveState: true, preserveScroll: true, replace: true });
    };

    const advanceAndExchangeTotal =
        Number(kpis.advance_restored || 0) + Number(kpis.new_advance_credits || 0) + Number(kpis.exchange_credits || 0);

    const columns = useMemo<ColumnDef<SalesReturnRow>[]>(
        () => [
            {
                accessorKey: 'return_number',
                header: 'Return Ref',
                cell: ({ row }) => (
                    <div>
                        <div className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                            {row.original.return_number || row.original.draft_reference}
                        </div>
                        <div className="text-[11px] text-muted-foreground">{row.original.lines_count ?? 0} line(s)</div>
                    </div>
                ),
            },
            {
                id: 'invoice',
                header: 'Original Invoice',
                cell: ({ row }) => (
                    <div>
                        <div className="font-mono">{row.original.sale_invoice?.invoice_number ?? '—'}</div>
                        {row.original.exchange_sale_invoice && (
                            <div className="text-[10px] font-mono text-violet-600 dark:text-violet-400">
                                Exch: {row.original.exchange_sale_invoice.invoice_number}
                            </div>
                        )}
                    </div>
                ),
            },
            {
                accessorKey: 'return_date',
                header: 'Date',
                cell: ({ row }) => String(row.original.return_date).slice(0, 10),
            },
            {
                id: 'customer',
                header: 'Customer',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.customer?.name ?? 'Walk-in'}</div>
                        <div className="text-[11px] text-muted-foreground">
                            {row.original.customer?.primary_phone || row.original.customer?.customer_code}
                        </div>
                    </div>
                ),
            },
            {
                accessorKey: 'total_return_entitlement',
                header: 'Entitlement',
                cell: ({ row }) => <span className="font-mono font-bold">{formatBdt(row.original.total_return_entitlement)}</span>,
            },
            {
                id: 'refund_out',
                header: 'Refund Paid',
                cell: ({ row }) => (
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                        {formatBdt(Number(row.original.cash_refund_amount || 0) + Number(row.original.electronic_refund_amount || 0))}
                    </span>
                ),
            },
            {
                accessorKey: 'due_reduction_amount',
                header: 'Due Adj.',
                cell: ({ row }) => <span className="font-mono text-rose-700 dark:text-rose-400">{formatBdt(row.original.due_reduction_amount)}</span>,
            },
            {
                id: 'adv_exch',
                header: 'Adv / Exch',
                cell: ({ row }) => (
                    <span className="font-mono text-violet-700 dark:text-violet-400">
                        {formatBdt(
                            Number(row.original.advance_restored_amount || 0) +
                                Number(row.original.new_advance_created_amount || 0) +
                                Number(row.original.exchange_credit_applied_amount || 0),
                        )}
                    </span>
                ),
            },
            {
                accessorKey: 'document_status',
                header: 'Status',
                cell: ({ row }) => (
                    <div className="flex flex-col gap-1">
                        <Badge variant="outline" className="w-fit capitalize">
                            {row.original.document_status.replace(/_/g, ' ')}
                        </Badge>
                        <span className="text-[10px] capitalize text-muted-foreground">
                            {String(row.original.refund_status).replace(/_/g, ' ')}
                        </span>
                    </div>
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
                                setDetailsId(row.original.id);
                            }}
                        >
                            <Eye className="mr-1 h-3.5 w-3.5" />
                            Details
                        </Button>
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
                { title: 'Sales Returns', href: '/grocery/sales-returns' },
            ]}
        >
            <Head title="Sales Returns" />

            <div className="space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">Sales Returns & Exchanges</h1>
                        <p className="text-xs text-muted-foreground">
                            Manage posted customer returns, cash & electronic refunds, due reductions, advance restorations, and stock recovery.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowSecondaryKpis((v) => !v)}
                        >
                            {showSecondaryKpis ? <ChevronUp className="mr-1.5 h-3.5 w-3.5" /> : <ChevronDown className="mr-1.5 h-3.5 w-3.5" />}
                            {showSecondaryKpis ? 'Hide Secondary KPIs' : 'More KPIs'}
                        </Button>
                        <Button type="button" variant="outline" size="sm" asChild>
                            <a href="/grocery/sales-returns/export">
                                <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                            </a>
                        </Button>
                        <Button type="button" size="sm" asChild className="bg-indigo-600 text-white hover:bg-indigo-700">
                            <Link href="/grocery/sales-returns/create">
                                <Plus className="mr-1.5 h-3.5 w-3.5" /> New Sales Return
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard
                        label="Posted Returns"
                        value={String(kpis.posted_returns)}
                        sublabel={`${kpis.draft_returns} draft(s)`}
                        icon={RotateCcw}
                        variant="indigo"
                    />
                    <MetricCard
                        label="Return Entitlement"
                        value={formatBdt(kpis.total_entitlement)}
                        icon={Coins}
                        variant="blue"
                    />
                    <MetricCard
                        label="Refunds Disbursed"
                        value={formatBdt(kpis.cash_and_elec_refunded)}
                        icon={Wallet}
                        variant="emerald"
                    />
                    <MetricCard
                        label="Due Adjustments"
                        value={formatBdt(kpis.due_adjustments)}
                        icon={ShieldAlert}
                        variant="rose"
                    />
                    <MetricCard
                        label="Advance & Exchange"
                        value={formatBdt(advanceAndExchangeTotal)}
                        icon={ArrowRightLeft}
                        variant="violet"
                    />
                    <MetricCard
                        label="Pending Refunds"
                        value={formatBdt(kpis.pending_refunds)}
                        sublabel={`${kpis.pending_approvals} pending approval`}
                        icon={Layers}
                        variant="amber"
                    />
                </MetricCardGrid>

                {showSecondaryKpis && (
                    <div className="grid grid-cols-2 gap-2.5 rounded-xl border bg-card p-3 text-xs sm:grid-cols-4 lg:grid-cols-6">
                        <div>
                            <div className="text-muted-foreground">Cash Refunds</div>
                            <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{formatBdt(kpis.cash_refunded)}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">Electronic Refunds</div>
                            <div className="font-mono font-bold text-blue-700 dark:text-blue-400">{formatBdt(kpis.electronic_refunded)}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">Orig. Adv. Restored</div>
                            <div className="font-mono font-bold text-violet-700 dark:text-violet-400">{formatBdt(kpis.advance_restored)}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">New Adv. Credits</div>
                            <div className="font-mono font-bold text-violet-700 dark:text-violet-400">{formatBdt(kpis.new_advance_credits)}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">Exchange Credits</div>
                            <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{formatBdt(kpis.exchange_credits)}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">Stock Entries</div>
                            <div className="font-mono font-semibold">
                                {kpis.saleable_conditions_count} saleable · {kpis.restricted_conditions_count} restricted
                            </div>
                        </div>
                        {canViewCost && kpis.restored_cost_total !== null && (
                            <>
                                <div>
                                    <div className="text-muted-foreground">Restored Cost Value</div>
                                    <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{formatBdt(kpis.restored_cost_total)}</div>
                                </div>
                                <div>
                                    <div className="text-muted-foreground">Impaired Cost Value</div>
                                    <div className="font-mono font-bold text-rose-700 dark:text-rose-400">{formatBdt(kpis.impaired_cost_total)}</div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                <div className="space-y-2.5 rounded-xl border bg-card p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {DATE_PRESETS.map((p) => (
                            <Button
                                key={p.key}
                                type="button"
                                size="sm"
                                variant={datePreset === p.key ? 'default' : 'outline'}
                                className="h-7 px-2.5 text-xs"
                                onClick={() => {
                                    setDatePreset(p.key);
                                    if (p.key !== 'custom') {
                                        applyFilters({ date_preset: p.key, page: 1 });
                                    }
                                }}
                            >
                                {p.label}
                            </Button>
                        ))}
                        {datePreset === 'custom' && (
                            <div className="flex items-center gap-1.5">
                                <Input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="h-7 w-36 text-xs"
                                />
                                <span className="text-xs text-muted-foreground">to</span>
                                <Input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="h-7 w-36 text-xs"
                                />
                                <Button type="button" size="sm" className="h-7 text-xs" onClick={() => applyFilters({ date_preset: 'custom', page: 1 })}>
                                    Go
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && applyFilters({ search, page: 1 })}
                            placeholder="Search return ref, invoice, customer, phone, product..."
                            className="h-8 max-w-xs text-xs"
                        />
                        <select
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters({ status: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Statuses</option>
                            <option value="posted">Posted</option>
                            <option value="draft">Draft</option>
                            <option value="cancelled">Cancelled</option>
                        </select>
                        <select
                            value={refundStatus}
                            onChange={(e) => {
                                setRefundStatus(e.target.value);
                                applyFilters({ refund_status: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Refund Statuses</option>
                            <option value="settled">Settled</option>
                            <option value="pending_refund">Pending Refund</option>
                            <option value="partial">Partial</option>
                        </select>
                        <select
                            value={approvalStatus}
                            onChange={(e) => {
                                setApprovalStatus(e.target.value);
                                applyFilters({ approval_status: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Approvals</option>
                            <option value="not_required">Not Required</option>
                            <option value="pending">Pending Approval</option>
                            <option value="approved">Approved</option>
                            <option value="rejected">Rejected</option>
                        </select>
                        <select
                            value={conditionType}
                            onChange={(e) => {
                                setConditionType(e.target.value);
                                applyFilters({ condition_type: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Conditions</option>
                            <option value="saleable">Saleable</option>
                            <option value="damaged">Damaged</option>
                            <option value="expired">Expired</option>
                            <option value="quarantined">Quarantined</option>
                            <option value="no_physical">No Physical</option>
                        </select>
                        <select
                            value={reasonCode}
                            onChange={(e) => {
                                setReasonCode(e.target.value);
                                applyFilters({ reason_code: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Reasons</option>
                            <option value="customer_changed_mind">Changed Mind</option>
                            <option value="damaged_or_defective">Damaged / Defective</option>
                            <option value="expired_or_near_expiry">Expired / Near Expiry</option>
                            <option value="wrong_item">Wrong Item</option>
                            <option value="pricing_or_billing_error">Pricing / Billing Error</option>
                        </select>
                        <select
                            value={shopId}
                            onChange={(e) => {
                                setShopId(e.target.value);
                                applyFilters({ shop_id: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Shops</option>
                            {filterOptions.shops.map((s) => (
                                <option key={s.id} value={String(s.id)}>{s.name}</option>
                            ))}
                        </select>
                        <select
                            value={warehouseId}
                            onChange={(e) => {
                                setWarehouseId(e.target.value);
                                applyFilters({ warehouse_id: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Warehouses</option>
                            {filterOptions.warehouses.map((w) => (
                                <option key={w.id} value={String(w.id)}>{w.name}</option>
                            ))}
                        </select>
                        <select
                            value={operatorId}
                            onChange={(e) => {
                                setOperatorId(e.target.value);
                                applyFilters({ operator_id: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Operators</option>
                            {filterOptions.operators.map((op) => (
                                <option key={op.id} value={String(op.id)}>{op.name}</option>
                            ))}
                        </select>
                        <select
                            value={refundMethodId}
                            onChange={(e) => {
                                setRefundMethodId(e.target.value);
                                applyFilters({ refund_method_id: e.target.value, page: 1 });
                            }}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                            <option value="all">All Refund Methods</option>
                            {filterOptions.paymentMethods.map((pm) => (
                                <option key={pm.id} value={String(pm.id)}>{pm.name}</option>
                            ))}
                        </select>
                        <Button type="button" size="sm" variant="secondary" className="h-8 text-xs" onClick={() => applyFilters({ page: 1 })}>
                            Apply
                        </Button>
                        <Button type="button" size="sm" variant="ghost" className="h-8 text-xs" onClick={resetFilters}>
                            <FilterX className="mr-1 h-3.5 w-3.5" /> Reset
                        </Button>
                    </div>
                </div>

                <DataTable
                    tableId="grocery-sales-returns"
                    columns={columns}
                    data={returns.data}
                    getRowId={(r: SalesReturnRow) => String(r.id)}
                    activeRowId={activeId ? String(activeId) : null}
                    manualPagination={true}
                    paginationMeta={{
                        current_page: returns.current_page,
                        last_page: returns.last_page,
                        per_page: returns.per_page,
                        total: returns.total,
                        from: returns.from ?? null,
                        to: returns.to ?? null,
                    }}
                    onPageChange={(page) => applyFilters({ page })}
                    onPerPageChange={(per_page) => applyFilters({ per_page, page: 1 })}
                />
            </div>

            <SalesReturnDetailsDialog
                open={detailsId !== null}
                onOpenChange={(v) => {
                    if (!v) setDetailsId(null);
                }}
                salesReturnId={detailsId}
                canViewCost={canViewCost}
                onPreview={(ret) => setPreviewReturn(ret)}
                onMutated={() => applyFilters({ page: returns.current_page })}
            />

            <SalesReturnPreviewDialog
                open={Boolean(previewReturn)}
                onOpenChange={(v) => {
                    if (!v) setPreviewReturn(null);
                }}
                salesReturn={previewReturn}
            />
        </AppLayout>
    );
}
