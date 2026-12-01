import { Head, Link, router } from '@inertiajs/react';
import {
    BookOpen,
    CheckCircle2,
    CreditCard,
    Download,
    Edit,
    Eye,
    Plus,
    RotateCcw,
    Search,
    ShoppingBag,
    Star,
    Truck,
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
    suppliers: { data: any[]; total: number };
    stats: { total: number; active: number; preferred: number; credit: number };
    filters: { search: string; status: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Suppliers', href: '/grocery/suppliers' },
];

const statusBadgeClass = (status: string) => {
    switch (status) {
        case 'active':
            return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400';
        case 'inactive':
            return 'bg-amber-500/15 text-amber-700 dark:text-amber-400';
        default:
            return 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
    }
};

export default function SuppliersIndex({ suppliers, stats, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);

    const applyFilters = () => {
        router.get(
            '/grocery/suppliers',
            { search: search || undefined, status: status !== 'all' ? status : undefined },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        router.get('/grocery/suppliers', {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Suppliers" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Suppliers"
                    description="Manage business-level suppliers, contacts, payment terms, mapped products, and return agreements."
                    icon={Truck}
                    accent="indigo"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            {stats.total} Registered
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <a href="/grocery/suppliers/export">
                                    <Download className="mr-2 h-4 w-4" />
                                    Export CSV
                                </a>
                            </Button>
                            <Button size="sm" className="bg-indigo-600 text-white hover:bg-indigo-700" asChild>
                                <Link href="/grocery/suppliers/create">
                                    <Plus className="mr-2 h-4 w-4" />
                                    New Supplier
                                </Link>
                            </Button>
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Suppliers" value={stats.total} subtitle="Business directory" icon={Users} color="indigo" />
                    <StatCard title="Active Suppliers" value={stats.active} subtitle="Approved for POs" icon={CheckCircle2} color="emerald" />
                    <StatCard title="Preferred" value={stats.preferred} subtitle="Priority vendors" icon={Star} color="amber" />
                    <StatCard title="Credit Terms" value={stats.credit} subtitle="Payable credit accounts" icon={CreditCard} color="blue" />
                </div>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
                        <div className="relative">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search name, code, phone..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-9"
                            />
                        </div>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                                <SelectItem value="archived">Archived</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" onClick={applyFilters}>
                            Apply Filters
                        </Button>
                        <Button variant="outline" size="icon" className="h-9 w-9" onClick={resetFilters} title="Reset filters">
                            <RotateCcw className="h-4 w-4" />
                        </Button>
                    </div>
                </ErpFilterBar>

                <ErpSectionCard
                    title={`Supplier Directory (${suppliers.total})`}
                    description="Click a supplier to inspect contacts, mapped products, quotations, ledger, and return agreements."
                    icon={Users}
                    accent="indigo"
                    contentClassName="p-0"
                >
                    {suppliers.data.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={Truck}
                                title="No suppliers found"
                                description="Register your first supplier or clear active filters to view the supplier directory."
                                action={
                                    <Button size="sm" asChild>
                                        <Link href="/grocery/suppliers/create">
                                            <Plus className="mr-2 h-4 w-4" />
                                            New Supplier
                                        </Link>
                                    </Button>
                                }
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Code</th>
                                        <th className="px-4 py-3 font-medium">Supplier</th>
                                        <th className="px-4 py-3 font-medium">Phone</th>
                                        <th className="px-4 py-3 font-medium">Payment Terms</th>
                                        <th className="px-4 py-3 text-right font-medium">Products</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {suppliers.data.map((s) => (
                                        <tr key={s.id} className="transition-colors hover:bg-muted/35">
                                            <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{s.supplier_code}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <Link href={`/grocery/suppliers/${s.id}`} className="font-semibold text-foreground hover:text-indigo-600 dark:hover:text-indigo-400">
                                                        {s.name}
                                                    </Link>
                                                    {s.is_preferred && (
                                                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[10px]">
                                                            <Star className="mr-1 h-2.5 w-2.5 fill-current" />
                                                            Preferred
                                                        </Badge>
                                                    )}
                                                </div>
                                                {s.name_bn && <div className="text-xs text-muted-foreground">{s.name_bn}</div>}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">{s.primary_phone ?? '—'}</td>
                                            <td className="px-4 py-3">
                                                <Badge variant="outline" className="uppercase text-[11px]">
                                                    {s.payment_terms_type}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right font-medium tabular-nums">{s.products_count}</td>
                                            <td className="px-4 py-3">
                                                <Badge className={statusBadgeClass(s.status)}>{s.status}</Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex justify-end gap-1">
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" title="View Details" asChild>
                                                        <Link href={`/grocery/suppliers/${s.id}`}>
                                                            <Eye className="h-4 w-4" />
                                                        </Link>
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit Supplier" asChild>
                                                        <Link href={`/grocery/suppliers/${s.id}/edit`}>
                                                            <Edit className="h-4 w-4" />
                                                        </Link>
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" title="Supplier Ledger" asChild>
                                                        <Link href={`/grocery/supplier-ledger?supplier_id=${s.id}`}>
                                                            <BookOpen className="h-4 w-4" />
                                                        </Link>
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" title="New Purchase" asChild>
                                                        <Link href={`/grocery/purchases/create?supplier_id=${s.id}`}>
                                                            <ShoppingBag className="h-4 w-4" />
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </ErpSectionCard>
            </div>
        </AppLayout>
    );
}
