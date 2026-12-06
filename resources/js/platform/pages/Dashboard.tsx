import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BusinessDonutChart, type StatusSlice } from '@/platform/components/BusinessDonutChart';
import { BusinessGrowthChart, type GrowthPoint } from '@/platform/components/BusinessGrowthChart';
import { HorizontalRankingChart } from '@/platform/components/HorizontalRankingChart';
import { UserGrowthAreaChart, type UserGrowthPoint } from '@/platform/components/UserGrowthAreaChart';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, Link, router } from '@inertiajs/react';
import { motion, useReducedMotion } from 'framer-motion';
import {
    Building2,
    CheckCircle2,
    PlusCircle,
    RefreshCw,
    Settings,
    ShieldCheck,
    Store,
    Users,
    Warehouse,
} from 'lucide-react';

interface Props {
    admin: { id: number; name: string; email: string; role: string } | null;
    period: '7d' | '30d' | '90d' | 'year';
    kpis: {
        total_businesses: number;
        active_businesses: number;
        registered_users: number;
        total_shops: number;
        total_warehouses: number;
        platform_admins: number;
    };
    growthSeries: GrowthPoint[];
    userGrowthSeries: UserGrowthPoint[];
    statusDistribution: StatusSlice[];
    recentBusinesses: Array<{ id: number; name: string; slug: string; status: string; created_at: string }>;
    recentActivity: Array<{ id: number; action: string; details: string; created_at: string; admin_name: string | null }>;
    health: {
        laravel_version: string;
        php_version: string;
        database: string;
        private_storage: string;
    };
}

