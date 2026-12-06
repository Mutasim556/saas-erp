import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, Link, router } from '@inertiajs/react';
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
    ArrowLeft,
    ArrowRight,
    Building2,
    Columns3,
    Copy,
    Download,
    Eye,
    History,
    MoreHorizontal,
    RefreshCw,
    RotateCcw,
    Search,
    Settings2,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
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

interface EventRow {
    id: number;
    event_ref: string;
    action: string;
    resource_id: string;
    business_name: string;
    previous_status: string;
    new_status: string;
    result: string;
    details: string | null;
    created_at: string;
    admin_id: number | null;
    admin_name: string | null;
    admin_role: string | null;
}

interface Props {
    admin: any;
    kpis: {
        total_events: number;
        registrations: number;
        activations: number;
        suspensions: number;
        reactivations: number;
        admin_changes: number;
    };
    events: {
        data: EventRow[];
        total: number;
        current_page: number;
        last_page: number;
        per_page: number;
    };
    analytics: {
        activityTrend: Array<{
            date: string;
            registrations: number;
            activations: number;
            suspensions: number;
            reactivations: number;
        }>;
        eventDistribution: Array<{ name: string; key: string; value: number; color: string }>;
        adminRanking: Array<{ name: string; admin_id: number | null; count: number }>;
        statusTransitions: Array<{ label: string; count: number }>;
    };
    filterOptions: {
        businesses: Array<{ id: number; name: string }>;
        administrators: Array<{ id: number; name: string }>;
    };
    filters: {
        search: string;
        business_id: string;
        action: string;
        admin_id: string;
        period: string;
        per_page: number;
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

const ACTION_BADGE_MAP: Record<string, { label: string; cls: string }> = {
    business_registered: {
        label: 'Registered',
        cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
    },
    business_activated: {
        label: 'Activated',
        cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    },
    business_suspended: {
        label: 'Suspended',
        cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    },
    business_reactivated: {
        label: 'Reactivated',
        cls: 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30',
    },
    business_updated: {
        label: 'Updated',
        cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
    },
};

export default function LifecycleHistory({
    admin,
    kpis,
    events,
    analytics,
    filterOptions,
    filters,
}: Props) {
    const prefersReduced = useReducedMotion();
    const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
    const [search, setSearch] = useState(filters.search ?? '');
    const [businessId, setBusinessId] = useState(filters.business_id ?? '');
    const [actionFilter, setActionFilter] = useState(filters.action ?? '');
    const [adminId, setAdminId] = useState(filters.admin_id ?? '');
    const [period, setPeriod] = useState(filters.period ?? '30d');
    const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
    const [selectedEvent, setSelectedEvent] = useState<EventRow | null>(null);
    const [modalTab, setModalTab] = useState<'overview' | 'status' | 'administrator'>('overview');

    const applyFilters = (overrides: Record<string, string | number> = {}) => {
        router.get(
            '/admin/businesses/lifecycle-history',
            {
                search,
                business_id: businessId,
                action: actionFilter,
                admin_id: adminId,
                period,
                per_page: filters.per_page ?? 10,
                ...overrides,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setBusinessId('');
        setActionFilter('');
        setAdminId('');
        setPeriod('30d');
        router.get('/admin/businesses/lifecycle-history', {}, { preserveState: true });
    };

    const exportUrl = `/admin/businesses/lifecycle-history/export?search=${encodeURIComponent(search)}&business_id=${encodeURIComponent(businessId)}&action=${encodeURIComponent(actionFilter)}&admin_id=${encodeURIComponent(adminId)}&period=${encodeURIComponent(period)}`;

    const columns = useMemo<ColumnDef<EventRow>[]>(
        () => [
            {
                accessorKey: 'event_ref',
                header: 'Event Ref',
                cell: ({ row }) => (
                    <span className="font-mono text-xs font-semibold">{row.original.event_ref}</span>
                ),
            },
            {
                accessorKey: 'business_name',
                header: 'Business',
                cell: ({ row }) => (
                    <span className="font-semibold">{row.original.business_name}</span>
                ),
            },
            {
                accessorKey: 'action',
                header: 'Event Type',
                cell: ({ row }) => {
                    const meta = ACTION_BADGE_MAP[row.original.action] ?? {
                        label: row.original.action,
                        cls: 'bg-muted text-foreground',
                    };
                    return (
                        <Badge variant="outline" className={meta.cls}>
                            {meta.label}
                        </Badge>
                    );
                },
            },
            {
                accessorKey: 'previous_status',
                header: 'Transition',
                cell: ({ row }) => (
                    <span className="flex items-center gap-1.5 text-xs">
                        <span className="text-muted-foreground">{row.original.previous_status}</span>
                        <ArrowRight className="h-3 w-3 text-muted-foreground" />
                        <span className="font-semibold">{row.original.new_status}</span>
                    </span>
                ),
            },
            {
                accessorKey: 'admin_name',
                header: 'Performed By',
                cell: ({ row }) => (
                    <span className="text-xs font-medium">{row.original.admin_name ?? 'System'}</span>
                ),
            },
            {
                accessorKey: 'created_at',
                header: 'Date & Time',
                cell: ({ row }) => (
                    <span className="text-xs text-muted-foreground">{row.original.created_at}</span>
                ),
            },
            {
                id: 'actions',
                header: () => <span className="sr-only">Actions</span>,
                cell: ({ row }) => {
                    const ev = row.original;
                    return (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Event actions">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem
                                    onClick={() => {
                                        setSelectedEvent(ev);
                                        setModalTab('overview');
                                    }}
                                >
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Event Details
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => {
                                        setBusinessId(ev.resource_id);
                                        applyFilters({ business_id: ev.resource_id });
                                    }}
                                >
                                    Filter by This Business
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => navigator.clipboard?.writeText(ev.event_ref)}
                                >
                                    <Copy className="mr-2 h-4 w-4" />
                                    Copy Event Reference
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    );
                },
            },
        ],
        [],
    );

    const table = useReactTable({
        data: events.data,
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
            title: 'Total Events',
            value: kpis.total_events,
            desc: 'Recorded lifecycle activity',
            icon: History,
            gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)',
            action: '',
        },
        {
            title: 'Registrations',
            value: kpis.registrations,
            desc: 'New business registrations',
            icon: Building2,
            gradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 100%)',
            action: 'business_registered',
        },
        {
            title: 'Activations',
            value: kpis.activations,
            desc: 'Initial business activations',
            icon: ShieldCheck,
            gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)',
            action: 'business_activated',
        },
        {
            title: 'Suspensions',
            value: kpis.suspensions,
            desc: 'Recorded suspension events',
            icon: ShieldAlert,
            gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)',
            action: 'business_suspended',
        },
        {
            title: 'Reactivations',
            value: kpis.reactivations,
            desc: 'Suspended businesses restored',
            icon: RefreshCw,
            gradient: 'linear-gradient(135deg, #134E4A 0%, #0D9488 100%)',
            action: 'business_reactivated',
        },
        {
            title: 'Admin Changes',
            value: kpis.admin_changes,
            desc: 'Metadata & governance updates',
            icon: Settings2,
            gradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 100%)',
            action: 'business_updated',
        },
    ];

    const hasFiltered = Boolean(search || businessId || actionFilter || adminId);

    return (
        <PlatformLayout admin={admin} title="Lifecycle History">
            <Head title="Business Lifecycle History" />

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
                                <History className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    BUSINESS GOVERNANCE
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">Business Lifecycle History</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    Monitor business registrations, activations, suspensions and administrative changes.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                variant="secondary"
                                size="sm"
                                asChild
                                className="bg-white/15 text-white hover:bg-white/25 border-0"
                            >
                                <Link href="/admin/businesses">
                                    <ArrowLeft className="mr-1.5 h-4 w-4" />
                                    Back to Businesses
                                </Link>
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => router.reload()}
                                className="bg-white/15 text-white hover:bg-white/25 border-0"
                            >
                                <RefreshCw className="mr-1.5 h-4 w-4" />
                                Refresh
                            </Button>
                            <Button size="sm" asChild className="bg-white text-indigo-950 hover:bg-white/90 font-semibold">
                                <a href={exportUrl}>
                                    <Download className="mr-1.5 h-4 w-4" />
                                    Export History
                                </a>
                            </Button>
                        </div>
                    </div>
                </div>

                {/* B. Navigation Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b pb-3">
                    <Link
                        href="/admin/businesses"
                        className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                    >
                        Overview
                    </Link>
                    <Link
                        href="/admin/businesses"
                        className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                    >
                        All Businesses
                    </Link>
                    <span
                        className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs"
                        style={{ background: 'var(--platform-gradient, #4338CA)' }}
                    >
                        Lifecycle History
                    </span>
                </div>

                {/* C. Global Filter Toolbar */}
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3.5 shadow-xs">
                    <div className="w-40">
                        <SearchableSelect
                            value={period}
                            onValueChange={(v) => {
                                setPeriod(v);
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
                            placeholder="Period"
                        />
                    </div>
                    <div className="w-48">
                        <SearchableSelect
                            value={businessId}
                            onValueChange={(v) => {
                                setBusinessId(v);
                                applyFilters({ business_id: v });
                            }}
                            options={[
                                { value: '', label: 'All Businesses' },
                                ...filterOptions.businesses.map((b) => ({
                                    value: String(b.id),
                                    label: b.name,
                                })),
                            ]}
                            placeholder="All Businesses"
                        />
                    </div>
                    <div className="w-44">
                        <SearchableSelect
                            value={actionFilter}
                            onValueChange={(v) => {
                                setActionFilter(v);
                                applyFilters({ action: v });
                            }}
                            options={[
                                { value: '', label: 'All Event Types' },
                                { value: 'business_registered', label: 'Registered' },
                                { value: 'business_activated', label: 'Activated' },
                                { value: 'business_suspended', label: 'Suspended' },
                                { value: 'business_reactivated', label: 'Reactivated' },
                                { value: 'business_updated', label: 'Updated' },
                            ]}
                            placeholder="Event Type"
                        />
                    </div>
                    <div className="w-44">
                        <SearchableSelect
                            value={adminId}
                            onValueChange={(v) => {
                                setAdminId(v);
                                applyFilters({ admin_id: v });
                            }}
                            options={[
                                { value: '', label: 'All Administrators' },
                                ...filterOptions.administrators.map((a) => ({
                                    value: String(a.id),
                                    label: a.name,
                                })),
                            ]}
                            placeholder="Administrator"
                        />
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        Reset
                    </Button>
                </div>

                {/* D. Six Animated KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((card, idx) => {
                        const Icon = card.icon;
                        return (
                            <motion.button
                                key={card.title}
                                type="button"
                                onClick={() => {
                                    setActionFilter(card.action);
                                    applyFilters({ action: card.action });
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

                {/* E–H. 12-Column Analytics Grid */}
                <div className="grid grid-cols-12 gap-4">
                    {/* E. Lifecycle Activity Trend (8 cols) */}
                    <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-8">
                        <h2 className="text-base font-semibold">Lifecycle Activity Trend</h2>
                        <p className="mb-4 text-xs text-muted-foreground">Recorded events by reporting date</p>
                        <div className="h-[280px] w-full">
                            {analytics.activityTrend.length === 0 ? (
                                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                    No lifecycle activity recorded for this period.
                                </div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.activityTrend}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="registrations" name="Registrations" fill="#38BDF8" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="activations" name="Activations" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="suspensions" name="Suspensions" fill="#F43F5E" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="reactivations" name="Reactivations" fill="#2DD4BF" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>

                    {/* F. Event Distribution Donut (4 cols) */}
                    <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-4">
                        <h2 className="text-base font-semibold">Lifecycle Event Distribution</h2>
                        <p className="mb-3 text-xs text-muted-foreground">Breakdown of recorded activity</p>
                        <div className="relative h-[190px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={
                                            kpis.total_events > 0
                                                ? analytics.eventDistribution.filter((d) => d.value > 0)
                                                : [{ name: 'No Events', key: 'none', value: 1, color: '#334155' }]
                                        }
                                        dataKey="value"
                                        nameKey="name"
                                        innerRadius="66%"
                                        outerRadius="88%"
                                        paddingAngle={kpis.total_events > 0 ? 3 : 0}
                                    >
                                        {(kpis.total_events > 0
                                            ? analytics.eventDistribution.filter((d) => d.value > 0)
                                            : [{ key: 'none', color: '#334155' }]
                                        ).map((entry) => (
                                            <Cell key={entry.key} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    {kpis.total_events > 0 && <Tooltip />}
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-2xl font-bold">{kpis.total_events}</span>
                                <span className="text-[11px] text-muted-foreground">Events</span>
                            </div>
                        </div>
                        <div className="mt-2 space-y-1 text-xs">
                            {analytics.eventDistribution.map((d) => (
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

                    {/* G. Administrator Activity Ranking (6 cols) */}
                    <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-6">
                        <h2 className="text-base font-semibold">Administrator Activity</h2>
                        <p className="mb-4 text-xs text-muted-foreground">Recorded events by actor</p>
                        {analytics.adminRanking.length === 0 ? (
                            <div className="py-8 text-center text-xs text-muted-foreground">
                                No administrator activity recorded yet.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {analytics.adminRanking.map((a) => {
                                    const pct = kpis.total_events > 0 ? Math.round((a.count / kpis.total_events) * 100) : 0;
                                    return (
                                        <div key={a.name} className="space-y-1">
                                            <div className="flex justify-between text-xs font-medium">
                                                <span>{a.name}</span>
                                                <span>{a.count}</span>
                                            </div>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-indigo-500"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* H. Business Status Transition Summary (6 cols) */}
                    <div className="col-span-12 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-6">
                        <h2 className="text-base font-semibold">Status Transitions</h2>
                        <p className="mb-4 text-xs text-muted-foreground">Recorded business state changes</p>
                        <div className="space-y-3">
                            {analytics.statusTransitions.map((tr) => (
                                <div key={tr.label} className="flex items-center justify-between rounded-xl border bg-muted/20 px-4 py-2.5 text-xs">
                                    <span className="font-medium">{tr.label}</span>
                                    <Badge variant="outline">{tr.count}</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* I. Lifecycle History Table / Timeline (12 cols) */}
                <div className="rounded-2xl border bg-card p-5 shadow-xs">
                    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                            <h2 className="text-base font-semibold">Lifecycle Records</h2>
                            <p className="text-xs text-muted-foreground">
                                Showing {events.data.length} of {events.total} recorded events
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
                                    placeholder="Search event, business or actor..."
                                    className="h-8 w-52 pl-8 text-xs"
                                />
                            </form>
                            <div className="flex rounded-lg border p-0.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('table')}
                                    className={`rounded-md px-2.5 py-1 font-medium ${
                                        viewMode === 'table' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'
                                    }`}
                                >
                                    Table
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('timeline')}
                                    className={`rounded-md px-2.5 py-1 font-medium ${
                                        viewMode === 'timeline' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'
                                    }`}
                                >
                                    Timeline
                                </button>
                            </div>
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

                    {viewMode === 'table' ? (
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
                                            <td colSpan={columns.length} className="py-10 text-center">
                                                <div className="text-sm font-semibold">
                                                    {hasFiltered
                                                        ? 'No matching lifecycle events.'
                                                        : 'No lifecycle events recorded yet.'}
                                                </div>
                                                <div className="mt-1 text-xs text-muted-foreground">
                                                    Business lifecycle activity will appear here when supported administrative actions are recorded.
                                                </div>
                                                {hasFiltered && (
                                                    <Button variant="outline" size="sm" onClick={resetFilters} className="mt-3">
                                                        Clear Filters
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ) : (
                                        table.getRowModel().rows.map((row) => (
                                            <tr key={row.original.id} className="transition-colors hover:bg-muted/30">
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
                    ) : (
                        <div className="space-y-3">
                            {events.data.length === 0 ? (
                                <p className="py-8 text-center text-xs text-muted-foreground">
                                    No lifecycle events recorded yet.
                                </p>
                            ) : (
                                events.data.map((ev) => (
                                    <div key={ev.id} className="flex items-start justify-between gap-4 rounded-xl border bg-muted/20 p-4 text-xs">
                                        <div>
                                            <div className="font-semibold">
                                                {ev.event_ref} · {ev.business_name}
                                            </div>
                                            <div className="mt-0.5 text-muted-foreground">{ev.details}</div>
                                            <div className="mt-1 text-[11px] text-muted-foreground">
                                                {ev.admin_name ?? 'System'} · {ev.created_at}
                                            </div>
                                        </div>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                setSelectedEvent(ev);
                                                setModalTab('overview');
                                            }}
                                        >
                                            View
                                        </Button>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* Pagination */}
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
                                Page {events.current_page ?? 1} of {events.last_page ?? 1}
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={(events.current_page ?? 1) <= 1}
                                onClick={() => applyFilters({ page: (events.current_page ?? 1) - 1 })}
                            >
                                Previous
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={(events.current_page ?? 1) >= (events.last_page ?? 1)}
                                onClick={() => applyFilters({ page: (events.current_page ?? 1) + 1 })}
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Premium Event Details Modal */}
            <Dialog open={!!selectedEvent} onOpenChange={(open) => !open && setSelectedEvent(null)}>
                <DialogContent className="max-h-[90dvh] w-[min(92vw,960px)] max-w-none overflow-hidden p-0">
                    <DialogTitle className="sr-only">Lifecycle Event Details</DialogTitle>
                    {selectedEvent && (
                        <div className="flex max-h-[90dvh] flex-col">
                            <div
                                className="shrink-0 p-6 text-white"
                                style={{ background: 'var(--platform-gradient, linear-gradient(120deg, #1E1B4B, #4338CA))' }}
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="font-mono text-xs text-white/80">{selectedEvent.event_ref}</div>
                                        <h3 className="text-xl font-bold capitalize">
                                            {selectedEvent.action.replaceAll('_', ' ')}
                                        </h3>
                                    </div>
                                    <Badge className="bg-white/20 text-white">{selectedEvent.result}</Badge>
                                </div>
                            </div>
                            <div className="flex gap-2 border-b px-6 py-2.5 text-xs font-semibold">
                                {(['overview', 'status', 'administrator'] as const).map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setModalTab(t)}
                                        className={`rounded-md px-3 py-1.5 capitalize ${
                                            modalTab === t ? 'bg-indigo-600 text-white' : 'text-muted-foreground hover:bg-muted'
                                        }`}
                                    >
                                        {t === 'status' ? 'Status Changes' : t}
                                    </button>
                                ))}
                            </div>
                            <div className="min-h-0 flex-1 overflow-y-auto p-6 text-sm">
                                {modalTab === 'overview' && (
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="rounded-xl border p-4">
                                                <div className="text-xs text-muted-foreground">Business</div>
                                                <div className="mt-1 font-semibold">{selectedEvent.business_name}</div>
                                            </div>
                                            <div className="rounded-xl border p-4">
                                                <div className="text-xs text-muted-foreground">Timestamp</div>
                                                <div className="mt-1 font-semibold">{selectedEvent.created_at}</div>
                                            </div>
                                        </div>
                                        <div className="rounded-xl border p-4">
                                            <div className="text-xs text-muted-foreground">Recorded Details / Reason</div>
                                            <div className="mt-1">{selectedEvent.details ?? 'No details recorded.'}</div>
                                        </div>
                                    </div>
                                )}
                                {modalTab === 'status' && (
                                    <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
                                        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-center">
                                            <div className="text-xs text-muted-foreground">Previous Status</div>
                                            <div className="mt-1 text-lg font-bold">{selectedEvent.previous_status}</div>
                                        </div>
                                        <ArrowRight className="mx-auto h-5 w-5 text-muted-foreground" />
                                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
                                            <div className="text-xs text-muted-foreground">New Status</div>
                                            <div className="mt-1 text-lg font-bold">{selectedEvent.new_status}</div>
                                        </div>
                                    </div>
                                )}
                                {modalTab === 'administrator' && (
                                    <div className="rounded-xl border p-4">
                                        <div className="text-xs text-muted-foreground">Performed By</div>
                                        <div className="mt-1 font-semibold">{selectedEvent.admin_name ?? 'System'}</div>
                                        <div className="text-xs text-muted-foreground">{selectedEvent.admin_role ?? 'Platform'}</div>
                                    </div>
                                )}
                            </div>
                            <div className="flex shrink-0 justify-end gap-2 border-t px-6 py-3">
                                <Button
                                    variant="outline"
                                    onClick={() => navigator.clipboard?.writeText(selectedEvent.event_ref)}
                                >
                                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                                    Copy Reference
                                </Button>
                                <Button variant="outline" onClick={() => setSelectedEvent(null)}>
                                    Close
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </PlatformLayout>
    );
}
