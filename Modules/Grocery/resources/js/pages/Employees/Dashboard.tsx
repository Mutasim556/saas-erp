import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Users,
    UserCheck,
    KeyRound,
    Clock,
    Mail,
    UserX,
    Plus,
    Shield,
    UserPlus,
    Store,
    ShieldCheck,
    Calculator,
    PieChart,
    BarChart2,
    History,
} from 'lucide-react';

export default function EmployeeDashboard({ dashboard }: { dashboard: any }) {
    const kpis = dashboard?.kpis ?? {};
    const recent = dashboard?.recent_employees ?? [];
    const isEmpty = (kpis.total_employees ?? 0) === 0;

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Employee Management', href: '/grocery/employees/dashboard' }]}>
            <Head title="Employee Management" />
            <div className="space-y-5 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <Users className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Employee Management</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Manage your team and business access.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link href="/grocery/roles">
                            <Button variant="outline" size="sm">
                                <Shield className="mr-1.5 h-3.5 w-3.5" />
                                Roles & Permissions
                            </Button>
                        </Link>
                        <Link href="/grocery/employees/create">
                            <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Add Employee
                            </Button>
                        </Link>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard title="Total Employees" value={String(kpis.total_employees ?? 0)} subtitle="Registered staff" icon={Users} variant="indigo" />
                    <MetricCard title="Active Employees" value={String(kpis.active_employees ?? 0)} subtitle="Currently employed" icon={UserCheck} variant="emerald" />
                    <MetricCard title="Login-Enabled" value={String(kpis.login_enabled ?? 0)} subtitle="ERP access enabled" icon={KeyRound} variant="blue" />
                    <MetricCard title="Active Shifts" value={String(kpis.active_shifts ?? 0)} subtitle="Open cashier shifts" icon={Clock} variant="teal" />
                    <MetricCard title="Pending Invites" value={String(kpis.pending_invitations ?? 0)} subtitle="Awaiting activation" icon={Mail} variant="amber" />
                    <MetricCard title="Suspended" value={String(kpis.suspended_accounts ?? 0)} subtitle="Disabled access" icon={UserX} variant="rose" />
                </MetricCardGrid>

                {isEmpty && (
                    <div className="flex flex-col items-center justify-center rounded-xl border bg-card py-12 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950">
                            <Users className="h-6 w-6" />
                        </div>
                        <h2 className="mt-3 text-base font-semibold">Build Your Business Team</h2>
                        <p className="mt-1 max-w-md text-xs text-muted-foreground">
                            Create your first employee, assign a role and configure authorized workplaces.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                            <Link href="/grocery/employees/create">
                                <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                    Add First Employee
                                </Button>
                            </Link>
                            <Link href="/grocery/roles">
                                <Button size="sm" variant="outline">Browse Role Templates</Button>
                            </Link>
                        </div>
                    </div>
                )}

                {/* Quick Actions */}
                <div className="space-y-2.5">
                    <h2 className="text-sm font-semibold">Quick Actions</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                        {[
                            { label: 'Add Employee', href: '/grocery/employees/create', icon: UserPlus },
                            { label: 'Create Role', href: '/grocery/roles/create', icon: Shield },
                            { label: 'Assign Workplace', href: '/grocery/employees', icon: Store },
                            { label: 'Review Access', href: '/grocery/permissions/access-review', icon: ShieldCheck },
                            { label: 'Invitations', href: '/grocery/employees', icon: Mail },
                            { label: 'Cashier Shifts', href: '/grocery/pos', icon: Calculator },
                        ].map((qa) => {
                            const Icon = qa.icon;
                            return (
                                <Link
                                    key={qa.label}
                                    href={qa.href}
                                    className="flex flex-col items-center justify-center gap-1.5 rounded-xl border bg-card p-3 text-xs font-medium hover:bg-muted/50"
                                >
                                    <Icon className="h-4 w-4 text-emerald-600" />
                                    <span>{qa.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                </div>

                {/* Distribution Cards */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border bg-card p-4">
                        <h3 className="text-sm font-semibold">Employees by Role</h3>
                        <div className="flex flex-col items-center justify-center py-8 text-xs text-muted-foreground">
                            <PieChart className="mb-2 h-6 w-6 opacity-50" />
                            <span>{isEmpty ? 'No employee assignments yet' : `${kpis.total_employees} assigned employees`}</span>
                        </div>
                    </div>
                    <div className="rounded-xl border bg-card p-4">
                        <h3 className="text-sm font-semibold">Employees by Workplace</h3>
                        <div className="flex flex-col items-center justify-center py-8 text-xs text-muted-foreground">
                            <BarChart2 className="mb-2 h-6 w-6 opacity-50" />
                            <span>{isEmpty ? 'No workplace assignments yet' : `${kpis.total_employees} workplace assignments`}</span>
                        </div>
                    </div>
                </div>

                {/* Recent Employee Activity / List */}
                <div className="rounded-xl border bg-card p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-sm font-semibold">Recent Employee Activity</h2>
                        <Link href="/grocery/employees" className="text-xs font-medium text-emerald-600 hover:underline">
                            View All Employees →
                        </Link>
                    </div>
                    {recent.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-xs text-muted-foreground">
                            <History className="mb-2 h-5 w-5 opacity-50" />
                            <span>No employee activity recorded yet</span>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2">Code</th>
                                        <th className="px-3 py-2">Name</th>
                                        <th className="px-3 py-2">Role</th>
                                        <th className="px-3 py-2">Primary Shop</th>
                                        <th className="px-3 py-2">Login</th>
                                        <th className="px-3 py-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {recent.map((e: any) => (
                                        <tr key={e.id} className="hover:bg-muted/30">
                                            <td className="px-3 py-2 font-mono text-xs">{e.employee_code}</td>
                                            <td className="px-3 py-2 font-medium">{e.name}</td>
                                            <td className="px-3 py-2">{e.role_name || '-'}</td>
                                            <td className="px-3 py-2">{e.shop_name || '-'}</td>
                                            <td className="px-3 py-2"><Badge variant="outline">{e.login_enabled ? 'Enabled' : 'Profile Only'}</Badge></td>
                                            <td className="px-3 py-2"><Badge>{e.status}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
