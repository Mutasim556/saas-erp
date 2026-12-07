import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router } from '@inertiajs/react';
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table';
import { motion } from 'framer-motion';
import {
    Activity,
    BellRing,
    Clock,
    Copy,
    Download,
    Eye,
    List,
    LogIn,
    MoreHorizontal,
    RefreshCw,
    RotateCcw,
    Search,
    Settings2,
    ShieldAlert,
    ShieldCheck,
    UserCog,
} from 'lucide-react';
import { useMemo, useState } from 'react';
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
import EventDetailsModal, { type ActivityEventRow } from '../components/activity/EventDetailsModal';

interface Props {
    admin: any;
    analytics: {
        kpis: {
            total_events: number;
            successful_logins: number;
            failed_logins: number;
            administrative_actions: number;
            configuration_changes: number;
            security_alerts: number;
        };
        activity_trend: Array<{
            date: string;
            authentication: number;
            administrator_management: number;
            business_management: number;
            configuration: number;
            security: number;
        }>;
        result_distribution: Array<{
            result: string;
            label: string;
            count: number;
            color: string;
        }>;
        auth_summary: {
            successful_logins: number;
            failed_logins: number;
            success_rate: number | null;
        };
        category_distribution: Array<{
            category: string;
            label: string;
            count: number;
        }>;
        admin_ranking: Array<{
            name: string;
            count: number;
        }>;
        recent_security: ActivityEventRow[];
    };
    events: {
        data: ActivityEventRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    administratorsList: Array<{ id: number; name: string; email: string }>;
    filters: {
        search: string;
        category: string;
        result: string;
        admin_id: string;
        date_from: string;
        date_to: string;
        per_page: number;
    };
}

type TabKey = 'overview' | 'all' | 'authentication' | 'administrative' | 'business' | 'configuration' | 'security';

export default function PlatformActivity({ admin, analytics, events, administratorsList, filters }: Props) {
    const [activeTab, setActiveTab] = useState<TabKey>('overview');
    const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
    const [search, setSearch] = useState(filters.search ?? '');
    const [category, setCategory] = useState(filters.category ?? '');
    const [result, setResult] = useState(filters.result ?? '');
    const [adminId, setAdminId] = useState(filters.admin_id ?? '');
    const [selectedEvent, setSelectedEvent] = useState<ActivityEventRow | null>(null);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/admin/activity',
            {
                search,
                category,
                result,
                admin_id: adminId,
                per_page: filters.per_page,
                ...overrides,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleTabChange = (tab: TabKey) => {
        setActiveTab(tab);
        const catMap: Record<TabKey, string> = {
            overview: '',
            all: '',
            authentication: 'authentication',
            administrative: 'administrator_management',
            business: 'business_management',
            configuration: 'configuration',
            security: 'security',
        };
        const nextCat = catMap[tab];
        setCategory(nextCat);
        applyFilters({ category: nextCat, page: 1 });
    };

    const columns = useMemo<ColumnDef<ActivityEventRow>[]>(
        () => [
            {
                accessorKey: 'reference',
                header: 'Reference',
                cell: ({ row }) => <span className="font-mono text-xs">{row.original.reference}</span>,
            },
            {
                accessorKey: 'label',
                header: 'Event & Category',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium text-xs">{row.original.label}</div>
                        <div className="text-[11px] text-muted-foreground">{row.original.category_label}</div>
                    </div>
                ),
            },
            {
                accessorKey: 'actor_name',
                header: 'Actor',
                cell: ({ row }) => <span className="text-xs">{row.original.actor_name}</span>,
            },
            {
                accessorKey: 'result',
                header: 'Result',
                cell: ({ row }) => {
                    const r = row.original.result;
                    return (
                        <Badge
                            variant={r === 'successful' ? 'default' : r === 'failed' ? 'destructive' : 'secondary'}
                            className="capitalize text-[11px]"
                        >
                            {r}
                        </Badge>
                    );
                },
            },
            {
                accessorKey: 'created_at',
                header: 'Date & Time',
                cell: ({ row }) => (
                    <span className="text-xs text-muted-foreground">
                        {new Date(row.original.created_at).toLocaleString()}
                    </span>
                ),
            },
            {
                id: 'actions',
                header: '',
                cell: ({ row }) => (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5">
                            <DropdownMenuItem className="h-9 cursor-pointer" onClick={() => setSelectedEvent(row.original)}>
                                <Eye className="mr-2 h-4 w-4" /> View Event Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                className="h-9 cursor-pointer"
                                onClick={() => navigator.clipboard?.writeText(row.original.reference)}
                            >
                                <Copy className="mr-2 h-4 w-4" /> Copy Event Reference
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ),
            },
        ],
        []
    );

    const table = useReactTable({
        data: events.data,
        columns,
        getCoreRowModel: getCoreRowModel(),
    });

    const kpiCards = [
        { label: 'Total Recorded Events', value: analytics.kpis.total_events, desc: 'Recorded events in scope', gradient: 'from-[#1E1B4B] to-[#4338CA]', icon: Activity, filter: {} },
        { label: 'Successful Logins', value: analytics.kpis.successful_logins, desc: 'Platform authentication events', gradient: 'from-[#022C22] to-[#047857]', icon: LogIn, filter: { category: 'authentication', result: 'successful' } },
        { label: 'Failed Login Attempts', value: analytics.kpis.failed_logins, desc: 'Rejected authentication attempts', gradient: 'from-[#4C0519] to-[#BE123C]', icon: ShieldAlert, filter: { category: 'authentication', result: 'failed' } },
        { label: 'Administrative Actions', value: analytics.kpis.administrative_actions, desc: 'Recorded admin operations', gradient: 'from-[#082F49] to-[#0369A1]', icon: UserCog, filter: { category: 'administrator_management' } },
        { label: 'Configuration Changes', value: analytics.kpis.configuration_changes, desc: 'Platform settings changes', gradient: 'from-[#2E1065] to-[#7C3AED]', icon: Settings2, filter: { category: 'configuration' } },
        { label: 'Security Alerts', value: analytics.kpis.security_alerts, desc: 'Security & failed login events', gradient: 'from-[#451A03] to-[#B45309]', icon: BellRing, filter: { category: 'security' } },
    ];

    return (
        <PlatformLayout admin={admin} title="Platform Activity & Audit Center">
            <Head title="Platform Activity & Audit Center" />

            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
            >
                {/* Premium Header */}
                <div className="rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] p-6 text-white shadow-lg">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                                <ShieldCheck className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                    Platform Intelligence
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
                                    Platform Activity & Audit Center
                                </h1>
                                <p className="text-sm text-indigo-100">
                                    Monitor authentication, administrative changes, business activity and platform security events.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <RefreshButton />
                            <Button type="button" variant="secondary" size="sm" onClick={() => handleTabChange('security')}>
                                <ShieldAlert className="mr-1.5 h-4 w-4" /> Security Overview
                            </Button>
                            <Button type="button" size="sm" className="bg-white text-indigo-950 hover:bg-indigo-50" asChild>
                                <a href="/admin/activity/export">
                                    <Download className="mr-1.5 h-4 w-4" /> Export Activity
                                </a>
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1.5">
                    {[
                        { key: 'overview', label: 'Overview' },
                        { key: 'all', label: 'All Activity' },
                        { key: 'authentication', label: 'Authentication' },
                        { key: 'administrative', label: 'Administrative Actions' },
                        { key: 'business', label: 'Business Lifecycle' },
                        { key: 'configuration', label: 'Configuration Changes' },
                        { key: 'security', label: 'Security Events' },
                    ].map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => handleTabChange(t.key as TabKey)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                                activeTab === t.key
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* 6 KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((kpi, idx) => {
                        const Icon = kpi.icon;
                        return (
                            <motion.button
                                key={kpi.label}
                                type="button"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05, duration: 0.25 }}
                                onClick={() => applyFilters({ ...kpi.filter, page: 1 })}
                                className={`rounded-2xl bg-gradient-to-br ${kpi.gradient} p-4 text-left text-white shadow-md transition hover:brightness-110`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-white/80">{kpi.label}</span>
                                    <Icon className="h-4 w-4 text-white/80" />
                                </div>
                                <div className="mt-2 text-3xl font-bold">{kpi.value}</div>
                                <div className="mt-1 text-[11px] text-white/75">{kpi.desc}</div>
                            </motion.button>
                        );
                    })}
                </div>

                {/* Analytics Charts (Overview) */}
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="rounded-2xl border bg-card p-5 lg:col-span-8">
                            <h2 className="text-base font-semibold">Platform Activity Trend</h2>
                            <p className="text-xs text-muted-foreground mb-3">
                                Mutually exclusive event categories across recorded days
                            </p>
                            <div className="h-[260px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.activity_trend}>
                                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="authentication" name="Authentication" stackId="a" fill="#10B981" maxBarSize={28} />
                                        <Bar dataKey="administrator_management" name="Admin Mgmt" stackId="a" fill="#6366F1" maxBarSize={28} />
                                        <Bar dataKey="configuration" name="Configuration" stackId="a" fill="#8B5CF6" maxBarSize={28} />
                                        <Bar dataKey="security" name="Security" stackId="a" fill="#F43F5E" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="rounded-2xl border bg-card p-5 lg:col-span-4">
                            <h2 className="text-base font-semibold">Event Result Distribution</h2>
                            <p className="text-xs text-muted-foreground mb-2">
                                Total: {analytics.kpis.total_events} events
                            </p>
                            <div className="h-[200px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.result_distribution.filter((r) => r.count > 0)}
                                            dataKey="count"
                                            nameKey="label"
                                            innerRadius={50}
                                            outerRadius={78}
                                            paddingAngle={3}
                                        >
                                            {analytics.result_distribution
                                                .filter((r) => r.count > 0)
                                                .map((entry, idx) => (
                                                    <Cell key={idx} fill={entry.color} />
                                                ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="space-y-1 text-xs">
                                {analytics.result_distribution.map((r) => (
                                    <div key={r.result} className="flex items-center justify-between">
                                        <span className="flex items-center gap-2">
                                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                                            {r.label}
                                        </span>
                                        <span className="font-semibold">{r.count}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Audit Activity Directory */}
                <div className="rounded-2xl border bg-card p-5 space-y-4">
                    <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                        <div>
                            <h2 className="text-lg font-semibold">Audit Activity Log</h2>
                            <p className="text-xs text-muted-foreground">
                                Showing {events.data.length} of {events.total} recorded events
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search action, details, actor..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && applyFilters({ page: 1 })}
                                    className="h-9 w-56 pl-9 text-xs"
                                />
                            </div>
                            <select
                                value={adminId}
                                onChange={(e) => {
                                    setAdminId(e.target.value);
                                    applyFilters({ admin_id: e.target.value, page: 1 });
                                }}
                                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                            >
                                <option value="">All Actors</option>
                                {administratorsList.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.name}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={result}
                                onChange={(e) => {
                                    setResult(e.target.value);
                                    applyFilters({ result: e.target.value, page: 1 });
                                }}
                                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                            >
                                <option value="">All Results</option>
                                <option value="successful">Successful</option>
                                <option value="failed">Failed</option>
                                <option value="denied">Denied</option>
                            </select>
                            <Button type="button" size="sm" variant="outline" onClick={() => applyFilters({ page: 1 })}>
                                Apply
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    setSearch('');
                                    setCategory('');
                                    setResult('');
                                    setAdminId('');
                                    setActiveTab('overview');
                                    router.get('/admin/activity');
                                }}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                            <div className="inline-flex rounded-lg border p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('table')}
                                    className={`rounded-md px-2.5 py-1 text-xs ${viewMode === 'table' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                                >
                                    <List className="h-3.5 w-3.5 inline mr-1" /> Table
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('timeline')}
                                    className={`rounded-md px-2.5 py-1 text-xs ${viewMode === 'timeline' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                                >
                                    <Clock className="h-3.5 w-3.5 inline mr-1" /> Timeline
                                </button>
                            </div>
                        </div>
                    </div>

                    {viewMode === 'table' ? (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                                    {table.getHeaderGroups().map((hg) => (
                                        <tr key={hg.id}>
                                            {hg.headers.map((header) => (
                                                <th key={header.id} className="px-4 py-3 font-medium">
                                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                                </th>
                                            ))}
                                        </tr>
                                    ))}
                                </thead>
                                <tbody className="divide-y">
                                    {table.getRowModel().rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-muted-foreground">
                                                No matching activity records.
                                            </td>
                                        </tr>
                                    ) : (
                                        table.getRowModel().rows.map((row) => (
                                            <tr key={row.id} className="hover:bg-muted/30">
                                                {row.getVisibleCells().map((cell) => (
                                                    <td key={cell.id} className="px-4 py-3">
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
                        <div className="space-y-3 border-l-2 border-indigo-500/30 pl-4">
                            {events.data.map((ev) => (
                                <div key={ev.id} className="rounded-xl border p-3.5 text-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="font-semibold">{ev.label}</span>
                                        <span className="text-muted-foreground">{new Date(ev.created_at).toLocaleString()}</span>
                                    </div>
                                    <div className="mt-1 text-muted-foreground">
                                        {ev.actor_name} · {ev.details || ev.reference}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div>
                            Page {events.current_page} of {events.last_page}
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={events.current_page <= 1}
                                onClick={() => applyFilters({ page: events.current_page - 1 })}
                            >
                                Previous
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={events.current_page >= events.last_page}
                                onClick={() => applyFilters({ page: events.current_page + 1 })}
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                </div>
            </motion.div>

            <EventDetailsModal
                open={!!selectedEvent}
                onOpenChange={(o) => !o && setSelectedEvent(null)}
                event={selectedEvent}
            />
        </PlatformLayout>
    );
}