export default function PlatformDashboard({
    admin,
    period = '30d',
    kpis,
    growthSeries = [],
    userGrowthSeries = [],
    statusDistribution = [],
    recentBusinesses = [],
    recentActivity = [],
    health,
}: Props) {
    const reduceMotion = useReducedMotion();

    const changePeriod = (next: string) => {
        router.get('/admin/dashboard', { period: next }, { preserveState: true, preserveScroll: true });
    };

    return (
        <PlatformLayout admin={admin} title="Platform Overview">
            <Head title="Platform Overview" />
            <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
            >
                {/* SECTION A — Welcome Banner */}
                <div
                    className="flex min-h-[148px] flex-col justify-between gap-4 rounded-2xl p-6 text-white sm:flex-row sm:items-center"
                    style={{ background: 'linear-gradient(120deg, #2B246E 0%, #5750BD 55%, #8672EB 100%)' }}
                >
                    <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold tracking-wider text-indigo-200 uppercase">
                            PLATFORM CONTROL CENTER
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
                            Welcome back{admin?.name ? `, ${admin.name}` : ''}.
                        </h1>
                        <p className="text-sm text-indigo-100">Monitor your entire SaaS ecosystem.</p>
                        <div className="flex flex-wrap gap-2 pt-2">
                            <Button size="sm" variant="secondary" asChild>
                                <Link href="/admin/businesses">View Businesses</Link>
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => router.reload()}
                                className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                            >
                                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                Refresh Data
                            </Button>
                        </div>
                    </div>

                    <div className="hidden shrink-0 items-center gap-2 md:flex">
                        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-white/10 p-3">
                            <div className="h-9 w-9 rounded-lg bg-white/20" />
                            <div className="h-9 w-9 rounded-lg bg-indigo-300/30" />
                            <div className="h-9 w-9 rounded-lg bg-emerald-400/30" />
                            <div className="h-9 w-9 rounded-lg bg-white/20" />
                        </div>
                    </div>
                </div>

                {/* SECTION B — Platform at a Glance */}
                <div className="space-y-3">
                    <h2 className="text-[17px] font-semibold tracking-tight">Platform at a Glance</h2>
                    <MetricCardGrid columns={3}>
                        <MetricCard title="Total Businesses" value={kpis.total_businesses} icon={Building2} variant="indigo" subtitle="Registered businesses" />
                        <MetricCard title="Active Businesses" value={kpis.active_businesses} icon={CheckCircle2} variant="emerald" subtitle="Active operational status" />
                        <MetricCard title="Registered Users" value={kpis.registered_users} icon={Users} variant="blue" subtitle="Distinct user accounts" />
                        <MetricCard title="Shops" value={kpis.total_shops} icon={Store} variant="teal" subtitle="Platform-wide shops" />
                        <MetricCard title="Warehouses" value={kpis.total_warehouses} icon={Warehouse} variant="amber" subtitle="Platform-wide warehouses" />
                        <MetricCard title="Platform Administrators" value={kpis.platform_admins} icon={ShieldCheck} variant="violet" subtitle="Active platform admins" />
                    </MetricCardGrid>
                </div>

                {/* SECTION C — Main Analytics (8 / 4) */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="rounded-2xl border bg-card p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:col-span-8">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-[17px] font-semibold">Business Growth</h2>
                                <p className="text-xs text-muted-foreground">Registrations and activations over time</p>
                            </div>
                            <div className="flex gap-1 rounded-lg border bg-muted/40 p-1 text-xs">
                                {[
                                    { id: '7d', label: '7D' },
                                    { id: '30d', label: '30D' },
                                    { id: '90d', label: '90D' },
                                    { id: 'year', label: '1Y' },
                                ].map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => changePeriod(p.id)}
                                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                                            period === p.id ? 'bg-indigo-600 text-white' : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <BusinessGrowthChart data={growthSeries} />
                    </div>

                    <div className="rounded-2xl border bg-card p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:col-span-4">
                        <div className="mb-3">
                            <h2 className="text-[17px] font-semibold">Business Distribution</h2>
                            <p className="text-xs text-muted-foreground">Lifecycle status breakdown</p>
                        </div>
                        <BusinessDonutChart data={statusDistribution} total={kpis.total_businesses} />
                    </div>
                </div>

                {/* SECTION D — Secondary Analytics (7 / 5) */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="rounded-2xl border bg-card p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:col-span-7">
                        <div className="mb-3">
                            <h2 className="text-[17px] font-semibold">Registered User Growth</h2>
                            <p className="text-xs text-muted-foreground">New user accounts in selected period</p>
                        </div>
                        <UserGrowthAreaChart data={userGrowthSeries} />
                    </div>

                    <div className="rounded-2xl border bg-card p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:col-span-5">
                        <h2 className="mb-3 text-[17px] font-semibold">Infrastructure &amp; Locations</h2>
                        <HorizontalRankingChart
                            data={[
                                { name: 'Businesses', count: kpis.total_businesses, color: '#635BDB' },
                                { name: 'Shops', count: kpis.total_shops, color: '#10B981' },
                                { name: 'Warehouses', count: kpis.total_warehouses, color: '#F0AC45' },
                                { name: 'Admins', count: kpis.platform_admins, color: '#A78BFA' },
                            ]}
                        />
                    </div>
                </div>

                {/* SECTION E & F — Recent Businesses, Activity & Quick Actions */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="rounded-2xl border bg-card p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] lg:col-span-7">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-[17px] font-semibold">Recent Businesses</h2>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/admin/businesses">View All</Link>
                            </Button>
                        </div>
                        {recentBusinesses.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">No businesses registered yet.</p>
                        ) : (
                            <div className="divide-y text-sm">
                                {recentBusinesses.map((b) => (
                                    <div key={b.id} className="flex items-center justify-between py-2.5">
                                        <div>
                                            <div className="font-medium">{b.name}</div>
                                            <div className="font-mono text-xs text-muted-foreground">{b.slug}</div>
                                        </div>
                                        <Badge variant="outline" className="capitalize">{b.status}</Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="space-y-4 lg:col-span-5">
                        <div className="rounded-2xl border bg-card p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                            <h2 className="mb-3 text-[17px] font-semibold">Quick Actions</h2>
                            <div className="grid grid-cols-2 gap-2.5 text-xs">
                                <Link href="/admin/businesses" className="flex items-center gap-2 rounded-xl border p-3 transition hover:bg-muted/50">
                                    <Building2 className="h-4 w-4 text-indigo-600" />
                                    <span>Businesses</span>
                                </Link>
                                <Link href="/admin/businesses/create" className="flex items-center gap-2 rounded-xl border p-3 transition hover:bg-muted/50">
                                    <PlusCircle className="h-4 w-4 text-emerald-600" />
                                    <span>Register</span>
                                </Link>
                                <Link href="/admin/administrators" className="flex items-center gap-2 rounded-xl border p-3 transition hover:bg-muted/50">
                                    <Users className="h-4 w-4 text-violet-600" />
                                    <span>Admins</span>
                                </Link>
                                <Link href="/admin/settings" className="flex items-center gap-2 rounded-xl border p-3 transition hover:bg-muted/50">
                                    <Settings className="h-4 w-4 text-sky-600" />
                                    <span>Settings</span>
                                </Link>
                            </div>
                        </div>

                        <div className="rounded-2xl border bg-card p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                            <h2 className="mb-2 text-[15px] font-semibold">Subscription Management</h2>
                            <p className="text-xs text-muted-foreground">
                                Subscription plans and billing are not yet configured.
                            </p>
                        </div>
                    </div>
                </div>
            </motion.div>
        </PlatformLayout>
    );
}
