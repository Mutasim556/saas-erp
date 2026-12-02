import { Head, Link, router } from '@inertiajs/react';
import {
    Building2,
    CheckCircle2,
    Download,
    Edit,
    Eye,
    LayoutGrid,
    LayoutList,
    Lock,
    Plus,
    RotateCcw,
    Search,
    Tag,
    Upload,
    User,
    UserCheck,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable, DataTableColumnHeader, useActiveRow } from '@/components/data-table';
import { type PaginationMeta } from '@/components/ServerPagination';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    customers: { data: any[]; total: number; current_page?: number; last_page?: number; links?: any[] };
    stats: {
        total: number;
        active: number;
        individual: number;
        organization: number;
        wholesale_pricing: number;
        has_walk_in: boolean;
    };
    shops: { id: number; name: string }[];
    filters: {
        search: string;
        status: string;
        identity_type: string;
        preferred_shop_id: string;
        pricing_preference: string;
        sort: string;
    };
    canManage: boolean;
    canViewPersonalData: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customers', href: '/grocery/customers' },
];

export default function CustomersIndex({ customers, stats, shops = [], filters, canManage, canViewPersonalData }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [identityType, setIdentityType] = useState(filters.identity_type);
    const [preferredShopId, setPreferredShopId] = useState(filters.preferred_shop_id);
    const [pricingPreference, setPricingPreference] = useState(filters.pricing_preference);
    const [sort, setSort] = useState(filters.sort);
    const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
    const { activeRowId, activateRow } = useActiveRow<number>();

    const navigatePage = (page: number, nextPerPage?: number) => {
        router.get(
            '/grocery/customers',
            {
                search: search || undefined,
                status: status !== 'all' ? status : undefined,
                identity_type: identityType !== 'all' ? identityType : undefined,
                preferred_shop_id: preferredShopId !== 'all' ? preferredShopId : undefined,
                pricing_preference: pricingPreference !== 'all' ? pricingPreference : undefined,
                sort: sort !== 'newest' ? sort : undefined,
                per_page: nextPerPage ?? ((customers as any).per_page || 10),
                page,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const columns = useMemo<ColumnDef<any>[]>(
        () => [
            {
                id: 'name',
                accessorKey: 'name',
                meta: { label: 'Customer' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Customer" />,
                cell: ({ row }) => {
                    const customer = row.original;
                    return (
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-medium">{customer.name}</span>
                                {customer.is_walk_in && (
                                    <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300">Walk-in</Badge>
                                )}
                            </div>
                            <div className="font-mono text-xs text-muted-foreground">
                                {customer.customer_code}
                                {customer.name_bn ? ` · ${customer.name_bn}` : ''}
                            </div>
                        </div>
                    );
                },
            },
            {
                id: 'identity_pricing',
                accessorFn: (r) => `${r.identity_type} ${r.pricing_preference}`,
                enableSorting: false,
                meta: { label: 'Identity / Pricing' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Identity / Pricing" />,
                cell: ({ row }) => (
                    <span className="text-xs capitalize">
                        {row.original.identity_type} · {row.original.pricing_preference}
                    </span>
                ),
            },
            {
                id: 'primary_phone',
                accessorKey: 'primary_phone',
                enableSorting: false,
                meta: { label: 'Phone' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Phone" />,
                cell: ({ row }) => <span className="font-mono text-xs">{row.original.primary_phone || '—'}</span>,
            },
            {
                id: 'preferred_shop',
                accessorFn: (r) => r.preferred_shop?.name || 'Any shop',
                enableSorting: false,
                meta: { label: 'Preferred Shop' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Preferred Shop" />,
                cell: ({ row }) => (
                    <span className="text-xs text-muted-foreground">{row.original.preferred_shop?.name || 'Any shop'}</span>
                ),
            },
            {
                id: 'status',
                accessorKey: 'status',
                enableSorting: false,
                meta: { label: 'Status' },
                header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
                cell: ({ row }) => {
                    const customer = row.original;
                    return canManage ? (
                        <StatusSwitch
                            status={customer.status}
                            url={`/grocery/customers/${customer.id}/status`}
                            label={`Toggle status for ${customer.name}`}
                        />
                    ) : (
                        <Badge variant="outline">{customer.status}</Badge>
                    );
                },
            },
            {
                id: 'actions',
                enableHiding: false,
                enableSorting: false,
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) => {
                    const customer = row.original;
                    return (
                        <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" asChild onClick={() => activateRow(customer.id)}>
                                <Link href={`/grocery/customers/${customer.id}`}>
                                    <Eye className="h-4 w-4" />
                                </Link>
                            </Button>
                            {canManage && (
                                <Button variant="ghost" size="sm" asChild onClick={() => activateRow(customer.id)}>
                                    <Link href={`/grocery/customers/${customer.id}/edit`}>
                                        <Edit className="h-4 w-4" />
                                    </Link>
                                </Button>
                            )}
                        </div>
                    );
                },
            },
        ],
        [canManage, activateRow],
    );

    const [importOpen, setImportOpen] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importMode, setImportMode] = useState<'create' | 'update'>('create');
    const [importResult, setImportResult] = useState<any>(null);
    const [importing, setImporting] = useState(false);

    const applyFilters = () => {
        router.get(
            '/grocery/customers',
            {
                search: search || undefined,
                status: status !== 'all' ? status : undefined,
                identity_type: identityType !== 'all' ? identityType : undefined,
                preferred_shop_id: preferredShopId !== 'all' ? preferredShopId : undefined,
                pricing_preference: pricingPreference !== 'all' ? pricingPreference : undefined,
                sort: sort !== 'newest' ? sort : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('all');
        setIdentityType('all');
        setPreferredShopId('all');
        setPricingPreference('all');
        setSort('newest');
        router.get('/grocery/customers', {}, { preserveState: true, replace: true });
    };

    const ensureWalkIn = () => {
        router.post('/grocery/customers/ensure-walk-in');
    };

    const runImport = async (dryRun: boolean) => {
        if (!importFile) return;
        setImporting(true);
        try {
            const formData = new FormData();
            formData.append('file', importFile);
            formData.append('mode', importMode);
            formData.append('dry_run', dryRun ? '1' : '0');

            const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const res = await fetch('/grocery/customers/import', {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                body: formData,
            });
            const json = await res.json();
            setImportResult(json);
            if (!dryRun && json.errors?.length === 0) {
                router.reload({ only: ['customers', 'stats'] });
            }
        } finally {
            setImporting(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customers" />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Customers"
                    description="Business-level customer directory with individual/organization profiles, optional walk-in identity, and personal data protection."
                    icon={Users}
                    accent="emerald"
                    meta={
                        <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="font-mono text-xs">
                                {stats.total} Registered
                            </Badge>
                            {!canViewPersonalData && (
                                <Badge variant="outline" className="gap-1 text-xs">
                                    <Lock className="h-3 w-3" />
                                    PII Masked
                                </Badge>
                            )}
                        </div>
                    }
                    actions={
                        <>
                            {canManage && (
                                <Dialog open={importOpen} onOpenChange={setImportOpen}>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" size="sm">
                                            <Upload className="mr-2 h-4 w-4" />
                                            Import
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-w-lg">
                                        <DialogHeader>
                                            <DialogTitle>Import Customers (XLSX / CSV)</DialogTitle>
                                            <DialogDescription>
                                                Validate with Dry-Run before saving. Leading zeros on phone numbers and Bangla text are preserved.
                                            </DialogDescription>
                                        </DialogHeader>
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3 text-xs">
                                                <span>Need the standard column format?</span>
                                                <a href="/grocery/customers/import-template" className="font-medium text-emerald-600 underline">
                                                    Download XLSX Template
                                                </a>
                                            </div>
                                            <div className="space-y-2">
                                                <Label>Import Mode</Label>
                                                <Select value={importMode} onValueChange={(v) => setImportMode(v as 'create' | 'update')}>
                                                    <SelectTrigger>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="create">Create New Customers</SelectItem>
                                                        <SelectItem value="update">Update Existing (by customer_code)</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label>File (.xlsx or .csv)</Label>
                                                <Input
                                                    type="file"
                                                    accept=".xlsx,.csv,.txt"
                                                    onChange={(e) => {
                                                        setImportFile(e.target.files?.[0] ?? null);
                                                        setImportResult(null);
                                                    }}
                                                />
                                            </div>
                                            <div className="flex gap-2">
                                                <Button type="button" variant="outline" disabled={!importFile || importing} onClick={() => runImport(true)}>
                                                    Dry-Run Validate
                                                </Button>
                                                <Button type="button" disabled={!importFile || importing} onClick={() => runImport(false)}>
                                                    Execute Import
                                                </Button>
                                            </div>
                                            {importResult && (
                                                <div className="space-y-2 rounded-lg border p-3 text-xs">
                                                    <div className="font-medium">
                                                        {importResult.dry_run ? 'Dry-Run Result' : 'Import Complete'}: {importResult.valid_rows}/{importResult.total_rows} valid · Created {importResult.created_count} · Updated {importResult.updated_count}
                                                    </div>
                                                    {importResult.warnings?.length > 0 && (
                                                        <div className="text-amber-600">
                                                            Warnings: {importResult.warnings.map((w: any) => `Row ${w.row}: ${w.message}`).join(' | ')}
                                                        </div>
                                                    )}
                                                    {importResult.errors?.length > 0 && (
                                                        <div className="text-destructive">
                                                            Errors: {importResult.errors.map((e: any) => `Row ${e.row}: ${e.message}`).join(' | ')}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </DialogContent>
                                </Dialog>
                            )}
                            {canViewPersonalData && (
                                <Button variant="outline" size="sm" asChild>
                                    <a href="/grocery/customers/export?format=xlsx">
                                        <Download className="mr-2 h-4 w-4" />
                                        Export XLSX
                                    </a>
                                </Button>
                            )}
                            {canManage && !stats.has_walk_in && (
                                <Button variant="outline" size="sm" onClick={ensureWalkIn}>
                                    <UserCheck className="mr-2 h-4 w-4" />
                                    Ensure Walk-in
                                </Button>
                            )}
                            {canManage && (
                                <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" asChild>
                                    <Link href="/grocery/customers/create">
                                        <Plus className="mr-2 h-4 w-4" />
                                        New Customer
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <MetricCardGrid columns={5}>
                    <MetricCard
                        index={0}
                        title="Total Customers"
                        value={stats.total}
                        subtitle="Business directory"
                        icon={Users}
                        color="emerald"
                        active={status === 'all' && identityType === 'all' && pricingPreference === 'all'}
                        onClick={resetFilters}
                    />
                    <MetricCard
                        index={1}
                        title="Active"
                        value={stats.active}
                        subtitle="Available at POS"
                        icon={CheckCircle2}
                        color="blue"
                        active={status === 'active'}
                        onClick={() => {
                            const next = status === 'active' ? 'all' : 'active';
                            setStatus(next);
                            router.get('/grocery/customers', { status: next !== 'all' ? next : undefined }, { preserveState: true, replace: true });
                        }}
                    />
                    <MetricCard
                        index={2}
                        title="Individuals"
                        value={stats.individual}
                        subtitle="Personal buyers"
                        icon={User}
                        color="indigo"
                        active={identityType === 'individual'}
                        onClick={() => {
                            const next = identityType === 'individual' ? 'all' : 'individual';
                            setIdentityType(next);
                            router.get('/grocery/customers', { identity_type: next !== 'all' ? next : undefined }, { preserveState: true, replace: true });
                        }}
                    />
                    <MetricCard
                        index={3}
                        title="Organizations"
                        value={stats.organization}
                        subtitle="B2B / corporate"
                        icon={Building2}
                        color="amber"
                        active={identityType === 'organization'}
                        onClick={() => {
                            const next = identityType === 'organization' ? 'all' : 'organization';
                            setIdentityType(next);
                            router.get('/grocery/customers', { identity_type: next !== 'all' ? next : undefined }, { preserveState: true, replace: true });
                        }}
                    />
                    <MetricCard
                        index={4}
                        title="Wholesale Tier"
                        value={stats.wholesale_pricing}
                        subtitle="Pricing preference"
                        icon={Tag}
                        color="rose"
                        active={pricingPreference === 'wholesale'}
                        onClick={() => {
                            const next = pricingPreference === 'wholesale' ? 'all' : 'wholesale';
                            setPricingPreference(next);
                            router.get('/grocery/customers', { pricing_preference: next !== 'all' ? next : undefined }, { preserveState: true, replace: true });
                        }}
                    />
                </MetricCardGrid>

                <ErpFilterBar>
                    <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                        <div className="relative lg:col-span-2">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder={canViewPersonalData ? 'Search name, code, phone...' : 'Search name or code...'}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                className="pl-9"
                            />
                        </div>
                        <Select value={identityType} onValueChange={setIdentityType}>
                            <SelectTrigger>
                                <SelectValue placeholder="Identity" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Identities</SelectItem>
                                <SelectItem value="individual">Individual</SelectItem>
                                <SelectItem value="organization">Organization</SelectItem>
                                <SelectItem value="walk_in">Walk-in Only</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={pricingPreference} onValueChange={setPricingPreference}>
                            <SelectTrigger>
                                <SelectValue placeholder="Pricing" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Pricing</SelectItem>
                                <SelectItem value="retail">Retail</SelectItem>
                                <SelectItem value="wholesale">Wholesale</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={preferredShopId} onValueChange={setPreferredShopId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Preferred Shop" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Shops</SelectItem>
                                {shops.map((s) => (
                                    <SelectItem key={s.id} value={String(s.id)}>
                                        {s.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger>
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                                <SelectItem value="archived">Archived</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Select value={sort} onValueChange={setSort}>
                            <SelectTrigger className="w-[140px]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="newest">Newest First</SelectItem>
                                <SelectItem value="name_asc">Name (A–Z)</SelectItem>
                                <SelectItem value="name_desc">Name (Z–A)</SelectItem>
                                <SelectItem value="code_asc">Code (Asc)</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button size="sm" onClick={applyFilters}>
                            Filter
                        </Button>
                        <Button size="sm" variant="ghost" onClick={resetFilters}>
                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                            Reset
                        </Button>
                        <div className="ml-auto flex rounded-md border p-0.5">
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                                className="h-7 px-2"
                                onClick={() => setViewMode('table')}
                            >
                                <LayoutList className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === 'card' ? 'secondary' : 'ghost'}
                                className="h-7 px-2"
                                onClick={() => setViewMode('card')}
                            >
                                <LayoutGrid className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </ErpFilterBar>

                {customers.data.length === 0 ? (
                    <EmptyState
                        icon={Users}
                        title="No customers found"
                        description="Register your first customer or enable an optional walk-in customer for counter sales."
                        action={
                            canManage ? (
                                <div className="flex flex-wrap justify-center gap-2">
                                    {!stats.has_walk_in && (
                                        <Button variant="outline" onClick={ensureWalkIn}>
                                            <UserCheck className="mr-2 h-4 w-4" />
                                            Ensure Walk-in Customer
                                        </Button>
                                    )}
                                    <Button asChild>
                                        <Link href="/grocery/customers/create">
                                            <Plus className="mr-2 h-4 w-4" />
                                            New Customer
                                        </Link>
                                    </Button>
                                </div>
                            ) : undefined
                        }
                    />
                ) : viewMode === 'card' ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {customers.data.map((customer) => (
                            <ErpSectionCard key={customer.id} title={customer.name} description={customer.customer_code}>
                                <div className="space-y-3 text-xs">
                                    <div className="flex flex-wrap gap-1.5">
                                        <Badge variant="outline" className="capitalize">
                                            {customer.identity_type}
                                        </Badge>
                                        <Badge variant="outline" className="capitalize">
                                            {customer.pricing_preference}
                                        </Badge>
                                        {customer.is_walk_in && (
                                            <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300">Walk-in</Badge>
                                        )}
                                    </div>
                                    <div className="text-muted-foreground">Phone: {customer.primary_phone || '—'}</div>
                                    <div className="text-muted-foreground">
                                        Preferred Shop: {customer.preferred_shop?.name || 'Any shop'}
                                    </div>
                                    <div className="flex items-center justify-between border-t pt-3">
                                        {canManage ? (
                                            <StatusSwitch
                                                status={customer.status}
                                                url={`/grocery/customers/${customer.id}/status`}
                                                label={`Toggle status for ${customer.name}`}
                                            />
                                        ) : (
                                            <Badge variant="outline">{customer.status}</Badge>
                                        )}
                                        <div className="flex gap-1">
                                            <Button variant="ghost" size="sm" asChild>
                                                <Link href={`/grocery/customers/${customer.id}`}>
                                                    <Eye className="h-4 w-4" />
                                                </Link>
                                            </Button>
                                            {canManage && (
                                                <Button variant="ghost" size="sm" asChild>
                                                    <Link href={`/grocery/customers/${customer.id}/edit`}>
                                                        <Edit className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </ErpSectionCard>
                        ))}
                    </div>
                ) : (
                    <DataTable
                        tableId="grocery_customers_directory"
                        columns={columns}
                        data={customers.data}
                        getRowId={(row) => String(row.id)}
                        manualPagination={(customers as any).last_page !== undefined}
                        paginationMeta={(customers as any).last_page !== undefined ? (customers as unknown as PaginationMeta) : undefined}
                        onPageChange={(p) => navigatePage(p)}
                        onPerPageChange={(n) => navigatePage(1, n)}
                        defaultColumnPinning={{ left: ['name'], right: ['actions'] }}
                        activeRowId={activeRowId}
                    />
                )}
            </div>
        </AppLayout>
    );
}
