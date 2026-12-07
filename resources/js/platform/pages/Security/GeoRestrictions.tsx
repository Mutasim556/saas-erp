import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router, useForm } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    Activity,
    CheckCircle2,
    Database,
    Globe,
    MapPinOff,
    Play,
    Plus,
    Shield,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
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

interface Props {
    admin: any;
    kpis: {
        recorded_requests: number;
        allowed_requests: number;
        blocked_requests: number;
        detected_countries: number;
        unknown_locations: number;
        active_policies: number;
    };
    analytics?: {
        trend: Array<{ day: string; allowed: number; blocked: number; monitored: number }>;
        decision_distribution: Array<{ decision: string; label: string; count: number; color: string }>;
    };
    policies: any[];
    logs: any[];
    providerStatus: {
        provider: string;
        credentials_status: string;
        lookup_available: boolean;
        status: string;
        databases: Record<string, { edition: string; available: boolean; size_bytes: number | null; updated_at: string | null }>;
    };
}

export default function GeoRestrictions({ admin, kpis, analytics, policies, logs, providerStatus }: Props) {
    const [tab, setTab] = useState<'policies' | 'simulator' | 'provider' | 'history'>('policies');
    const [createOpen, setCreateOpen] = useState(false);

    // Simulator state
    const [simIp, setSimIp] = useState('192.168.36.44');
    const [simCountry, setSimCountry] = useState('');
    const [simResult, setSimResult] = useState<any>(null);
    const [simLoading, setSimLoading] = useState(false);

    const form = useForm({
        name: '',
        description: '',
        mode: 'monitor_only',
        scope: 'entire_platform',
        priority: 100,
        countries: ['BD'],
        ip_rules: [] as Array<{ cidr: string; action: 'allow' | 'deny' }>,
        unknown_location_action: 'allow_record',
        private_network_action: 'allow_record',
    });

    const handleSimulate = async () => {
        setSimLoading(true);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content ?? '';
            const res = await fetch('/admin/security/geo-restrictions/simulate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                body: JSON.stringify({ ip: simIp, country_override: simCountry || null }),
            });
            setSimResult(await res.json());
        } finally {
            setSimLoading(false);
        }
    };

    const kpiCards = [
        { label: 'Recorded Requests', value: kpis.recorded_requests, gradient: 'from-[#1E1B4B] to-[#4338CA]', icon: Activity },
        { label: 'Allowed Requests', value: kpis.allowed_requests, gradient: 'from-[#022C22] to-[#047857]', icon: CheckCircle2 },
        { label: 'Blocked Requests', value: kpis.blocked_requests, gradient: 'from-[#4C0519] to-[#BE123C]', icon: ShieldAlert },
        { label: 'Detected Countries', value: kpis.detected_countries, gradient: 'from-[#082F49] to-[#0369A1]', icon: Globe },
        { label: 'Unknown Locations', value: kpis.unknown_locations, gradient: 'from-[#451A03] to-[#B45309]', icon: MapPinOff },
        { label: 'Active Policies', value: kpis.active_policies, gradient: 'from-[#2E1065] to-[#7C3AED]', icon: ShieldCheck },
    ];

    return (
        <PlatformLayout admin={admin} title="Geographic Access Control">
            <Head title="Geographic Access Control" />

            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
            >
                {/* Header */}
                <div className="rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] p-6 text-white shadow-lg">
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                                <Globe className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                    Geographic Security Intelligence
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
                                    Geographic Access Control
                                </h1>
                                <p className="text-sm text-indigo-100">
                                    Manage geographic policies, monitor network activity and protect platform access.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <RefreshButton className="bg-white/15 text-white hover:bg-white/25 border-0" />
                            <Button type="button" variant="secondary" size="sm" onClick={() => setTab('simulator')}>
                                <Play className="mr-1.5 h-4 w-4" /> Test Policy
                            </Button>
                            <Button type="button" size="sm" className="bg-white text-indigo-950 hover:bg-indigo-50" onClick={() => setCreateOpen(true)}>
                                <Plus className="mr-1.5 h-4 w-4" /> Create Policy
                            </Button>
                        </div>
                    </div>
                </div>

                {/* 6 KPI Cards */}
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
                            </motion.div>
                        );
                    })}
                </div>

                {/* Provider Readiness & Effective Enforcement Banner */}
                {!providerStatus.lookup_available && kpis.active_policies > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
                        <div className="flex items-start gap-2.5">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <div>
                                <div className="font-semibold text-sm text-amber-950 dark:text-amber-100">
                                    Effective Enforcement Degraded — GeoLite2 Provider {providerStatus.status}
                                </div>
                                <div className="mt-0.5 text-amber-800 dark:text-amber-200/80">
                                    Active restrictive policies cannot resolve public IP countries until GeoLite2 databases are installed.
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button type="button" size="sm" variant="secondary" onClick={() => router.visit('/admin/security/geo-restrictions/provider')}>
                                Configure Provider
                            </Button>
                        </div>
                    </div>
                )}

                {/* Analytics Charts */}
                {analytics && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="rounded-2xl border bg-card p-5 lg:col-span-8">
                            <h2 className="text-base font-semibold">Allowed vs Blocked Traffic Trend</h2>
                            <p className="text-xs text-muted-foreground mb-3">14-day recorded geographic policy evaluations</p>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.trend}>
                                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                                        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="allowed" name="Allowed" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="blocked" name="Blocked" fill="#F43F5E" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="monitored" name="Monitored" fill="#F59E0B" radius={[5, 5, 0, 0]} maxBarSize={28} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="rounded-2xl border bg-card p-5 lg:col-span-4">
                            <h2 className="text-base font-semibold">Policy Decision Distribution</h2>
                            <div className="h-[200px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.decision_distribution.filter((d) => d.count > 0)}
                                            dataKey="count"
                                            nameKey="label"
                                            innerRadius={50}
                                            outerRadius={78}
                                            paddingAngle={3}
                                        >
                                            {analytics.decision_distribution
                                                .filter((d) => d.count > 0)
                                                .map((entry, idx) => (
                                                    <Cell key={idx} fill={entry.color} />
                                                ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1.5">
                    {[
                        { key: 'policies', label: `Access Policies (${policies.length})` },
                        { key: 'simulator', label: 'Policy Simulator' },
                        { key: 'provider', label: `GeoIP Provider (${providerStatus.status})` },
                        { key: 'history', label: `Access History (${logs.length})` },
                    ].map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setTab(t.key as any)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                                tab === t.key ? 'bg-indigo-600 text-white shadow-sm' : 'text-muted-foreground hover:bg-muted/60'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* Policies Tab */}
                {tab === 'policies' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-3">
                        {policies.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-10 text-center space-y-2">
                                <Shield className="mx-auto h-8 w-8 text-muted-foreground" />
                                <div className="text-sm font-semibold">No geographic access policies configured</div>
                                <p className="text-xs text-muted-foreground">
                                    Create a Monitor-Only, Allowlist, or Blocklist policy to govern geographic access.
                                </p>
                            </div>
                        ) : (
                            policies.map((p) => (
                                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-xs">
                                    <div>
                                        <div className="flex items-center gap-2 font-semibold text-sm">
                                            <span>{p.name}</span>
                                            <Badge variant={p.status === 'active' ? 'default' : 'secondary'} className="capitalize">
                                                {p.status}
                                            </Badge>
                                            <Badge variant="outline" className="capitalize">{p.mode.replace('_', ' ')}</Badge>
                                        </div>
                                        <div className="text-muted-foreground mt-1">
                                            {p.code} · Scope: {p.scope} · Countries: {(p.countries ?? []).join(', ') || 'All'}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {p.mode !== 'monitor_only' && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => router.post(`/admin/security/geo-restrictions/policies/${p.id}/monitor-only`)}
                                            >
                                                Switch to Monitor Only
                                            </Button>
                                        )}
                                        {p.status !== 'active' ? (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => router.post(`/admin/security/geo-restrictions/policies/${p.id}/activate`)}
                                            >
                                                Activate
                                            </Button>
                                        ) : (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="destructive"
                                                onClick={() => router.post(`/admin/security/geo-restrictions/policies/${p.id}/disable`)}
                                            >
                                                Disable
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* Simulator Tab */}
                {tab === 'simulator' && (
                    <div className="rounded-2xl border bg-card p-6 space-y-4">
                        <div>
                            <h2 className="text-lg font-semibold">Read-Only Policy Simulator</h2>
                            <p className="text-xs text-muted-foreground">
                                Evaluate how the production GeographicPolicyEvaluator classifies an IP or country override without affecting live traffic.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            <div className="space-y-1">
                                <Label>Test IP Address</Label>
                                <Input value={simIp} onChange={(e) => setSimIp(e.target.value)} className="h-10 font-mono" />
                            </div>
                            <div className="space-y-1">
                                <Label>Country Override (Optional ISO)</Label>
                                <Input placeholder="e.g. BD, US" value={simCountry} onChange={(e) => setSimCountry(e.target.value)} className="h-10 uppercase" />
                            </div>
                            <div className="flex items-end">
                                <Button type="button" disabled={simLoading} onClick={handleSimulate} className="w-full h-10">
                                    {simLoading ? 'Simulating...' : 'Run Simulation'}
                                </Button>
                            </div>
                        </div>
                        {simResult && (
                            <div className="rounded-xl border bg-muted/20 p-4 space-y-2 text-xs">
                                <div className="flex items-center gap-2">
                                    <Badge variant={simResult.decision === 'deny' ? 'destructive' : 'default'} className="uppercase">
                                        {simResult.decision} (HTTP {simResult.http_status})
                                    </Badge>
                                    <span className="font-medium">{simResult.reason}</span>
                                </div>
                                <div className="text-muted-foreground">
                                    Address Type: {simResult.location?.address_type} · Country: {simResult.location?.country_code || 'Unknown'} · Lookup: {simResult.location?.lookup_status}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Provider Tab */}
                {tab === 'provider' && (
                    <div className="rounded-2xl border bg-card p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-semibold flex items-center gap-2">
                                    <Database className="h-5 w-5 text-indigo-400" /> {providerStatus.provider}
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Credentials: {providerStatus.credentials_status} · Status: {providerStatus.status}
                                </p>
                            </div>
                            <Badge variant={providerStatus.lookup_available ? 'default' : 'secondary'}>
                                {providerStatus.status}
                            </Badge>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            {Object.values(providerStatus.databases).map((db) => (
                                <div key={db.edition} className="rounded-xl border p-4 text-xs space-y-1">
                                    <div className="font-semibold">{db.edition}</div>
                                    <Badge variant={db.available ? 'default' : 'outline'}>
                                        {db.available ? 'Available' : 'Not Installed'}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* History Tab */}
                {tab === 'history' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-2">
                        {logs.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                                No geographic access events recorded yet.
                            </div>
                        ) : (
                            logs.map((l) => (
                                <div key={l.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                    <div>
                                        <span className="font-mono font-semibold">{l.trusted_ip}</span>
                                        <span className="ml-2 text-muted-foreground">{l.reason}</span>
                                    </div>
                                    <Badge variant={l.decision === 'deny' ? 'destructive' : 'secondary'} className="capitalize">
                                        {l.decision}
                                    </Badge>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </motion.div>

            {/* Create Policy Dialog */}
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Create Geographic Access Policy</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 text-xs">
                        <div className="space-y-1.5">
                            <Label>Policy Name *</Label>
                            <Input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} placeholder="e.g. Bangladesh Operations Policy" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Mode</Label>
                                <select
                                    value={form.data.mode}
                                    onChange={(e) => form.setData('mode', e.target.value)}
                                    className="h-9 w-full rounded-md border bg-background px-2"
                                >
                                    <option value="monitor_only">Monitor Only</option>
                                    <option value="allowlist">Allowlist</option>
                                    <option value="blocklist">Blocklist</option>
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Countries (ISO, comma-separated)</Label>
                                <Input
                                    value={form.data.countries.join(',')}
                                    onChange={(e) =>
                                        form.setData(
                                            'countries',
                                            e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
                                        )
                                    }
                                    placeholder="BD, US"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                            <Button
                                type="button"
                                disabled={form.processing}
                                onClick={() =>
                                    form.post('/admin/security/geo-restrictions/policies', {
                                        onSuccess: () => {
                                            setCreateOpen(false);
                                            form.reset();
                                        },
                                    })
                                }
                            >
                                Save Draft Policy
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </PlatformLayout>
    );
}
