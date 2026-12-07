import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router } from '@inertiajs/react';
import {
    flexRender,
    getCoreRowModel,
    useReactTable,
    type ColumnDef,
} from '@tanstack/react-table';
import { motion } from 'framer-motion';
import {
    Activity,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    KeyRound,
    Lock,
    Mail,
    MoreHorizontal,
    Pencil,
    Plus,
    RefreshCw,
    RotateCcw,
    Search,
    Shield,
    ShieldAlert,
    ShieldCheck,
    UserCheck,
    UserCog,
    Users,
    UserX,
    XCircle,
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
import AdministratorActionDialog, { type ActionMode } from '../components/administrators/AdministratorActionDialog';
import AdministratorDetailsModal from '../components/administrators/AdministratorDetailsModal';
import CreateAdministratorWizard from '../components/administrators/CreateAdministratorWizard';
import EditAdministratorModal from '../components/administrators/EditAdministratorModal';
import type {
    AdminRow,
    AnalyticsData,
    AuditLogRow,
    InvitationRow,
    KpiData,
    PermissionGroup,
    PlatformRole,
    SessionRow,
} from '../components/administrators/types';

interface Props {
    admin: any;
    kpis: KpiData;
    analytics: AnalyticsData;
    administrators: {
        data: AdminRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    roles: PlatformRole[];
    permissionCatalog: PermissionGroup[];
    invitations: InvitationRow[];
    sessions: SessionRow[];
    activityLogs: AuditLogRow[];
    filters: {
        search: string;
        role: string;
        status: string;
        invitation_status: string;
        per_page: number;
        sort_by: string;
        sort_dir: string;
    };
}

type TabKey =
    | 'overview'
    | 'administrators'
    | 'roles'
    | 'matrix'
    | 'access_review'
    | 'sessions'
    | 'invitations'
    | 'activity';

const DONUT_COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'];

export default function PlatformAdministrators({
    admin,
    kpis,
    analytics,
    administrators,
    roles,
    permissionCatalog,
    invitations,
    sessions,
    activityLogs,
    filters,
}: Props) {
    const [activeTab, setActiveTab] = useState<TabKey>('overview');
    const [search, setSearch] = useState(filters.search ?? '');
    const [roleFilter, setRoleFilter] = useState(filters.role ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [createOpen, setCreateOpen] = useState(false);
    const [detailsAdmin, setDetailsAdmin] = useState<AdminRow | null>(null);
    const [editAdmin, setEditAdmin] = useState<AdminRow | null>(null);
    const [actionMode, setActionMode] = useState<ActionMode>(null);
    const [actionAdmin, setActionAdmin] = useState<AdminRow | null>(null);
    const [selectedRowId, setSelectedRowId] = useState<number | null>(null);

    // Effective Access Review state
    const [reviewAdminId, setReviewAdminId] = useState<string>('');
    const [reviewPermission, setReviewPermission] = useState<string>(
        permissionCatalog[0]?.permissions[0]?.key ?? 'administrators.view'
    );
    const [reviewResult, setReviewResult] = useState<any>(null);
    const [reviewLoading, setReviewLoading] = useState(false);

    const permissions: string[] = admin?.permissions ?? [];
    const can = (perm: string) => admin?.role === 'super_admin' || permissions.includes(perm);

    const applyFilters = (overrides: Record<string, any> = {}) => {
        router.get(
            '/admin/administrators',
            {
                search,
                role: roleFilter,
                status: statusFilter,
                per_page: filters.per_page,
                ...overrides,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleEvaluateAccess = async () => {
        if (!reviewAdminId) {
            return;
        }
        setReviewLoading(true);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content ?? '';
            const res = await fetch('/admin/administrators/access-review/evaluate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    administrator_id: Number(reviewAdminId),
                    permission: reviewPermission,
                }),
            });
            const data = await res.json();
            setReviewResult(data);
        } catch {
            setReviewResult({ decision: 'denied', reason: 'Failed to evaluate effective access.' });
        } finally {
            setReviewLoading(false);
        }
    };

    const columns = useMemo<ColumnDef<AdminRow>[]>(
        () => [
            {
                accessorKey: 'name',
                header: 'Administrator',
                cell: ({ row }) => {
                    const a = row.original;
                    return (
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600/20 text-xs font-semibold text-indigo-400">
                                {a.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-medium">
                                    <span className="truncate">{a.name}</span>
                                    {a.is_protected && (
                                        <span title="Protected Super Administrator">
                                            <Lock className="h-3.5 w-3.5 text-amber-400" />
                                        </span>
                                    )}
                                </div>
                                <div className="text-xs text-muted-foreground font-mono">{a.reference}</div>
                            </div>
                        </div>
                    );
                },
            },
            {
                accessorKey: 'email',
                header: 'Email',
                cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.email}</span>,
            },
            {
                accessorKey: 'role_label',
                header: 'Platform Role',
                cell: ({ row }) => (
                    <Badge variant={row.original.role === 'super_admin' ? 'default' : 'secondary'}>
                        {row.original.role_label}
                    </Badge>
                ),
            },
            {
                accessorKey: 'status',
                header: 'Account Status',
                cell: ({ row }) => {
                    const s = row.original.status;
                    return (
                        <Badge
                            variant={s === 'active' ? 'default' : s === 'suspended' ? 'destructive' : 'secondary'}
                            className="capitalize"
                        >
                            {s}
                        </Badge>
                    );
                },
            },
            {
                accessorKey: 'invitation_status',
                header: 'Invitation',
                cell: ({ row }) => (
                    <span className="text-xs capitalize text-muted-foreground">{row.original.invitation_status}</span>
                ),
            },
            {
                accessorKey: 'active_sessions_count',
                header: 'Sessions',
                cell: ({ row }) => <span className="text-xs font-medium">{row.original.active_sessions_count}</span>,
            },
            {
                accessorKey: 'last_login_at',
                header: 'Last Login',
                cell: ({ row }) => (
                    <span className="text-xs text-muted-foreground">
                        {row.original.last_login_at
                            ? new Date(row.original.last_login_at).toLocaleDateString()
                            : 'Never'}
                    </span>
                ),
            },
            {
                id: 'actions',
                header: '',
                cell: ({ row }) => {
                    const a = row.original;
                    const isSelf = a.id === admin?.id;
                    return (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-72 rounded-xl p-1.5">
                                <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                                    Account Management
                                </DropdownMenuLabel>
                                <DropdownMenuGroup>
                                    <DropdownMenuItem
                                        className="h-10 cursor-pointer"
                                        onClick={() => {
                                            setSelectedRowId(a.id);
                                            setDetailsAdmin(a);
                                        }}
                                    >
                                        <Eye className="mr-2 h-4 w-4" /> View Administrator Details
                                    </DropdownMenuItem>
                                    {can('administrators.update') && (
                                        <DropdownMenuItem
                                            className="h-10 cursor-pointer"
                                            onClick={() => {
                                                setSelectedRowId(a.id);
                                                setEditAdmin(a);
                                            }}
                                        >
                                            <Pencil className="mr-2 h-4 w-4" /> Edit Administrator
                                        </DropdownMenuItem>
                                    )}
                                </DropdownMenuGroup>

                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                                    Access Management
                                </DropdownMenuLabel>
                                <DropdownMenuGroup>
                                    {can('administrators.manage_access') && (
                                        <DropdownMenuItem
                                            className="h-10 cursor-pointer"
                                            onClick={() => {
                                                setActionAdmin(a);
                                                setActionMode('role');
                                            }}
                                        >
                                            <UserCog className="mr-2 h-4 w-4" /> Change Role
                                        </DropdownMenuItem>
                                    )}
                                    <DropdownMenuItem
                                        className="h-10 cursor-pointer"
                                        onClick={() => {
                                            setReviewAdminId(String(a.id));
                                            setActiveTab('access_review');
                                        }}
                                    >
                                        <ShieldCheck className="mr-2 h-4 w-4" /> Review Effective Access
                                    </DropdownMenuItem>
                                </DropdownMenuGroup>

                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                                    Security
                                </DropdownMenuLabel>
                                <DropdownMenuGroup>
                                    {can('security.password_reset') && (
                                        <DropdownMenuItem
                                            className="h-10 cursor-pointer"
                                            onClick={() =>
                                                router.post(
                                                    `/admin/administrators/${a.id}/password-reset`,
                                                    {},
                                                    {
                                                        preserveScroll: true,
                                                    }
                                                )
                                            }
                                        >
                                            <KeyRound className="mr-2 h-4 w-4" /> Send Password Reset
                                        </DropdownMenuItem>
                                    )}
                                    {can('administrators.suspend') && !isSelf && a.status === 'active' && (
                                        <DropdownMenuItem
                                            className="h-10 cursor-pointer text-rose-400 focus:text-rose-400"
                                            onClick={() => {
                                                setActionAdmin(a);
                                                setActionMode('suspend');
                                            }}
                                        >
                                            <UserX className="mr-2 h-4 w-4" /> Suspend Administrator
                                        </DropdownMenuItem>
                                    )}
                                    {can('administrators.suspend') && a.status === 'suspended' && (
                                        <DropdownMenuItem
                                            className="h-10 cursor-pointer text-emerald-400 focus:text-emerald-400"
                                            onClick={() => {
                                                setActionAdmin(a);
                                                setActionMode('reactivate');
                                            }}
                                        >
                                            <UserCheck className="mr-2 h-4 w-4" /> Reactivate Administrator
                                        </DropdownMenuItem>
                                    )}
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    );
                },
            },
        ],
        [admin?.id]
    );

    const table = useReactTable({
        data: administrators.data,
        columns,
        getCoreRowModel: getCoreRowModel(),
    });

    const kpiCards = [
        {
            label: 'Total Administrators',
            value: kpis.total_administrators,
            desc: 'Registered platform accounts',
            gradient: 'from-[#1E1B4B] to-[#4338CA]',
            icon: Users,
        },
        {
            label: 'Active Administrators',
            value: kpis.active_administrators,
            desc: 'Enabled platform accounts',
            gradient: 'from-[#022C22] to-[#047857]',
            icon: UserCheck,
        },
        {
            label: 'Super Administrators',
            value: kpis.super_administrators,
            desc: 'Active privileged administrators',
            gradient: 'from-[#2E1065] to-[#7C3AED]',
            icon: ShieldCheck,
        },
        {
            label: 'Pending Invitations',
            value: kpis.pending_invitations,
            desc: 'Accounts awaiting activation',
            gradient: 'from-[#451A03] to-[#B45309]',
            icon: Mail,
        },
        {
            label: 'Suspended Administrators',
            value: kpis.suspended_administrators,
            desc: 'Accounts with restricted access',
            gradient: 'from-[#4C0519] to-[#BE123C]',
            icon: ShieldAlert,
        },
        {
            label: 'Active Sessions',
            value: kpis.active_sessions,
            desc: 'Currently valid platform sessions',
            gradient: 'from-[#082F49] to-[#0369A1]',
            icon: KeyRound,
        },
    ];

    const tabs: Array<{ key: TabKey; label: string }> = [
        { key: 'overview', label: 'Overview' },
        { key: 'administrators', label: 'Administrators' },
        { key: 'roles', label: 'Roles & Permissions' },
        { key: 'matrix', label: 'Permission Matrix' },
        { key: 'access_review', label: 'Access Review' },
        { key: 'sessions', label: `Active Sessions (${sessions.length})` },
        { key: 'invitations', label: `Invitations (${invitations.length})` },
        { key: 'activity', label: 'Activity History' },
    ];

    return (
        <PlatformLayout admin={admin} title="Administrator Management">
            <Head title="Administrator Management" />

            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
            >
                {/* Premium Gradient Header */}
                <div className="rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] p-6 text-white shadow-lg">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                                <ShieldCheck className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                    Platform Governance
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
                                    Administrator Management
                                </h1>
                                <p className="text-sm text-indigo-100">
                                    Manage platform identities, privileged access and security.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <RefreshButton />
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setActiveTab('roles')}
                            >
                                <Shield className="mr-1.5 h-4 w-4" /> Roles & Permissions
                            </Button>
                            {can('administrators.create') && (
                                <Button
                                    type="button"
                                    size="sm"
                                    className="bg-white text-indigo-950 hover:bg-indigo-50"
                                    onClick={() => setCreateOpen(true)}
                                >
                                    <Plus className="mr-1.5 h-4 w-4" /> Create Administrator
                                </Button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1.5">
                    {tabs.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setActiveTab(t.key)}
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

                {/* KPI Cards */}
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                        {kpiCards.map((kpi, idx) => {
                            const Icon = kpi.icon;
                            return (
                                <motion.div
                                    key={kpi.label}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.05, duration: 0.25 }}
                                    className={`rounded-2xl bg-gradient-to-br ${kpi.gradient} p-4 text-white shadow-md`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-medium text-white/80">{kpi.label}</span>
                                        <Icon className="h-4 w-4 text-white/80" />
                                    </div>
                                    <div className="mt-2 text-3xl font-bold">{kpi.value}</div>
                                    <div className="mt-1 text-[11px] text-white/75">{kpi.desc}</div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}

                {/* Analytics Charts (Overview) */}
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="rounded-2xl border bg-card p-5 lg:col-span-8">
                            <div className="mb-4 flex items-center justify-between">
                                <div>
                                    <h2 className="text-base font-semibold">Administrator Activity Trend</h2>
                                    <p className="text-xs text-muted-foreground">
                                        14-day platform sign-ins, failed attempts, and administrative actions
                                    </p>
                                </div>
                            </div>
                            <div className="h-[260px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.activity_trend}>
                                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="actions" name="Admin Actions" fill="#6366F1" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="sign_ins" name="Sign-ins" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="failed_attempts" name="Failed" fill="#F43F5E" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="rounded-2xl border bg-card p-5 lg:col-span-4">
                            <h2 className="text-base font-semibold">Role Distribution</h2>
                            <p className="text-xs text-muted-foreground mb-3">Primary role assignments</p>
                            <div className="h-[210px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.role_distribution}
                                            dataKey="count"
                                            nameKey="label"
                                            innerRadius={52}
                                            outerRadius={80}
                                            paddingAngle={3}
                                        >
                                            {analytics.role_distribution.map((_, idx) => (
                                                <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="space-y-1 text-xs">
                                {analytics.role_distribution.map((r, idx) => (
                                    <div key={r.role} className="flex items-center justify-between">
                                        <span className="flex items-center gap-2">
                                            <span
                                                className="h-2.5 w-2.5 rounded-full"
                                                style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                                            />
                                            {r.label}
                                        </span>
                                        <span className="font-semibold">{r.count}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Directory (Overview & Administrators tabs) */}
                {(activeTab === 'overview' || activeTab === 'administrators') && (
                    <div className="rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                            <div>
                                <h2 className="text-lg font-semibold">Administrator Directory</h2>
                                <p className="text-xs text-muted-foreground">
                                    Showing {administrators.data.length} of {administrators.total} platform accounts
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative">
                                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search name, email, ref..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilters({ page: 1 })}
                                        className="h-9 w-56 pl-9 text-xs"
                                    />
                                </div>
                                <select
                                    value={roleFilter}
                                    onChange={(e) => {
                                        setRoleFilter(e.target.value);
                                        applyFilters({ role: e.target.value, page: 1 });
                                    }}
                                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                                >
                                    <option value="">All Roles</option>
                                    {roles.map((r) => (
                                        <option key={r.slug} value={r.slug}>
                                            {r.name}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => {
                                        setStatusFilter(e.target.value);
                                        applyFilters({ status: e.target.value, page: 1 });
                                    }}
                                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                                >
                                    <option value="">All Statuses</option>
                                    <option value="active">Active</option>
                                    <option value="pending">Pending</option>
                                    <option value="suspended">Suspended</option>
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
                                        setRoleFilter('');
                                        setStatusFilter('');
                                        router.get('/admin/administrators');
                                    }}
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                </Button>
                                {can('administrators.export') && (
                                    <Button type="button" size="sm" variant="outline" asChild>
                                        <a href="/admin/administrators/export">
                                            <Download className="mr-1.5 h-3.5 w-3.5" /> Export
                                        </a>
                                    </Button>
                                )}
                            </div>
                        </div>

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
                                                No platform administrators match the current filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        table.getRowModel().rows.map((row) => (
                                            <tr
                                                key={row.id}
                                                className={`transition hover:bg-muted/30 ${
                                                    selectedRowId === row.original.id
                                                        ? 'border-l-4 border-l-indigo-500 bg-indigo-500/5'
                                                        : ''
                                                }`}
                                            >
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

                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <div>
                                Page {administrators.current_page} of {administrators.last_page}
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={administrators.current_page <= 1}
                                    onClick={() => applyFilters({ page: administrators.current_page - 1 })}
                                >
                                    Previous
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={administrators.current_page >= administrators.last_page}
                                    onClick={() => applyFilters({ page: administrators.current_page + 1 })}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Roles & Permissions Tab */}
                {activeTab === 'roles' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {roles.map((r) => (
                            <div key={r.slug} className="rounded-2xl border bg-card p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-semibold">{r.name}</h3>
                                    <Badge variant={r.is_system ? 'secondary' : 'outline'}>
                                        {r.is_system ? 'System' : 'Custom'}
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">{r.description}</p>
                                <div className="flex items-center justify-between pt-2 border-t text-xs">
                                    <span>Privilege Level: {r.privilege_level}</span>
                                    <span>{r.permission_count} permissions · {r.assigned_count} admins</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Permission Matrix Tab */}
                {activeTab === 'matrix' && (
                    <div className="rounded-2xl border bg-card p-5 overflow-x-auto">
                        <h2 className="text-lg font-semibold mb-1">Platform Permission Matrix</h2>
                        <p className="text-xs text-muted-foreground mb-4">
                            Read-only authoritative capability matrix across all platform roles.
                        </p>
                        <table className="w-full text-left text-xs">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    <th className="px-3 py-2.5 font-semibold">Permission</th>
                                    {roles.map((r) => (
                                        <th key={r.slug} className="px-3 py-2.5 text-center font-semibold">
                                            {r.name}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {permissionCatalog.flatMap((group) =>
                                    group.permissions.map((perm) => (
                                        <tr key={perm.key} className="hover:bg-muted/20">
                                            <td className="px-3 py-2">
                                                <div className="font-medium">{perm.label}</div>
                                                <div className="text-[11px] text-muted-foreground font-mono">{perm.key}</div>
                                            </td>
                                            {roles.map((r) => {
                                                const has = r.permissions.includes(perm.key);
                                                return (
                                                    <td key={r.slug} className="px-3 py-2 text-center">
                                                        {has ? (
                                                            <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-400" />
                                                        ) : (
                                                            <XCircle className="mx-auto h-4 w-4 text-muted-foreground/40" />
                                                        )}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Effective Access Review Tab */}
                {activeTab === 'access_review' && (
                    <div className="rounded-2xl border bg-card p-6 space-y-4">
                        <div>
                            <h2 className="text-lg font-semibold">Effective Access Review</h2>
                            <p className="text-xs text-muted-foreground">
                                Evaluate live backend authorization using the production PlatformRbacService.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            <select
                                value={reviewAdminId}
                                onChange={(e) => {
                                    setReviewAdminId(e.target.value);
                                    setReviewResult(null);
                                }}
                                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="">Select an administrator to evaluate access...</option>
                                {administrators.data.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.name} ({a.role_label})
                                    </option>
                                ))}
                            </select>
                            <select
                                value={reviewPermission}
                                onChange={(e) => setReviewPermission(e.target.value)}
                                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                            >
                                {permissionCatalog.flatMap((g) =>
                                    g.permissions.map((p) => (
                                        <option key={p.key} value={p.key}>
                                            {g.label}: {p.label}
                                        </option>
                                    ))
                                )}
                            </select>
                            <Button
                                type="button"
                                disabled={!reviewAdminId || reviewLoading}
                                onClick={handleEvaluateAccess}
                            >
                                {reviewLoading ? 'Evaluating...' : 'Evaluate Effective Access'}
                            </Button>
                        </div>

                        {!reviewAdminId && (
                            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                                Select an administrator to evaluate access.
                            </div>
                        )}

                        {reviewResult && (
                            <div className="rounded-xl border bg-muted/20 p-4 space-y-2 text-sm">
                                <div className="flex items-center gap-2">
                                    <Badge variant={reviewResult.decision === 'allowed' ? 'default' : 'destructive'} className="uppercase">
                                        {reviewResult.decision}
                                    </Badge>
                                    <span className="font-medium">{reviewResult.reason}</span>
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    Role: {reviewResult.assigned_role} · Status: {reviewResult.account_status} · Permission: {reviewResult.required_permission}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Active Sessions Tab */}
                {activeTab === 'sessions' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-lg font-semibold">Platform Sessions</h2>
                        {sessions.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                                No platform session records available.
                            </div>
                        ) : (
                            sessions.map((s) => (
                                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                    <div>
                                        <div className="font-semibold">{s.admin_name} ({s.admin_email})</div>
                                        <div className="text-muted-foreground mt-0.5">
                                            IP: {s.masked_ip} · {s.user_agent || 'Unknown client'}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge variant={s.is_valid ? 'default' : 'destructive'}>
                                            {s.is_valid ? 'Valid' : 'Revoked / Expired'}
                                        </Badge>
                                        {s.is_valid && can('security.sessions.revoke') && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    router.post(`/admin/administrators/sessions/${s.id}/revoke`, {}, {
                                                        preserveScroll: true,
                                                    })
                                                }
                                            >
                                                Revoke
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* Invitations Tab */}
                {activeTab === 'invitations' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-lg font-semibold">Administrator Invitations</h2>
                        {invitations.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                                No administrator invitations recorded.
                            </div>
                        ) : (
                            invitations.map((inv) => (
                                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                    <div>
                                        <div className="font-semibold">{inv.email}</div>
                                        <div className="text-muted-foreground mt-0.5">
                                            Role: {inv.role_slug} · Expires: {new Date(inv.expires_at).toLocaleString()}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge variant="secondary" className="capitalize">{inv.status}</Badge>
                                        {inv.status === 'pending' && can('administrators.create') && (
                                            <>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        router.post(`/admin/administrators/invitations/${inv.id}/resend`, {}, {
                                                            preserveScroll: true,
                                                        })
                                                    }
                                                >
                                                    Resend
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() =>
                                                        router.post(`/admin/administrators/invitations/${inv.id}/cancel`, {}, {
                                                            preserveScroll: true,
                                                        })
                                                    }
                                                >
                                                    Cancel
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* Activity History Tab */}
                {activeTab === 'activity' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-lg font-semibold">Read-Only Administrative Audit History</h2>
                        {activityLogs.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                                No audit events recorded.
                            </div>
                        ) : (
                            activityLogs.map((log) => (
                                <div key={log.id} className="rounded-xl border p-3.5 text-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="font-semibold flex items-center gap-1.5">
                                            <Activity className="h-3.5 w-3.5 text-indigo-400" />
                                            {log.action}
                                        </span>
                                        <span className="text-muted-foreground flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            {new Date(log.created_at).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="mt-1 text-muted-foreground">{log.details}</div>
                                    {log.reason && <div className="mt-1 text-indigo-300">Reason: {log.reason}</div>}
                                </div>
                            ))
                        )}
                    </div>
                )}
            </motion.div>

            <CreateAdministratorWizard
                open={createOpen}
                onOpenChange={setCreateOpen}
                roles={roles}
                permissionCatalog={permissionCatalog}
            />

            <AdministratorDetailsModal
                open={!!detailsAdmin}
                onOpenChange={(o) => !o && setDetailsAdmin(null)}
                administrator={detailsAdmin}
                permissionCatalog={permissionCatalog}
                onEdit={(a) => setEditAdmin(a)}
            />

            <EditAdministratorModal
                open={!!editAdmin}
                onOpenChange={(o) => !o && setEditAdmin(null)}
                administrator={editAdmin}
            />

            <AdministratorActionDialog
                mode={actionMode}
                administrator={actionAdmin}
                roles={roles}
                onClose={() => {
                    setActionMode(null);
                    setActionAdmin(null);
                }}
            />
        </PlatformLayout>
    );
}
