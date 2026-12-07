import BusinessDetailsModal, { type DetailsTabKey } from '@/platform/components/BusinessDetailsModal';
import EditBusinessModal from '@/platform/components/EditBusinessModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ColumnDef,
    SortingState,
    VisibilityState,
    flexRender,
    getCoreRowModel,
    getSortedRowModel,
    useReactTable,
} from '@tanstack/react-table';
import { motion, useReducedMotion } from 'framer-motion';
import {
    Activity,
    ArrowUpDown,
    Building2,
    CheckCircle2,
    Clock3,
    Columns3,
    Download,
    Edit3,
    Eye,
    History,
    MoreHorizontal,
    Plus,
    Power,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldAlert,
    ShieldX,
    Store,
    TrendingUp,
    Users,
    Warehouse,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

interface BusinessRow {
    id: number;
    name: string;
    name_bn?: string | null;
    slug: string;
    code?: string | null;
    business_type: string;
    status: string;
    timezone: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    country?: string | null;
    owner_name: string | null;
    owner_email: string | null;
    shop_count: number;
    warehouse_count: number;
    onboarding_progress: number;
    created_at: string;
}

interface Props {
    admin: any;
    kpis: {
        total_businesses: number;
        active_businesses: number;
        pending_activation: number;
        suspended_businesses: number;
        new_registrations: number;
        business_owners: number;
    };
    businesses: {
        data: BusinessRow[];
        total: number;
        current_page: number;
        last_page: number;
        per_page: number;
    };
    filters: {
        search: string;
        status: string;
        business_type: string;
        period: string;
        per_page: number;
        sort_by: string;
        sort_dir: string;
    };
    analytics: {
        growthSeries: Array<{ date: string; registrations: number; activations: number }>;
        lifecycleDistribution: Array<{ name: string; key: string; value: number; color: string }>;
        categoryRanking: Array<{ category: string; key: string; count: number; percentage: number }>;
        onboardingStages: Array<{ stage: string; count: number }>;
        locationDistribution: Array<{ name: string; shops: number; warehouses: number }>;
        ownerGrowth: Array<{ date: string; owners: number }>;
        recentLifecycle: Array<{
            id: number;
            action: string;
            resource_id: string;
            details: string;
            created_at: string;
            actor_name: string | null;
        }>;
    };
}

function CountUp({ value }: { value: number }) {
    const prefersReduced = useReducedMotion();
    const [display, setDisplay] = useState(prefersReduced ? value : 0);

    useEffect(() => {
        if (prefersReduced) {
            setDisplay(value);
            return;
        }
        let frame = 0;
        const totalFrames = 24;
        const timer = setInterval(() => {
            frame++;
            setDisplay(Math.round((value * frame) / totalFrames));
            if (frame >= totalFrames) clearInterval(timer);
        }, 28);
        return () => clearInterval(timer);
    }, [value, prefersReduced]);

    return <>{display}</>;
}

export default function PlatformBusinesses({ admin, kpis, businesses, filters, analytics }: Props) {
    const prefersReduced = useReducedMotion();
    const [activeTab, setActiveTab] = useState<'overview' | 'directory' | 'onboarding'>('overview');
    const [search, setSearch] = useState(filters.search ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [typeFilter, setTypeFilter] = useState(filters.business_type ?? '');
    const [periodFilter, setPeriodFilter] = useState(filters.period ?? '30d');
    const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
    const [selectedRowId, setSelectedRowId] = useState<number | null>(null);

    const [detailsBusiness, setDetailsBusiness] = useState<BusinessRow | null>(null);
    const [detailsTab, setDetailsTab] = useState<'overview' | 'locations' | 'onboarding' | 'subscription'>('overview');
    const [editBusiness, setEditBusiness] = useState<BusinessRow | null>(null);
    const [statusModal, setStatusModal] = useState<{ business: BusinessRow; target: 'active' | 'suspended' } | null>(null);

    const statusForm = useForm({ status: 'suspended', reason: '' });
    const editForm = useForm({
        name: '',
        name_bn: '',
        business_type: 'grocery',
        phone: '',
        email: '',
        address: '',
        timezone: 'Asia/Dhaka',
    });

    const applyFilters = (overrides: Record<string, string | number> = {}) => {
        router.get(
            '/admin/businesses',
            {
                search,
                status: statusFilter,
                business_type: typeFilter,
                period: periodFilter,
                per_page: filters.per_page ?? 10,
                ...overrides,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('');
        setTypeFilter('');
        setPeriodFilter('30d');
        router.get('/admin/businesses', {}, { preserveState: true });
    };

    const openEditModal = (b: BusinessRow) => {
        editForm.setData({
            name: b.name,
            name_bn: b.name_bn ?? '',
            business_type: b.business_type ?? 'grocery',
            phone: b.phone ?? '',
            email: b.email ?? '',
            address: b.address ?? '',
            timezone: b.timezone ?? 'Asia/Dhaka',
        });
        setEditBusiness(b);
    };

    const handleEditSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!editBusiness) return;
        editForm.put(`/admin/businesses/${editBusiness.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditBusiness(null),
        });
    };

    const handleStatusSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!statusModal) return;
        statusForm.post(`/admin/businesses/${statusModal.business.id}/status`, {
            preserveScroll: true,
            onSuccess: () => setStatusModal(null),
        });
    };

    const exportUrl = `/admin/businesses/export?search=${encodeURIComponent(search)}&status=${encodeURIComponent(statusFilter)}&business_type=${encodeURIComponent(typeFilter)}&period=${encodeURIComponent(periodFilter)}`;

    const columns = useMemo<ColumnDef<BusinessRow>[]>(
        () => [
            {
                accessorKey: 'name',
                header: ({ column }) => (
                    <button
                        type="button"
                        onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
                        className="flex items-center gap-1 font-semibold"
                    >
                        Business
                        <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                ),
                cell: ({ row }) => {
                    const b = row.original;
                    const initials = b.name
                        .split(' ')
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() ?? '')
                        .join('');
                    return (
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-xs font-bold text-indigo-500">
                                {initials || 'B'}
                            </div>
                            <div className="min-w-0">
                                <div className="truncate font-semibold">{b.name}</div>
                                <div className="truncate font-mono text-[11px] text-muted-foreground">
                                    {b.code || b.slug}
                                </div>
                            </div>
                        </div>
                    );
                },
            },
            {
                accessorKey: 'owner_name',
                header: 'Owner',
                cell: ({ row }) => (
                    <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{row.original.owner_name ?? '—'}</div>
                        <div className="truncate text-xs text-muted-foreground">{row.original.owner_email ?? '—'}</div>
                    </div>
                ),
            },
            {
                accessorKey: 'business_type',
                header: 'Type',
                cell: ({ row }) => (
                    <Badge variant="outline" className="capitalize">
                        {row.original.business_type || 'grocery'}
                    </Badge>
                ),
            },
            {
                accessorKey: 'shop_count',
                header: 'Locations',
                cell: ({ row }) => (
                    <div className="text-xs font-medium">
                        {row.original.shop_count} Shop · {row.original.warehouse_count} WH
                    </div>
                ),
            },
            {
                accessorKey: 'onboarding_progress',
                header: 'Onboarding',
                cell: ({ row }) => (
                    <div className="w-24">
                        <div className="mb-1 flex justify-between text-[11px]">
                            <span>{row.original.onboarding_progress}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${row.original.onboarding_progress}%` }}
                            />
                        </div>
                    </div>
                ),
            },
            {
                accessorKey: 'status',
                header: 'Lifecycle Status',
                cell: ({ row }) => {
                    const s = row.original.status;
                    const cls =
                        s === 'active'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                            : s === 'suspended'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
                    return (
                        <Badge variant="outline" className={`capitalize ${cls}`}>
                            {s === 'inactive' ? 'Pending' : s}
                        </Badge>
                    );
                },
            },
            {
                id: 'subscription',
                header: 'Subscription',
                cell: () => <span className="text-xs text-muted-foreground">Not Configured</span>,
            },
            {
                id: 'actions',
                header: () => <span className="sr-only">Actions</span>,
                cell: ({ row }) => {
                    const b = row.original;
                    return (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Row actions">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-72 rounded-xl p-1.5">
                                <DropdownMenuLabel className="px-3 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground">
                                    BUSINESS MANAGEMENT
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                    className="h-10 px-3"
                                    onClick={() => {
                                        setSelectedRowId(b.id);
                                        setDetailsBusiness(b);
                                        setDetailsTab('overview');
                                    }}
                                >
                                    <Eye className="mr-2.5 h-4 w-4" />
                                    View Business Details
                                </DropdownMenuItem>
                                <DropdownMenuItem className="h-10 px-3" onClick={() => openEditModal(b)}>
                                    <Edit3 className="mr-2.5 h-4 w-4" />
                                    Edit Business
                                </DropdownMenuItem>

                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="px-3 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground">
                                    PEOPLE & LOCATIONS
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                    className="h-10 px-3"
                                    onClick={() => {
                                        setSelectedRowId(b.id);
                                        setDetailsBusiness(b);
                                        setDetailsTab('owners' as DetailsTabKey);
                                    }}
                                >
                                    <Users className="mr-2.5 h-4 w-4" />
                                    Manage Owners
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    className="h-10 px-3"
                                    onClick={() => {
                                        setSelectedRowId(b.id);
                                        setDetailsBusiness(b);
                                        setDetailsTab('locations' as DetailsTabKey);
                                    }}
                                >
                                    <Store className="mr-2.5 h-4 w-4" />
                                    View Shops & Warehouses
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    className="h-10 px-3"
                                    onClick={() => {
                                        setSelectedRowId(b.id);
                                        setDetailsBusiness(b);
                                        setDetailsTab('employees' as DetailsTabKey);
                                    }}
                                >
                                    <Users className="mr-2.5 h-4 w-4" />
                                    Review Employees
                                </DropdownMenuItem>

                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="px-3 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground">
                                    CONFIGURATION & HISTORY
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                    className="h-10 px-3"
                                    onClick={() => {
                                        setSelectedRowId(b.id);
                                        setDetailsBusiness(b);
                                        setDetailsTab('onboarding' as DetailsTabKey);
                                    }}
                                >
                                    <CheckCircle2 className="mr-2.5 h-4 w-4" />
                                    Review Onboarding
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    className="h-10 px-3"
                                    onClick={() => {
                                        setSelectedRowId(b.id);
                                        setDetailsBusiness(b);
                                        setDetailsTab('lifecycle' as DetailsTabKey);
                                    }}
                                >
                                    <History className="mr-2.5 h-4 w-4" />
                                    Lifecycle History
                                </DropdownMenuItem>

                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="px-3 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground">
                                    LIFECYCLE ACTIONS
                                </DropdownMenuLabel>
                                {b.status === 'active' ? (
                                    <DropdownMenuItem
                                        className="h-10 px-3 text-rose-600 focus:text-rose-600"
                                        onClick={() => {
                                            statusForm.setData({ status: 'suspended', reason: '' });
                                            setStatusModal({ business: b, target: 'suspended' });
                                        }}
                                    >
                                        <ShieldAlert className="mr-2.5 h-4 w-4" />
                                        Suspend Business
                                    </DropdownMenuItem>
                                ) : (
                                    <DropdownMenuItem
                                        className="h-10 px-3 text-emerald-600 focus:text-emerald-600"
                                        onClick={() => {
                                            statusForm.setData({ status: 'active', reason: '' });
                                            setStatusModal({ business: b, target: 'active' });
                                        }}
                                    >
                                        <Power className="mr-2.5 h-4 w-4" />
                                        {b.status === 'suspended' ? 'Reactivate Business' : 'Activate Business'}
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    );
                },
            },
        ],
        [],
    );

    const table = useReactTable({
        data: businesses.data,
        columns,
        state: { sorting, columnVisibility },
        onSortingChange: setSorting,
        onColumnVisibilityChange: setColumnVisibility,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        manualPagination: true,
    });

    const kpiCards = [
        {
            title: 'Total Businesses',
            value: kpis.total_businesses,
            desc: 'Registered business tenants',
            icon: Building2,
            gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)',
            filterStatus: '',
        },
        {
            title: 'Active Businesses',
            value: kpis.active_businesses,
            desc: 'Operationally active businesses',
            icon: CheckCircle2,
            gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)',
            filterStatus: 'active',
        },
        {
            title: 'Pending Activation',
            value: kpis.pending_activation,
            desc: 'Awaiting mandatory onboarding',
            icon: Clock3,
            gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 100%)',
            filterStatus: 'inactive',
        },
        {
            title: 'Suspended',
            value: kpis.suspended_businesses,
            desc: 'Businesses with restricted access',
            icon: ShieldX,
            gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)',
            filterStatus: 'suspended',
        },
        {
            title: 'New Registrations',
            value: kpis.new_registrations,
            desc: 'Registrations during selected period',
            icon: TrendingUp,
            gradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 100%)',
            filterStatus: '',
        },
        {
            title: 'Business Owners',
            value: kpis.business_owners,
            desc: 'Distinct eligible owner accounts',
            icon: Users,
            gradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 100%)',
            filterStatus: '',
        },
    ];

    return (
        <PlatformLayout admin={admin} title="Business Management">
            <Head title="Business Management" />

            <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 sm:p-6">
                {/* A. Premium Gradient Header */}
                <div
                    className="relative overflow-hidden rounded-2xl p-6 text-white shadow-sm"
                    style={{
                        background:
                            'var(--platform-gradient, linear-gradient(120deg, #1E1B4B, #3730A3, #6366F1))',
                    }}
                >
                    <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-xl" />
                    <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                                <Building2 className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    TENANT INTELLIGENCE
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">Business Management</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    Monitor business growth, onboarding and operational performance.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <RefreshButton className="bg-white/15 text-white hover:bg-white/25 border-0" />
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                asChild
                                className="bg-white/15 text-white hover:bg-white/25 border-0"
                            >
                                <a href={exportUrl}>
                                    <Download className="mr-1.5 h-4 w-4" />
                                    Export
                                </a>
                            </Button>
                            <Button size="sm" asChild className="bg-white text-indigo-950 hover:bg-white/90 font-semibold">
                                <Link href="/admin/businesses/create">
                                    <Plus className="mr-1.5 h-4 w-4" />
                                    Register Business
                                </Link>
                            </Button>
                        </div>
                    </div>
                </div>

                {/* B. Navigation Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b pb-3">
                    {[
                        { key: 'overview', label: 'Overview' },
                        { key: 'directory', label: 'All Businesses' },
                        { key: 'onboarding', label: 'Onboarding' },
                    ].map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setActiveTab(t.key as any)}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                activeTab === t.key
                                    ? 'text-white shadow-xs'
                                    : 'text-muted-foreground hover:bg-muted'
                            }`}
                            style={
                                activeTab === t.key
                                    ? { background: 'var(--platform-gradient, #4338CA)' }
                                    : undefined
                            }
                        >
                            {t.label}
                        </button>
                    ))}
                    <Link
                        href="/admin/businesses/lifecycle-history"
                        className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                    >
                        Lifecycle History
                    </Link>
                    <a
                        href={exportUrl}
                        className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                    >
                        Reports (CSV)
                    </a>
                </div>

                {/* C. Global Analytics Filters */}
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3.5 shadow-xs">
                    <div className="w-44">
                        <SearchableSelect
                            value={periodFilter}
                            onValueChange={(v) => {
                                setPeriodFilter(v);
                                applyFilters({ period: v });
                            }}
                            options={[
                                { value: 'today', label: 'Today' },
                                { value: 'yesterday', label: 'Yesterday' },
                                { value: '7d', label: 'Last 7 Days' },
                                { value: '30d', label: 'Last 30 Days' },
                                { value: '90d', label: 'Last 90 Days' },
                                { value: 'this_month', label: 'This Month' },
                                { value: 'this_year', label: 'This Year' },
                                { value: 'all', label: 'All Time' },
                            ]}
                            placeholder="Reporting Period"
                        />
                    </div>
                    <div className="w-40">
                        <SearchableSelect
                            value={typeFilter}
                            onValueChange={(v) => {
                                setTypeFilter(v);
                                applyFilters({ business_type: v });
                            }}
                            options={[
                                { value: '', label: 'All Types' },
                                { value: 'grocery', label: 'Grocery' },
                                { value: 'retail', label: 'Retail' },
                            ]}
                            placeholder="Business Type"
                        />
                    </div>
                    <div className="w-44">
                        <SearchableSelect
                            value={statusFilter}
                            onValueChange={(v) => {
                                setStatusFilter(v);
                                applyFilters({ status: v });
                            }}
                            options={[
                                { value: '', label: 'All Statuses' },
                                { value: 'active', label: 'Active' },
                                { value: 'inactive', label: 'Pending Activation' },
                                { value: 'suspended', label: 'Suspended' },
                            ]}
                            placeholder="Lifecycle Status"
                        />
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        Reset
                    </Button>
                </div>

                {/* D. Six Compact Animated KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((card, idx) => {
                        const Icon = card.icon;
                        return (
                            <motion.button
                                key={card.title}
                                type="button"
                                onClick={() => {
                                    setStatusFilter(card.filterStatus);
                                    applyFilters({ status: card.filterStatus });
                                }}
                                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.25, delay: idx * 0.05 }}
                                whileHover={prefersReduced ? undefined : { y: -3 }}
                                className="relative flex min-h-[120px] flex-col justify-between overflow-hidden rounded-[14px] p-4 text-left text-white shadow-sm"
                                style={{ background: card.gradient }}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[13px] font-medium text-white/90">{card.title}</span>
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                                        <Icon className="h-4 w-4 text-white" />
                                    </span>
                                </div>
                                <div>
                                    <div className="text-3xl font-bold tracking-tight">
                                        <CountUp value={card.value} />
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-white/80">{card.desc}</div>
                                </div>
                            </motion.button>
                        );
                    })}
                </div>

                {/* E–J. 12-Column Analytics Grid (Overview & Onboarding) */}
                {activeTab !== 'directory' && (
                    <div className="grid grid-cols-12 gap-4">
                        {/* E. Business Growth Analysis (8 cols) */}
                        <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-8">
                            <div className="mb-4 flex items-center justify-between">
                                <div>
                                    <h2 className="text-base font-semibold">Business Growth Analysis</h2>
                                    <p className="text-xs text-muted-foreground">
                                        New registrations vs recorded activations
                                    </p>
                                </div>
                            </div>
                            <div className="h-[280px] w-full">
                                {analytics.growthSeries.length === 0 ? (
                                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                        No registration activity recorded for this period.
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={analytics.growthSeries} barGap={6}>
                                            <defs>
                                                <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#A78BFA" />
                                                    <stop offset="100%" stopColor="#4F46E5" />
                                                </linearGradient>
                                                <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#5EEAD4" />
                                                    <stop offset="100%" stopColor="#0D9488" />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                            <Tooltip />
                                            <Bar dataKey="registrations" name="Registrations" fill="url(#regGrad)" radius={[6, 6, 0, 0]} maxBarSize={32} />
                                            <Bar dataKey="activations" name="Activations" fill="url(#actGrad)" radius={[6, 6, 0, 0]} maxBarSize={32} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>

                        {/* F. Business Lifecycle Distribution (4 cols) */}
                        <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-4">
                            <h2 className="text-base font-semibold">Business Lifecycle</h2>
                            <p className="mb-3 text-xs text-muted-foreground">Current status distribution</p>
                            <div className="relative h-[200px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.lifecycleDistribution.filter((d) => d.value > 0)}
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius="66%"
                                            outerRadius="88%"
                                            paddingAngle={3}
                                            onClick={(entry: any) => {
                                                if (entry?.key) {
                                                    setStatusFilter(entry.key);
                                                    applyFilters({ status: entry.key });
                                                }
                                            }}
                                        >
                                            {analytics.lifecycleDistribution
                                                .filter((d) => d.value > 0)
                                                .map((entry) => (
                                                    <Cell key={entry.key} fill={entry.color} className="cursor-pointer" />
                                                ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-2xl font-bold">{kpis.total_businesses}</span>
                                    <span className="text-[11px] text-muted-foreground">Total</span>
                                </div>
                            </div>
                            <div className="mt-2 space-y-1.5 text-xs">
                                {analytics.lifecycleDistribution.map((d) => (
                                    <div key={d.key} className="flex items-center justify-between">
                                        <span className="flex items-center gap-2">
                                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                                            <span>{d.name}</span>
                                        </span>
                                        <span className="font-semibold">{d.value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* G. Business Category Ranking (6 cols) */}
                        <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-6">
                            <h2 className="text-base font-semibold">Business Category Ranking</h2>
                            <p className="mb-4 text-xs text-muted-foreground">Industry distribution across tenants</p>
                            <div className="space-y-3">
                                {analytics.categoryRanking.map((cat) => (
                                    <button
                                        key={cat.key}
                                        type="button"
                                        onClick={() => {
                                            setTypeFilter(cat.key);
                                            applyFilters({ business_type: cat.key });
                                        }}
                                        className="w-full space-y-1 text-left"
                                    >
                                        <div className="flex justify-between text-xs font-medium">
                                            <span>{cat.category}</span>
                                            <span>
                                                {cat.count} ({cat.percentage}%)
                                            </span>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                                                style={{ width: `${cat.percentage}%` }}
                                            />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* H. Onboarding Conversion (6 cols) */}
                        <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-6">
                            <h2 className="text-base font-semibold">Onboarding Conversion</h2>
                            <p className="mb-4 text-xs text-muted-foreground">Tenant setup readiness stages</p>
                            <div className="space-y-3">
                                {analytics.onboardingStages.map((st) => {
                                    const pct = kpis.total_businesses > 0 ? Math.round((st.count / kpis.total_businesses) * 100) : 0;
                                    return (
                                        <div key={st.stage} className="space-y-1">
                                            <div className="flex justify-between text-xs font-medium">
                                                <span>{st.stage}</span>
                                                <span>
                                                    {st.count} ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* I. Business Location Distribution (6 cols) */}
                        <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-6">
                            <h2 className="text-base font-semibold">Business Location Distribution</h2>
                            <p className="mb-3 text-xs text-muted-foreground">Shops vs Warehouses per business</p>
                            <div className="h-[220px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.locationDistribution}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="shops" name="Shops" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={24} />
                                        <Bar dataKey="warehouses" name="Warehouses" fill="#0EA5E9" radius={[4, 4, 0, 0]} maxBarSize={24} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* J. Business Owner Growth (6 cols) */}
                        <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-6">
                            <h2 className="text-base font-semibold">Business Owner Growth</h2>
                            <p className="mb-3 text-xs text-muted-foreground">Distinct owner accounts over period</p>
                            <div className="h-[220px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={analytics.ownerGrowth}>
                                        <defs>
                                            <linearGradient id="ownerGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                                                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Area type="monotone" dataKey="owners" stroke="#8B5CF6" strokeWidth={3} fill="url(#ownerGrad)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* K. Advanced TanStack Business Directory (12 cols) */}
                <div className="rounded-2xl border bg-card p-5 shadow-xs">
                    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                            <h2 className="text-base font-semibold">Business Directory</h2>
                            <p className="text-xs text-muted-foreground">
                                Showing {businesses.data.length} of {businesses.total} registered businesses
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilters({ search });
                                }}
                                className="relative"
                            >
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search business, owner or code..."
                                    className="h-8 w-56 pl-8 text-xs"
                                />
                            </form>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setDensity((d) => (d === 'comfortable' ? 'compact' : 'comfortable'))}
                            >
                                {density === 'comfortable' ? 'Compact' : 'Comfortable'}
                            </Button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm">
                                        <Columns3 className="mr-1.5 h-3.5 w-3.5" />
                                        Columns
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    {table
                                        .getAllColumns()
                                        .filter((c) => c.getCanHide())
                                        .map((col) => (
                                            <DropdownMenuCheckboxItem
                                                key={col.id}
                                                checked={col.getIsVisible()}
                                                onCheckedChange={(v) => col.toggleVisibility(!!v)}
                                            >
                                                {col.id}
                                            </DropdownMenuCheckboxItem>
                                        ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                                {table.getHeaderGroups().map((hg) => (
                                    <tr key={hg.id}>
                                        {hg.headers.map((header) => (
                                            <th key={header.id} className="px-4 py-3 font-semibold">
                                                {header.isPlaceholder
                                                    ? null
                                                    : flexRender(header.column.columnDef.header, header.getContext())}
                                            </th>
                                        ))}
                                    </tr>
                                ))}
                            </thead>
                            <tbody className="divide-y">
                                {table.getRowModel().rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={columns.length} className="py-10 text-center text-sm text-muted-foreground">
                                            No businesses match your current filters.
                                        </td>
                                    </tr>
                                ) : (
                                    table.getRowModel().rows.map((row) => (
                                        <tr
                                            key={row.original.id}
                                            className={`transition-colors hover:bg-muted/30 ${
                                                selectedRowId === row.original.id ? 'bg-indigo-500/10' : ''
                                            }`}
                                        >
                                            {row.getVisibleCells().map((cell) => (
                                                <td
                                                    key={cell.id}
                                                    className={density === 'compact' ? 'px-4 py-2' : 'px-4 py-3.5'}
                                                >
                                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                </td>
                                            ))}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Server-side Pagination */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                            <span>Rows per page:</span>
                            {[10, 25, 50, 100].map((size) => (
                                <button
                                    key={size}
                                    type="button"
                                    onClick={() => applyFilters({ per_page: size, page: 1 })}
                                    className={`rounded px-2 py-1 ${
                                        (filters.per_page ?? 10) === size
                                            ? 'bg-indigo-600 text-white font-semibold'
                                            : 'hover:bg-muted'
                                    }`}
                                >
                                    {size}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-2">
                            <span>
                                Page {businesses.current_page ?? 1} of {businesses.last_page ?? 1}
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={(businesses.current_page ?? 1) <= 1}
                                onClick={() => applyFilters({ page: (businesses.current_page ?? 1) - 1 })}
                            >
                                Previous
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={(businesses.current_page ?? 1) >= (businesses.last_page ?? 1)}
                                onClick={() => applyFilters({ page: (businesses.current_page ?? 1) + 1 })}
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                </div>

                {/* L. Recent Lifecycle Activity (12 cols) */}
                <div className="rounded-2xl border bg-card p-5 shadow-xs">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-semibold">Recent Lifecycle Activity</h2>
                            <p className="text-xs text-muted-foreground">Latest administrative & onboarding events</p>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/admin/businesses/lifecycle-history">View Full History</Link>
                        </Button>
                    </div>
                    {analytics.recentLifecycle.length === 0 ? (
                        <div className="py-6 text-center text-xs text-muted-foreground">
                            No lifecycle events recorded yet.
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {analytics.recentLifecycle.map((ev) => (
                                <div key={ev.id} className="flex items-start justify-between gap-3 rounded-xl border bg-muted/20 p-3 text-xs">
                                    <div className="flex items-start gap-2.5">
                                        <Activity className="mt-0.5 h-4 w-4 text-indigo-500" />
                                        <div>
                                            <div className="font-semibold capitalize">{ev.action.replaceAll('_', ' ')}</div>
                                            <div className="text-muted-foreground">{ev.details}</div>
                                        </div>
                                    </div>
                                    <div className="shrink-0 text-right text-[11px] text-muted-foreground">
                                        <div>{ev.actor_name ?? 'System'}</div>
                                        <div>{ev.created_at}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Business Details Modal */}
            <Dialog open={!!detailsBusiness} onOpenChange={(open) => !open && setDetailsBusiness(null)}>
                <DialogContent className="max-h-[90dvh] w-[min(94vw,1000px)] max-w-none overflow-hidden p-0">
                    {detailsBusiness && (
                        <div className="flex max-h-[90dvh] flex-col">
                            <div
                                className="shrink-0 p-6 text-white"
                                style={{ background: 'var(--platform-gradient, linear-gradient(120deg, #1E1B4B, #4338CA))' }}
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-xs font-mono text-white/80">
                                            {detailsBusiness.code || detailsBusiness.slug}
                                        </div>
                                        <h3 className="text-xl font-bold">{detailsBusiness.name}</h3>
                                    </div>
                                    <Badge className="bg-white/20 text-white capitalize">{detailsBusiness.status}</Badge>
                                </div>
                            </div>
                            <div className="flex gap-2 border-b px-6 py-2.5 text-xs font-semibold">
                                {(['overview', 'locations', 'onboarding', 'subscription'] as const).map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setDetailsTab(t)}
                                        className={`rounded-md px-3 py-1.5 capitalize ${
                                            detailsTab === t ? 'bg-indigo-600 text-white' : 'text-muted-foreground hover:bg-muted'
                                        }`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                            <div className="min-h-0 flex-1 overflow-y-auto p-6 text-sm">
                                {detailsTab === 'overview' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="rounded-xl border p-4">
                                            <div className="text-xs text-muted-foreground">Owner</div>
                                            <div className="mt-1 font-semibold">{detailsBusiness.owner_name ?? '—'}</div>
                                            <div className="text-xs text-muted-foreground">{detailsBusiness.owner_email ?? '—'}</div>
                                        </div>
                                        <div className="rounded-xl border p-4">
                                            <div className="text-xs text-muted-foreground">Type & Timezone</div>
                                            <div className="mt-1 font-semibold capitalize">{detailsBusiness.business_type}</div>
                                            <div className="text-xs text-muted-foreground">{detailsBusiness.timezone}</div>
                                        </div>
                                    </div>
                                )}
                                {detailsTab === 'locations' && (
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="rounded-xl border p-4">
                                            <Store className="mb-2 h-5 w-5 text-emerald-500" />
                                            <div className="text-2xl font-bold">{detailsBusiness.shop_count}</div>
                                            <div className="text-xs text-muted-foreground">Configured Shops</div>
                                        </div>
                                        <div className="rounded-xl border p-4">
                                            <Warehouse className="mb-2 h-5 w-5 text-sky-500" />
                                            <div className="text-2xl font-bold">{detailsBusiness.warehouse_count}</div>
                                            <div className="text-xs text-muted-foreground">Configured Warehouses</div>
                                        </div>
                                    </div>
                                )}
                                {detailsTab === 'onboarding' && (
                                    <div className="rounded-xl border p-4">
                                        <div className="text-xs text-muted-foreground">Onboarding Readiness</div>
                                        <div className="mt-1 text-2xl font-bold">{detailsBusiness.onboarding_progress}%</div>
                                    </div>
                                )}
                                {detailsTab === 'subscription' && (
                                    <div className="rounded-xl border p-4 text-muted-foreground">
                                        Subscription Status: <strong className="text-foreground">Not Configured</strong>
                                    </div>
                                )}
                            </div>
                            <div className="flex shrink-0 justify-end gap-2 border-t px-6 py-3">
                                <Button variant="outline" onClick={() => setDetailsBusiness(null)}>
                                    Close
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Edit Business Modal */}
            <Dialog open={!!editBusiness} onOpenChange={(open) => !open && setEditBusiness(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Business</DialogTitle>
                        <DialogDescription>Update business metadata without altering immutable identifiers.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleEditSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Business Name *</Label>
                            <Input
                                required
                                value={editForm.data.name}
                                onChange={(e) => editForm.setData('name', e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Phone</Label>
                            <Input
                                value={editForm.data.phone}
                                onChange={(e) => editForm.setData('phone', e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Address</Label>
                            <Input
                                value={editForm.data.address}
                                onChange={(e) => editForm.setData('address', e.target.value)}
                            />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setEditBusiness(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                {editForm.processing ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Lifecycle Confirmation Modal */}
            <Dialog open={!!statusModal} onOpenChange={(open) => !open && setStatusModal(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {statusModal?.target === 'suspended' ? 'Suspend Business' : 'Activate / Reactivate Business'}
                        </DialogTitle>
                        <DialogDescription>
                            {statusModal?.target === 'suspended'
                                ? `Suspending ${statusModal?.business.name} restricts tenant access while preserving all historical data.`
                                : `Activating ${statusModal?.business.name} restores full operational access.`}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleStatusSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Reason *</Label>
                            <Input
                                required
                                minLength={3}
                                value={statusForm.data.reason}
                                onChange={(e) => statusForm.setData('reason', e.target.value)}
                                placeholder="Enter administrative reason..."
                            />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setStatusModal(null)}>
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={statusForm.processing}
                                variant={statusModal?.target === 'suspended' ? 'destructive' : 'default'}
                            >
                                {statusForm.processing ? 'Processing...' : 'Confirm'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <BusinessDetailsModal
                businessId={detailsBusiness?.id ?? null}
                initialTab={detailsTab as DetailsTabKey}
                open={!!detailsBusiness}
                onOpenChange={(open) => !open && setDetailsBusiness(null)}
                onEditClick={(id) => {
                    const found = businesses.data.find((x) => x.id === id) ?? null;
                    setEditBusiness(found);
                }}
            />

            <EditBusinessModal
                businessId={editBusiness?.id ?? null}
                open={!!editBusiness}
                onOpenChange={(open) => !open && setEditBusiness(null)}
            />
        </PlatformLayout>
    );
}
