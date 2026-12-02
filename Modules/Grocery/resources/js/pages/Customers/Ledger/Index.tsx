import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownLeft,
    ArrowUpRight,
    Banknote,
    BookOpen,
    CheckCircle2,
    Clock,
    Download,
    FileText,
    List,
    Printer,
    RotateCcw,
    Search,
    Users,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ColumnDef, SortingState } from '@tanstack/react-table';
import { DataTable, DataTableColumnHeader, useActiveRow } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { type PaginationMeta } from '@/components/ServerPagination';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { CustomerLedgerModal } from '../../../components/CustomerLedger/CustomerLedgerModal';
import { CustomerCollectionModal } from '../../../components/CustomerLedger/CustomerCollectionModal';
import { CustomerStatementModal } from '../../../components/CustomerLedger/CustomerStatementModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    viewMode: 'all_customers' | 'individual' | 'all_transactions';
    customers: any[];
    selectedCustomer: any;
    allCustomersSummary: {
        totals: {
            total_customers: number;
            customers_with_dues: number;
            gross_receivables: string;
            available_advances: string;
            net_position: string;
            uninitialized_accounts: number;
        };
        customers: any[];
    };
    allTransactions: { data: any[]; total: number } | null;
    ledger: any;
    reconciliation: any;
    filters: {
        view_mode: string;
        customer_id: string;
        start_date: string;
        end_date: string;
        entry_type: string;
        init_status: string;
        search: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customers', href: '/grocery/customers' },
    { title: 'Customer Ledger', href: '/grocery/customers/ledger' },
];

