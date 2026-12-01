import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowUpRight,
    CheckCircle2,
    Clock,
    Download,
    Edit,
    Eye,
    FileSpreadsheet,
    Plus,
    RotateCcw,
    Search,
    Users,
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

interface Props {
    openingBalances: { data: any[]; total: number };
    stats: {
        total_receivables: string;
        total_advances: string;
        initialized_customers: number;
        confirmed_zero_customers: number;
        uninitialized_customers: number;
        draft_count: number;
    };
    filters: { search: string; status: string; opening_type: string };
    canManage: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customer Opening Balances', href: '/grocery/customer-opening-balances' },
];

export default function CustomerOpeningBalancesIndex({ openingBalances, stats, filters, canManage }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [openingType, setOpeningType] = useState(filters.opening_type);

    const applyFilters = () => {
        router.get(
            '/grocery/customer-opening-balances',
            {
                search: search || undefined,
                status: status !== 'all' ? status : undefined,
                opening_type: openingType !== 'all' ? openingType : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        setOpeningType('all');
        router.get('/grocery/customer-opening-balances', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Opening Balances" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Customer Opening Balances"
                    description="Initialize historical customer receivables (আগের বাকি), advances, and confirmed zero balances."
                    icon={FileSpreadsheet}
                    accent="emerald"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{openingBalances.total} Documents</Badge>}
                    actions={
                        <>
                            {canManage && (
                                <Button variant="outline" size="sm" asChild>
                                    <a href="/grocery/customer-opening-balances/export">
                                        <Download className="mr-2 h-4 w-4" /> Export CSV
                                    </a>
                                </Button>
                            )}
                            {canManage && (
                                <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" asChild>
                                    <Link href="/grocery/customer-opening-balances/create">
                                        <Plus className="mr-2 h-4 w-4" /> New Opening Balance
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
                    <StatCard title="Opening Receivables" value={`BDT ${Number(stats.total_receivables).toLocaleString()}`} subtitle="Posted" icon={ArrowUpRight} color="rose" />
                    <StatCard title="Opening Advances" value={`BDT ${Number(stats.total_advances).toLocaleString()}`} subtitle="Posted" icon={ArrowDownLeft} color="emerald" />
                    <StatCard title="Initialized" value={stats.initialized_customers} subtitle="Customers" icon={CheckCircle2} color="blue" />
                    <StatCard title="Confirmed Zero" value={stats.confirmed_zero_customers} subtitle="Customers" icon={Users} color="indigo" />
                    <StatCard title="Uninitialized" value={stats.uninitialized_customers} subtitle="Pending" icon={Clock} color="amber" />
                    <StatCard title="Drafts" value={stats.draft_count} subtitle="Unposted" icon={FileSpreadsheet} color="rose" />
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-3 lg:max-w-3xl">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search COB code, customer..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-9"
                            />
                        </div>
                        <Select value={openingType} onValueChange={setOpeningType}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Types</SelectItem>
                                <SelectItem value="receivable">Receivable</SelectItem>
                                <SelectItem value="advance">Advance</SelectItem>
                                <SelectItem value="confirmed_zero">Confirmed Zero</SelectItem>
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
                    </div>
                    <div className="flex gap-2">
                        <Button size="sm" onClick={applyFilters}>Filter</Button>
                        <Button size="sm" variant="ghost" onClick={resetFilters}>
                            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
                        </Button>
                    </div>
                </ErpFilterBar>

                {openingBalances.data.length === 0 ? (
                    <EmptyState
                        icon={FileSpreadsheet}
                        title="No opening balance documents"
                        description="Create an opening balance draft to initialize a customer's historical receivable, advance, or zero balance."
                        action={
                            canManage ? (
                                <Button asChild>
                                    <Link href="/grocery/customer-opening-balances/create">
                                        <Plus className="mr-2 h-4 w-4" /> New Opening Balance
                                    </Link>
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <ErpSectionCard title="Opening Balance Documents" description={`${openingBalances.total} records`}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b text-xs text-muted-foreground uppercase">
                                        <th className="py-3 pr-4">Reference</th>
                                        <th className="py-3 pr-4">Customer</th>
                                        <th className="py-3 pr-4">Type</th>
                                        <th className="py-3 pr-4">Amount</th>
                                        <th className="py-3 pr-4">Date</th>
                                        <th className="py-3 pr-4">Status</th>
                                        <th className="py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {openingBalances.data.map((ob) => (
                                        <tr key={ob.id} className="hover:bg-muted/30">
                                            <td className="py-3 pr-4 font-mono text-xs">{ob.reference_number}</td>
                                            <td className="py-3 pr-4">
                                                <div className="font-medium">{ob.customer?.name}</div>
                                                <div className="font-mono text-xs text-muted-foreground">{ob.customer?.customer_code}</div>
                                            </td>
                                            <td className="py-3 pr-4 capitalize">{ob.opening_type.replace('_', ' ')}</td>
                                            <td className="py-3 pr-4 font-mono">BDT {Number(ob.amount).toLocaleString()}</td>
                                            <td className="py-3 pr-4 text-xs">{ob.opening_date}</td>
                                            <td className="py-3 pr-4"><Badge variant="outline" className="capitalize">{ob.status}</Badge></td>
                                            <td className="py-3 text-right">
                                                <div className="flex justify-end gap-1">
                                                    <Button variant="ghost" size="sm" asChild>
                                                        <Link href={`/grocery/customer-opening-balances/${ob.id}`}><Eye className="h-4 w-4" /></Link>
                                                    </Button>
                                                    {canManage && ob.status === 'draft' && (
                                                        <Button variant="ghost" size="sm" asChild>
                                                            <Link href={`/grocery/customer-opening-balances/${ob.id}/edit`}><Edit className="h-4 w-4" /></Link>
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
