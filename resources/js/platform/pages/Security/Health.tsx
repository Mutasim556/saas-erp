import { Head, router } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    CheckCircle2,
    HelpCircle,
    Play,
    RefreshCw,
    Settings,
    ShieldAlert,
    ShieldCheck,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import PlatformLayout from '@/platform/layouts/PlatformLayout';

const STATUS_COLORS: Record<string, string> = {
    Verified: '#10B981',
    Operational: '#10B981',
    'Setup Required': '#F59E0B',
    Degraded: '#F59E0B',
    Failed: '#F43F5E',
    'Not Evaluated': '#64748B',
};

export default function SecurityHealth({ admin, report }: any) {
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [search, setSearch] = useState('');
    const [selectedCheck, setSelectedCheck] = useState<any>(null);

    const kpis = report?.kpis || {};
    const checks: any[] = report?.checks || [];

    const filteredChecks = checks.filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) {
            return false;
        }
        if (search && !`${c.name} ${c.category} ${c.description}`.toLowerCase().includes(search.toLowerCase())) {
            return false;
        }
        return true;
    });

    const donutData = Object.entries(
        checks.reduce((acc: Record<string, number>, c) => {
            acc[c.status] = (acc[c.status] || 0) + 1;
            return acc;
        }, {}),
    ).map(([name, value]) => ({ name, value }));

    const kpiCards = [
        { label: 'Registered Controls', value: kpis.registered_controls ?? 0, gradient: 'from-[#1E1B4B] to-[#4338CA]', icon: ShieldCheck, filter: 'all' },
        { label: 'Verified Controls', value: kpis.verified_controls ?? 0, gradient: 'from-[#022C22] to-[#047857]', icon: CheckCircle2, filter: 'Verified' },
        { label: 'Attention Required', value: kpis.attention_required ?? 0, gradient: 'from-[#451A03] to-[#B45309]', icon: AlertTriangle, filter: 'Setup Required' },
        { label: 'Failed Controls', value: kpis.failed_controls ?? 0, gradient: 'from-[#881337] to-[#E11D48]', icon: XCircle, filter: 'Failed' },
        { label: 'Not Evaluated', value: kpis.not_evaluated ?? 0, gradient: 'from-[#1E293B] to-[#475569]', icon: HelpCircle, filter: 'Not Evaluated' },
        { label: 'Verified Coverage', value: `${kpis.verified_coverage_percent ?? 0}%`, gradient: 'from-[#082F49] to-[#0369A1]', icon: Activity, filter: 'all' },
    ];

    return (
        <PlatformLayout admin={admin} title="Security Health & Posture">
            <Head title="Security Health & Posture" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Hero */}
                <div className="rounded-2xl bg-[linear-gradient(115deg,#172554_0%,#312E81_48%,#4338CA_78%,#6366F1_100%)] p-6 text-white shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                SEC007.3 · VERIFIED CONTROL POSTURE
                            </div>
                            <h1 className="text-2xl font-bold sm:text-[30px]">Security Health &amp; Posture</h1>
                            <p className="text-sm text-indigo-100">
                                Verify security controls, service availability, and platform protection readiness.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="secondary" onClick={() => router.post('/admin/security/health/run')}>
                                <Play className="mr-2 h-4 w-4" />
                                Run Health Check
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => router.reload()}>
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Refresh
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/settings')}>
                                <Settings className="mr-2 h-4 w-4" />
                                Health Settings
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Six KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <button
                                key={card.label}
                                type="button"
                                onClick={() => setStatusFilter(card.filter)}
                                className={`text-left rounded-2xl bg-gradient-to-br ${card.gradient} p-4 text-white shadow-md min-h-[112px] flex flex-col justify-between hover:scale-[1.01] transition`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-white/85">{card.label}</span>
                                    <Icon className="h-4 w-4 text-white/75" />
                                </div>
                                <div className="text-3xl font-extrabold tracking-tight">{card.value}</div>
                            </button>
                        );
                    })}
                </div>

                {/* Analytics Row */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-5 rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-base font-semibold">Verified Control Coverage</h2>
                        <div className="text-4xl font-extrabold text-indigo-400">
                            {kpis.verified_coverage_percent ?? 0}%
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {kpis.verified_controls ?? 0} verified/operational out of {kpis.total_applicable ?? 0} applicable registered controls.
                            Unverified and Setup Required controls are included in the denominator.
                        </p>
                    </div>
                    <div className="lg:col-span-7 rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-base font-semibold">Control Status Distribution</h2>
                        <div className="h-[220px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                                        {donutData.map((entry) => (
                                            <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#6366F1'} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Security Control Directory */}
                <div className="rounded-2xl border bg-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-lg font-semibold">Security Control Directory ({filteredChecks.length})</h2>
                        <div className="flex flex-wrap gap-2">
                            <Input
                                placeholder="Search controls..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-56"
                            />
                            {statusFilter !== 'all' && (
                                <Button type="button" size="sm" variant="outline" onClick={() => setStatusFilter('all')}>
                                    Clear Filter ({statusFilter})
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="divide-y">
                        {filteredChecks.map((c) => (
                            <div key={c.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between text-xs">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold text-sm">{c.name}</span>
                                        <Badge variant="outline">{c.category}</Badge>
                                        <Badge
                                            variant={c.status === 'Failed' ? 'destructive' : 'secondary'}
                                            className={
                                                c.status === 'Verified' || c.status === 'Operational'
                                                    ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                                                    : c.status === 'Setup Required' || c.status === 'Degraded'
                                                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                                                    : ''
                                            }
                                        >
                                            {c.status}
                                        </Badge>
                                    </div>
                                    <p className="text-muted-foreground">{c.explanation}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <Button type="button" size="sm" variant="outline" onClick={() => setSelectedCheck(c)}>
                                        View Details
                                    </Button>
                                    <Button type="button" size="sm" onClick={() => router.visit(c.settings_href)}>
                                        Configure
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Health Check Details Modal */}
            <Dialog open={!!selectedCheck} onOpenChange={(open) => !open && setSelectedCheck(null)}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <ShieldAlert className="h-5 w-5 text-indigo-400" />
                            {selectedCheck?.name}
                        </DialogTitle>
                    </DialogHeader>
                    {selectedCheck && (
                        <div className="space-y-3 text-xs">
                            <div className="flex items-center gap-2">
                                <Badge>{selectedCheck.status}</Badge>
                                <span className="text-muted-foreground">Category: {selectedCheck.category}</span>
                                <span className="text-muted-foreground">Duration: {selectedCheck.duration_ms} ms</span>
                            </div>
                            <div className="rounded-xl border p-3 space-y-1">
                                <div className="font-semibold">What is being checked?</div>
                                <p className="text-muted-foreground">{selectedCheck.description}</p>
                            </div>
                            <div className="rounded-xl border p-3 space-y-1">
                                <div className="font-semibold">Actual Verification Result</div>
                                <p className="text-muted-foreground">{selectedCheck.explanation}</p>
                            </div>
                            <div className="rounded-xl border p-3 space-y-1">
                                <div className="font-semibold">Recommended Remediation</div>
                                <p className="text-muted-foreground">{selectedCheck.remediation}</p>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </PlatformLayout>
    );
}