export default function CustomerLedgerIndex({
    viewMode,
    customers,
    selectedCustomer,
    allCustomersSummary,
    allTransactions,
    ledger,
    reconciliation,
    filters,
}: Props) {
    const [customerId, setCustomerId] = useState(filters.customer_id);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);
    const [entryType, setEntryType] = useState(filters.entry_type);
    const [initStatus, setInitStatus] = useState(filters.init_status);
    const [search, setSearch] = useState(filters.search);
    const [perPage, setPerPage] = useState<number>((filters as any).per_page || 10);
    const [tab, setTab] = useState<'statement' | 'dues' | 'advances' | 'aging' | 'reconcile'>('statement');

    const { activeRowId: activeCustomerId, activateRow: activateCustomerRow } = useActiveRow<number>();
    const [modalType, setModalType] = useState<'ledger' | 'collection' | 'statement' | null>(null);
    const [modalCustomer, setModalCustomer] = useState<{ id: number; name: string } | null>(null);

    const openCustomerModal = (type: 'ledger' | 'collection' | 'statement', cust: { id: number; name: string }) => {
        activateCustomerRow(cust.id);
        setModalCustomer(cust);
        setModalType(type);
    };

    const [sorting, setSorting] = useState<SortingState>(() => {
        const sortBy = (filters as any).sort_by;
        const sortDir = (filters as any).sort_dir;
        return sortBy ? [{ id: sortBy, desc: sortDir === 'desc' }] : [];
    });

    const handleSortingChange = (next: SortingState) => {
        setSorting(next);
        const first = next[0];
        router.get(
            '/grocery/customers/ledger',
            {
                view_mode: viewMode,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                entry_type: entryType !== 'all' ? entryType : undefined,
                init_status: initStatus !== 'all' ? initStatus : undefined,
                search: search || undefined,
                per_page: perPage,
                sort_by: first?.id || undefined,
                sort_dir: first ? (first.desc ? 'desc' : 'asc') : undefined,
                page: 1,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const allCustomersColumns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'name',
                accessorKey: 'name',
                meta: { label: 'Customer' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Customer" />,
                cell: ({ row }) => {
                    const c = row.original;
                    return (
                        <div>
                            <div className="font-medium">{c.name}</div>
                            <div className="font-mono text-xs text-muted-foreground">{c.customer_code}</div>
                        </div>
                    );
                },
            },
            {
                id: 'group_name',
                accessorKey: 'group_name',
                enableSorting: false,
                meta: { label: 'Group' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Group" />,
                cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.group_name || '—'}</span>,
            },
            {
                id: 'is_initialized',
                accessorKey: 'is_initialized',
                enableSorting: false,
                meta: { label: 'Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
                cell: ({ row }) => (
                    <Badge variant={row.original.is_initialized ? 'secondary' : 'outline'}>
                        {row.original.is_initialized ? 'Initialized' : 'Uninitialized'}
                    </Badge>
                ),
            },
            {
                id: 'gross_receivables',
                accessorKey: 'gross_receivables',
                meta: { label: 'Gross Due' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Gross Due" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-rose-600">
                        BDT {Number(row.original.gross_receivables).toLocaleString()}
                    </div>
                ),
            },
            {
                id: 'available_advances',
                accessorKey: 'available_advances',
                meta: { label: 'Advance' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Advance" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-emerald-600">
                        BDT {Number(row.original.available_advances).toLocaleString()}
                    </div>
                ),
            },
            {
                id: 'overdue_amount',
                accessorKey: 'overdue_amount',
                meta: { label: 'Overdue' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Overdue" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono text-amber-600">
                        BDT {Number(row.original.overdue_amount || 0).toLocaleString()}
                    </div>
                ),
            },
            {
                id: 'net_position',
                accessorKey: 'net_position',
                meta: { label: 'Net Position' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Net Position" align="right" />,
                cell: ({ row }) => (
                    <div className="text-right font-mono font-semibold">
                        BDT {Number(row.original.net_position).toLocaleString()}
                    </div>
                ),
            },
            {
                id: 'actions',
                enableHiding: false,
                enableSorting: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const c = row.original;
                    const isActive = activeCustomerId === c.id;
                    return (
                        <div className="flex justify-end gap-1">
                            <Button
                                type="button"
                                size="icon"
                                variant={isActive && modalType === 'ledger' ? 'default' : 'ghost'}
                                title="View Ledger"
                                aria-label={`View Ledger for ${c.name}`}
                                onClick={() => openCustomerModal('ledger', { id: c.id, name: c.name })}
                            >
                                <BookOpen className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                size="icon"
                                variant={isActive && modalType === 'collection' ? 'default' : 'ghost'}
                                title="Collect Due"
                                aria-label={`Collect Due for ${c.name}`}
                                onClick={() => openCustomerModal('collection', { id: c.id, name: c.name })}
                            >
                                <Banknote className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                size="icon"
                                variant={isActive && modalType === 'statement' ? 'default' : 'ghost'}
                                title="Generate Statement"
                                aria-label={`Generate Statement for ${c.name}`}
                                onClick={() => openCustomerModal('statement', { id: c.id, name: c.name })}
                            >
                                <FileText className="h-4 w-4" />
                            </Button>
                        </div>
                    );
                },
            },
        ],
        [activeCustomerId, modalType],
    );

    const handlePageChange = (nextPage: number) => {
        router.get(
            '/grocery/customers/ledger',
            {
                view_mode: viewMode,
                customer_id: viewMode === 'individual' ? customerId : undefined,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                entry_type: entryType !== 'all' ? entryType : undefined,
                init_status: initStatus !== 'all' ? initStatus : undefined,
                search: search || undefined,
                per_page: perPage,
                page: nextPage,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const handlePerPageChange = (nextPerPage: number) => {
        setPerPage(nextPerPage);
        router.get(
            '/grocery/customers/ledger',
            {
                view_mode: viewMode,
                customer_id: viewMode === 'individual' ? customerId : undefined,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                entry_type: entryType !== 'all' ? entryType : undefined,
                init_status: initStatus !== 'all' ? initStatus : undefined,
                search: search || undefined,
                per_page: nextPerPage,
                page: 1,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const switchMode = (nextMode: 'all_customers' | 'individual' | 'all_transactions', overrideCustomerId?: string) => {
        router.get(
            '/grocery/customers/ledger',
            {
                view_mode: nextMode,
                customer_id: nextMode === 'individual' ? (overrideCustomerId ?? customerId) : undefined,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                entry_type: entryType !== 'all' ? entryType : undefined,
                init_status: initStatus !== 'all' ? initStatus : undefined,
                search: search || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setStartDate('');
        setEndDate('');
        setEntryType('all');
        setInitStatus('all');
        setSearch('');
        router.get('/grocery/customers/ledger', { view_mode: viewMode, customer_id: viewMode === 'individual' ? customerId : undefined }, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Ledger" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Customer Ledger (বাকির খাতা)"
                    description="Business-wide customer account summary, individual detailed ledger, and combined transaction history."
                    icon={BookOpen}
                    accent="indigo"
                    actions={
                        selectedCustomer && viewMode === 'individual' ? (
                            <>
                                <Button variant="outline" size="sm" onClick={() => window.print()}>
                                    <Printer className="mr-2 h-4 w-4" /> Print
                                </Button>
                                <Button variant="outline" size="sm" asChild>
                                    <a href={`/grocery/customers/ledger/export?customer_id=${selectedCustomer.id}`}>
                                        <Download className="mr-2 h-4 w-4" /> Export CSV
                                    </a>
                                </Button>
                            </>
                        ) : undefined
                    }
                />

                {/* 3 Viewing Mode Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-3">
                    <Button
                        size="sm"
                        variant={viewMode === 'all_customers' ? 'default' : 'outline'}
                        onClick={() => switchMode('all_customers')}
                    >
                        <Users className="mr-1.5 h-4 w-4" /> All Customers ({allCustomersSummary.totals.total_customers})
                    </Button>
                    <Button
                        size="sm"
                        variant={viewMode === 'individual' ? 'default' : 'outline'}
                        onClick={() => switchMode('individual')}
                    >
                        <BookOpen className="mr-1.5 h-4 w-4" /> Individual Customer
                    </Button>
                    <Button
                        size="sm"
                        variant={viewMode === 'all_transactions' ? 'default' : 'outline'}
                        onClick={() => switchMode('all_transactions')}
                    >
                        <List className="mr-1.5 h-4 w-4" /> All Transactions
                    </Button>
                </div>

                {/* ALL CUSTOMERS MODE */}
                {viewMode === 'all_customers' && (
                    <>
                        <MetricCardGrid columns={5}>
                            <MetricCard
                                index={0}
                                title="Registered Customers"
                                value={allCustomersSummary.totals.total_customers}
                                subtitle="Non-walk-in"
                                icon={Users}
                                color="indigo"
                                active={initStatus === 'all'}
                                onClick={() => {
                                    setInitStatus('all');
                                    router.get('/grocery/customers/ledger', { view_mode: 'all_customers', per_page: perPage }, { preserveState: true, replace: true });
                                }}
                            />
                            <MetricCard index={1} title="With Dues" value={allCustomersSummary.totals.customers_with_dues} subtitle="Active receivables" icon={AlertTriangle} color="amber" />
                            <MetricCard index={2} title="Gross Receivables" value={`BDT ${Number(allCustomersSummary.totals.gross_receivables).toLocaleString()}`} subtitle="Total owed" icon={ArrowUpRight} color="rose" />
                            <MetricCard index={3} title="Available Advances" value={`BDT ${Number(allCustomersSummary.totals.available_advances).toLocaleString()}`} subtitle="Customer credit" icon={ArrowDownLeft} color="emerald" />
                            <MetricCard
                                index={4}
                                title="Uninitialized"
                                value={allCustomersSummary.totals.uninitialized_accounts}
                                subtitle="Unknown history"
                                icon={Clock}
                                color="teal"
                                active={initStatus === 'uninitialized'}
                                onClick={() => {
                                    const next = initStatus === 'uninitialized' ? 'all' : 'uninitialized';
                                    setInitStatus(next);
                                    router.get('/grocery/customers/ledger', { view_mode: 'all_customers', init_status: next !== 'all' ? next : undefined, per_page: perPage }, { preserveState: true, replace: true });
                                }}
                            />
                        </MetricCardGrid>

                        <ErpFilterBar>
                            <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search customer name or code..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && switchMode('all_customers')}
                                        className="pl-9"
                                    />
                                </div>
                                <Select value={initStatus} onValueChange={setInitStatus}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Account States</SelectItem>
                                        <SelectItem value="initialized">Initialized Only</SelectItem>
                                        <SelectItem value="uninitialized">Uninitialized Only</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex gap-2">
                                <Button size="sm" onClick={() => switchMode('all_customers')}>Filter</Button>
                                <Button size="sm" variant="ghost" onClick={resetFilters}>
                                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
                                </Button>
                            </div>
                        </ErpFilterBar>

                        <DataTable
                            tableId="grocery_customer_ledger_all"
                            columns={allCustomersColumns}
                            data={((allCustomersSummary.customers as any).data || allCustomersSummary.customers) as any[]}
                            getRowId={(row) => String(row.id)}
                            manualPagination={(allCustomersSummary.customers as any).last_page !== undefined}
                            paginationMeta={
                                (allCustomersSummary.customers as any).last_page !== undefined
                                    ? (allCustomersSummary.customers as unknown as PaginationMeta)
                                    : undefined
                            }
                            onPageChange={handlePageChange}
                            onPerPageChange={handlePerPageChange}
                            manualSorting
                            sorting={sorting}
                            onSortingChange={handleSortingChange}
                            defaultColumnPinning={{ left: ['name'], right: ['actions'] }}
                            activeRowId={activeCustomerId}
                        />
                    </>
                )}

                {/* ALL TRANSACTIONS MODE */}
                {viewMode === 'all_transactions' && allTransactions && (
                    <ErpSectionCard title="Combined Financial Transactions" description={`${allTransactions.total} entries across all customers`}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b text-xs text-muted-foreground uppercase">
                                        <th className="py-3 pr-4">Date</th>
                                        <th className="py-3 pr-4">Customer</th>
                                        <th className="py-3 pr-4">Reference</th>
                                        <th className="py-3 pr-4">Type</th>
                                        <th className="py-3 pr-4 text-right">Debit</th>
                                        <th className="py-3 text-right">Credit</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {allTransactions.data.map((e: any) => (
                                        <tr key={e.id} className="hover:bg-muted/30">
                                            <td className="py-3 pr-4 text-xs">{e.effective_date}</td>
                                            <td className="py-3 pr-4">{e.customer?.name} ({e.customer?.customer_code})</td>
                                            <td className="py-3 pr-4 font-mono text-xs">{e.reference_number}</td>
                                            <td className="py-3 pr-4 capitalize">{e.entry_type.replaceAll('_', ' ')}</td>
                                            <td className="py-3 pr-4 text-right font-mono">{Number(e.debit_amount) > 0 ? Number(e.debit_amount).toLocaleString() : '—'}</td>
                                            <td className="py-3 text-right font-mono">{Number(e.credit_amount) > 0 ? Number(e.credit_amount).toLocaleString() : '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </ErpSectionCard>
                )}

                {/* INDIVIDUAL CUSTOMER MODE */}
                {viewMode === 'individual' && (
                    <>
                        <ErpFilterBar>
                            <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                                <Select
                                    value={customerId}
                                    onValueChange={(v) => {
                                        setCustomerId(v);
                                        switchMode('individual', v);
                                    }}
                                >
                                    <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                                    <SelectContent>
                                        {customers.map((c) => (
                                            <SelectItem key={c.id} value={String(c.id)}>
                                                {c.customer_code} — {c.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                                <Select value={entryType} onValueChange={setEntryType}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Entry Types</SelectItem>
                                        <SelectItem value="opening_receivable">Opening Receivable</SelectItem>
                                        <SelectItem value="opening_advance">Opening Advance</SelectItem>
                                        <SelectItem value="due_collection">Due Collection</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input placeholder="Reference..." value={search} onChange={(e) => setSearch(e.target.value)} />
                            </div>
                            <div className="flex gap-2">
                                <Button size="sm" onClick={() => switchMode('individual')}>Apply</Button>
                                <Button size="sm" variant="ghost" onClick={resetFilters}>
                                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
                                </Button>
                            </div>
                        </ErpFilterBar>

                        {!selectedCustomer || !ledger ? (
                            <EmptyState icon={BookOpen} title="No customer selected" description="Select a registered customer to view their financial ledger." />
                        ) : (
                            <>
                                <MetricCardGrid columns={5}>
                                    <MetricCard index={0} title="Brought Forward" value={`BDT ${Number(ledger.summary.opening_balance).toLocaleString()}`} subtitle="Period start" icon={Clock} color="indigo" />
                                    <MetricCard index={1} title="Gross Receivables" value={`BDT ${Number(ledger.summary.gross_receivables).toLocaleString()}`} subtitle="Unpaid dues" icon={ArrowUpRight} color="rose" />
                                    <MetricCard index={2} title="Available Advances" value={`BDT ${Number(ledger.summary.available_advances).toLocaleString()}`} subtitle="Unapplied credit" icon={ArrowDownLeft} color="emerald" />
                                    <MetricCard index={3} title="Overdue Amount" value={`BDT ${Number(ledger.summary.overdue_amount).toLocaleString()}`} subtitle="Past due" icon={AlertTriangle} color="amber" />
                                    <MetricCard index={4} title="Closing Net" value={`BDT ${Number(ledger.summary.closing_balance).toLocaleString()}`} subtitle="Net position" icon={CheckCircle2} color="blue" />
                                </MetricCardGrid>

                                <div className="flex flex-wrap gap-2 border-b pb-2">
                                    <Button size="sm" variant={tab === 'statement' ? 'default' : 'ghost'} onClick={() => setTab('statement')}>Account Statement</Button>
                                    <Button size="sm" variant={tab === 'dues' ? 'default' : 'ghost'} onClick={() => setTab('dues')}>Outstanding Dues ({ledger.obligations.length})</Button>
                                    <Button size="sm" variant={tab === 'advances' ? 'default' : 'ghost'} onClick={() => setTab('advances')}>Advances ({ledger.advances.length})</Button>
                                    <Button size="sm" variant={tab === 'aging' ? 'default' : 'ghost'} onClick={() => setTab('aging')}>Due Aging</Button>
                                    <Button size="sm" variant={tab === 'reconcile' ? 'default' : 'ghost'} onClick={() => setTab('reconcile')}>Reconciliation</Button>
                                </div>

                                {tab === 'statement' && (
                                    <ErpSectionCard title="Account Statement" description={`${ledger.entries.total} entries`}>
                                        {ledger.entries.data.length === 0 ? (
                                            <p className="text-sm text-muted-foreground">No ledger entries in this period.</p>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left text-sm">
                                                    <thead>
                                                        <tr className="border-b text-xs text-muted-foreground uppercase">
                                                            <th className="py-3 pr-4">Date</th>
                                                            <th className="py-3 pr-4">Reference</th>
                                                            <th className="py-3 pr-4">Type</th>
                                                            <th className="py-3 pr-4 text-right">Debit</th>
                                                            <th className="py-3 pr-4 text-right">Credit</th>
                                                            <th className="py-3 text-right">Running Balance</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y">
                                                        {ledger.entries.data.map((e: any) => (
                                                            <tr key={e.id} className="hover:bg-muted/30">
                                                                <td className="py-3 pr-4 text-xs">{e.effective_date}</td>
                                                                <td className="py-3 pr-4 font-mono text-xs">{e.reference_number}</td>
                                                                <td className="py-3 pr-4 capitalize">{e.entry_type.replaceAll('_', ' ')}</td>
                                                                <td className="py-3 pr-4 text-right font-mono">{Number(e.debit_amount) > 0 ? Number(e.debit_amount).toLocaleString() : '—'}</td>
                                                                <td className="py-3 pr-4 text-right font-mono">{Number(e.credit_amount) > 0 ? Number(e.credit_amount).toLocaleString() : '—'}</td>
                                                                <td className="py-3 text-right font-mono font-medium">BDT {Number(e.running_balance).toLocaleString()}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </ErpSectionCard>
                                )}

                                {tab === 'reconcile' && reconciliation && (
                                    <ErpSectionCard title="Read-Only Account Reconciliation">
                                        <Badge variant={reconciliation.is_reconciled ? 'default' : 'destructive'}>
                                            {reconciliation.is_reconciled ? 'RECONCILED' : 'DISCREPANCY'}
                                        </Badge>
                                    </ErpSectionCard>
                                )}
                            </>
                        )}
                    </>
                )}
            </div>

            <CustomerLedgerModal
                open={modalType === 'ledger'}
                onOpenChange={(open) => !open && setModalType(null)}
                customerId={modalCustomer?.id ?? null}
                customerName={modalCustomer?.name}
            />

            <CustomerCollectionModal
                open={modalType === 'collection'}
                onOpenChange={(open) => !open && setModalType(null)}
                customerId={modalCustomer?.id ?? null}
                customerName={modalCustomer?.name}
            />

            <CustomerStatementModal
                open={modalType === 'statement'}
                onOpenChange={(open) => !open && setModalType(null)}
                customerId={modalCustomer?.id ?? null}
                customerName={modalCustomer?.name}
            />
        </AppLayout>
    );
}
