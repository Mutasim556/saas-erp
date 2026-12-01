import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowUpRight,
    CheckCircle2,
    Clock,
    CreditCard,
    Download,
    Eye,
    FileText,
    Pencil,
    Plus,
    Printer,
    RotateCcw,
    Search,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { ServerPagination, PaginationMeta } from '@/components/ServerPagination';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CollectionReceiptModal } from '../../components/CustomerCollections/CollectionReceiptModal';

interface Props {
    collections: PaginationMeta & { data: any[] };
    filteredTotals?: {
        total_received: string;
        total_allocated: string;
        total_advance_applied: string;
    };
    outstandingDues?: any[];
    advances?: any[];
    customers?: { id: number; customer_code: string; name: string }[];
    customerGroups?: { id: number; name: string }[];
    stats: {
        today_collections: string;
        period_collections: string;
        gross_receivables: string;
        available_advances: string;
        draft_count: number;
    };
    filters: {
        search: string;
        status: string;
        customer_id?: string;
        customer_group_id?: string;
        collection_type?: string;
        start_date?: string;
        end_date?: string;
        per_page?: number;
    };
    canManage: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customer Due Collection', href: '/grocery/customer-collections' },
];

export default function CustomerCollectionsIndex({
    collections,
    filteredTotals,
    outstandingDues = [],
    advances = [],
    customers = [],
    customerGroups = [],
    stats,
    filters,
    canManage,
}: Props) {
    const [section, setSection] = useState<'history' | 'dues' | 'advances'>('history');
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status || 'all');
    const [customerId, setCustomerId] = useState(filters.customer_id || 'all');
    const [customerGroupId, setCustomerGroupId] = useState(filters.customer_group_id || 'all');
    const [collectionType, setCollectionType] = useState(filters.collection_type || 'all');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [perPage, setPerPage] = useState<number>(filters.per_page || 10);

    const [activeCollectionId, setActiveCollectionId] = useState<number | null>(null);
    const [receiptModal, setReceiptModal] = useState<{ open: boolean; id: number | null; ref?: string }>({
        open: false,
        id: null,
    });

    const navigateWithFilters = (page = 1, nextPerPage = perPage) => {
        router.get(
            '/grocery/customer-collections',
            {
                search: search || undefined,
                status: status !== 'all' ? status : undefined,
                customer_id: customerId !== 'all' ? customerId : undefined,
                customer_group_id: customerGroupId !== 'all' ? customerGroupId : undefined,
                collection_type: collectionType !== 'all' ? collectionType : undefined,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                per_page: nextPerPage,
                page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        setCustomerId('all');
        setCustomerGroupId('all');
        setCollectionType('all');
        setStartDate('');
        setEndDate('');
        router.get('/grocery/customer-collections', { per_page: perPage }, { preserveState: true, replace: true });
    };

    const openReceiptPreview = (c: any) => {
        setActiveCollectionId(c.id);
        setReceiptModal({ open: true, id: c.id, ref: c.reference_number });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Due Collection" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Customer Due Collection"
                    description="Collect customer receivables, record advance receipts, and apply advances across multiple payment tenders."
                    icon={Wallet}
                    accent="emerald"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{collections.total} Documents</Badge>}
                    actions={
                        <>
                            {canManage && (
                                <Button variant="outline" size="sm" asChild>
                                    <a href="/grocery/customer-collections/export">
                                        <Download className="mr-2 h-4 w-4" /> Export CSV
                                    </a>
                                </Button>
                            )}
                            {canManage && (
                                <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" asChild>
                                    <Link href="/grocery/customer-collections/create">
                                        <Plus className="mr-2 h-4 w-4" /> New Collection
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <StatCard title="Today's Collections" value={`BDT ${Number(stats.today_collections).toLocaleString()}`} subtitle="Confirmed" icon={CheckCircle2} color="emerald" />
                    <StatCard title="Total Collections" value={`BDT ${Number(stats.period_collections).toLocaleString()}`} subtitle="Posted" icon={CreditCard} color="blue" />
                    <StatCard title="Gross Receivables" value={`BDT ${Number(stats.gross_receivables).toLocaleString()}`} subtitle="Outstanding" icon={ArrowUpRight} color="rose" />
                    <StatCard title="Available Advances" value={`BDT ${Number(stats.available_advances).toLocaleString()}`} subtitle="Customer credit" icon={ArrowDownLeft} color="indigo" />
                    <StatCard title="Drafts" value={stats.draft_count} subtitle="Unposted" icon={Clock} color="amber" />
                </div>

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    <Button type="button" size="sm" variant={section === 'history' ? 'default' : 'ghost'} onClick={() => setSection('history')}>
                        Collection History ({collections.total})
                    </Button>
                    <Button type="button" size="sm" variant={section === 'dues' ? 'default' : 'ghost'} onClick={() => setSection('dues')}>
                        Outstanding Dues ({outstandingDues.length})
                    </Button>
                    <Button type="button" size="sm" variant={section === 'advances' ? 'default' : 'ghost'} onClick={() => setSection('advances')}>
                        Customer Advances ({advances.length})
                    </Button>
                </div>

                {section === 'history' && (
                    <>
                        <ErpFilterBar>
                            <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search CDC code, customer..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && navigateWithFilters(1)}
                                        className="pl-9"
                                    />
                                </div>
                                <Select value={customerId} onValueChange={setCustomerId}>
                                    <SelectTrigger><SelectValue placeholder="All Customers" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Customers</SelectItem>
                                        {customers.map((c) => (
                                            <SelectItem key={c.id} value={String(c.id)}>{c.customer_code} — {c.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={customerGroupId} onValueChange={setCustomerGroupId}>
                                    <SelectTrigger><SelectValue placeholder="All Groups" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Groups</SelectItem>
                                        {customerGroups.map((g) => (
                                            <SelectItem key={g.id} value={String(g.id)}>{g.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={status} onValueChange={setStatus}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Statuses</SelectItem>
                                        <SelectItem value="draft">Draft</SelectItem>
                                        <SelectItem value="posted">Posted</SelectItem>
                                        <SelectItem value="reversed">Reversed</SelectItem>
                                        <SelectItem value="cancelled">Cancelled</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Select value={collectionType} onValueChange={setCollectionType}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Types</SelectItem>
                                        <SelectItem value="due_collection">Due Collection</SelectItem>
                                        <SelectItem value="advance_receipt">Advance Receipt</SelectItem>
                                        <SelectItem value="advance_application">Advance Application</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} title="From Date" />
                                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} title="To Date" />
                                <div className="flex items-center justify-end gap-2">
                                    <Button size="sm" onClick={() => navigateWithFilters(1)}>Filter</Button>
                                    <Button size="sm" variant="ghost" onClick={resetFilters}>
                                        <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear
                                    </Button>
                                </div>
                            </div>
                        </ErpFilterBar>

                        {collections.data.length === 0 ? (
                            <EmptyState
                                icon={Wallet}
                                title="No collections recorded"
                                description="Create a collection draft to settle customer dues or record an advance."
                                action={
                                    canManage ? (
                                        <Button asChild>
                                            <Link href="/grocery/customer-collections/create">
                                                <Plus className="mr-2 h-4 w-4" /> New Collection
                                            </Link>
                                        </Button>
                                    ) : undefined
                                }
                            />
                        ) : (
                            <ErpSectionCard
                                title="Collection Documents"
                                description={`${collections.total} records • Posted Received: BDT ${Number(filteredTotals?.total_received || 0).toLocaleString()}`}
                            >
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b text-xs text-muted-foreground uppercase">
                                                <th className="py-3 pr-4 pl-3">Receipt #</th>
                                                <th className="py-3 pr-4">Date</th>
                                                <th className="py-3 pr-4">Customer</th>
                                                <th className="py-3 pr-4">Type</th>
                                                <th className="py-3 pr-4 text-right">Prev Due</th>
                                                <th className="py-3 pr-4 text-right">Received</th>
                                                <th className="py-3 pr-4 text-right">Allocated</th>
                                                <th className="py-3 pr-4 text-right">Rem Due</th>
                                                <th className="py-3 pr-4">Status</th>
                                                <th className="py-3 pr-2 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {collections.data.map((c) => {
                                                const isActive = activeCollectionId === c.id;
                                                return (
                                                    <tr
                                                        key={c.id}
                                                        className={`transition-colors duration-150 ${
                                                            isActive
                                                                ? 'border-l-4 border-l-primary bg-primary/10'
                                                                : 'border-l-4 border-l-transparent hover:bg-muted/30'
                                                        }`}
                                                    >
                                                        <td className="py-3 pr-4 pl-3 font-mono text-xs">{c.reference_number}</td>
                                                        <td className="py-3 pr-4 whitespace-nowrap">{c.collection_date}</td>
                                                        <td className="py-3 pr-4">
                                                            <div className="font-medium">{c.customer?.name}</div>
                                                            <div className="font-mono text-xs text-muted-foreground">{c.customer?.customer_code}</div>
                                                        </td>
                                                        <td className="py-3 pr-4 capitalize">{String(c.collection_type).replaceAll('_', ' ')}</td>
                                                        <td className="py-3 pr-4 text-right font-mono">
                                                            {c.previous_gross_receivables !== null && c.previous_gross_receivables !== undefined
                                                                ? `BDT ${Number(c.previous_gross_receivables).toLocaleString()}`
                                                                : '—'}
                                                        </td>
                                                        <td className="py-3 pr-4 text-right font-mono font-semibold">BDT {Number(c.total_tender_amount).toLocaleString()}</td>
                                                        <td className="py-3 pr-4 text-right font-mono">BDT {Number(c.allocated_due_amount).toLocaleString()}</td>
                                                        <td className="py-3 pr-4 text-right font-mono">
                                                            {c.remaining_gross_receivables !== null && c.remaining_gross_receivables !== undefined
                                                                ? `BDT ${Number(c.remaining_gross_receivables).toLocaleString()}`
                                                                : '—'}
                                                        </td>
                                                        <td className="py-3 pr-4"><Badge variant="outline" className="capitalize">{c.status}</Badge></td>
                                                        <td className="py-3 pr-2 text-right">
                                                            <div className="flex justify-end gap-1">
                                                                <Button type="button" variant="ghost" size="icon" title="Preview & Print Receipt" onClick={() => openReceiptPreview(c)}>
                                                                    <Printer className="h-4 w-4" />
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    title="Download PDF"
                                                                    onClick={() => {
                                                                        setActiveCollectionId(c.id);
                                                                        window.open(`/grocery/customer-collections/${c.id}/pdf`, '_blank');
                                                                    }}
                                                                >
                                                                    <FileText className="h-4 w-4" />
                                                                </Button>
                                                                {c.status === 'draft' && canManage && (
                                                                    <Button variant="ghost" size="icon" title="Edit Draft" asChild>
                                                                        <Link href={`/grocery/customer-collections/${c.id}/edit`}>
                                                                            <Pencil className="h-4 w-4" />
                                                                        </Link>
                                                                    </Button>
                                                                )}
                                                                <Button variant="ghost" size="icon" title="View Details Page" asChild>
                                                                    <Link href={`/grocery/customer-collections/${c.id}`}>
                                                                        <Eye className="h-4 w-4" />
                                                                    </Link>
                                                                </Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <ServerPagination
                                    meta={collections}
                                    onPageChange={(p) => navigateWithFilters(p, perPage)}
                                    onPerPageChange={(n) => {
                                        setPerPage(n);
                                        navigateWithFilters(1, n);
                                    }}
                                />
                            </ErpSectionCard>
                        )}
                    </>
                )}

                {section === 'dues' && (
                    <ErpSectionCard title="Customers with Outstanding Dues" description={`${outstandingDues.length} customers`}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b text-xs text-muted-foreground uppercase">
                                        <th className="py-3 pr-4">Customer</th>
                                        <th className="py-3 pr-4 text-right">Gross Receivables</th>
                                        <th className="py-3 pr-4 text-right">Available Advances</th>
                                        <th className="py-3 pr-4 text-right">Net Position</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {outstandingDues.map((d) => (
                                        <tr key={d.id}>
                                            <td className="py-3 pr-4">
                                                <div className="font-medium">{d.customer?.name}</div>
                                                <div className="font-mono text-xs text-muted-foreground">{d.customer?.customer_code}</div>
                                            </td>
                                            <td className="py-3 pr-4 text-right font-mono text-rose-600">BDT {Number(d.gross_receivables).toLocaleString()}</td>
                                            <td className="py-3 pr-4 text-right font-mono text-emerald-600">BDT {Number(d.available_advances).toLocaleString()}</td>
                                            <td className="py-3 pr-4 text-right font-mono font-semibold">BDT {Number(d.net_position).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </ErpSectionCard>
                )}

                {section === 'advances' && (
                    <ErpSectionCard title="Available Customer Advances" description={`${advances.length} records`}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b text-xs text-muted-foreground uppercase">
                                        <th className="py-3 pr-4">Reference</th>
                                        <th className="py-3 pr-4">Customer</th>
                                        <th className="py-3 pr-4 text-right">Original</th>
                                        <th className="py-3 pr-4 text-right">Remaining</th>
                                        <th className="py-3 pr-4">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {advances.map((a) => (
                                        <tr key={a.id}>
                                            <td className="py-3 pr-4 font-mono text-xs">{a.reference_number}</td>
                                            <td className="py-3 pr-4">{a.customer?.name}</td>
                                            <td className="py-3 pr-4 text-right font-mono">BDT {Number(a.original_amount).toLocaleString()}</td>
                                            <td className="py-3 pr-4 text-right font-mono font-semibold">BDT {Number(a.remaining_amount).toLocaleString()}</td>
                                            <td className="py-3 pr-4"><Badge variant="outline">{a.status}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </ErpSectionCard>
                )}
            </div>

            <CollectionReceiptModal
                open={receiptModal.open}
                onOpenChange={(open) => setReceiptModal((prev) => ({ ...prev, open }))}
                collectionId={receiptModal.id}
                referenceNumber={receiptModal.ref}
            />
        </AppLayout>
    );
}
