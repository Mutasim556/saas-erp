import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Activity,
    Clock3,
    FlaskConical,
    Lock,
    Plus,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    ShieldOff,
    Trash2,
    Unlock,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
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
    settings: {
        operating_mode: 'disabled' | 'monitor_only' | 'automatic_enforcement' | 'manual_only';
        default_window_minutes: number;
        default_duration_minutes: number;
        max_duration_minutes: number;
        escalation_enabled: boolean;
        localhost_monitor_only: boolean;
        cloudflare_sync_enabled: boolean;
    };
    kpis: {
        active_restrictions: number;
        automatic_restrictions: number;
        manual_restrictions: number;
        expiring_soon: number;
        expired_restrictions: number;
        enabled_rules: number;
    };
    rules: Array<{
        id: number;
        name: string;
        description: string | null;
        event_category: string;
        min_severity: string;
        scope: string;
        attempt_threshold: number;
        window_minutes: number;
        initial_duration_minutes: number;
        is_enabled: boolean;
    }>;
    restrictions: {
        data: Array<{
            id: number;
            restriction_ref: string;
            ip_or_cidr: string;
            restriction_source: string;
            rule_name: string | null;
            reason: string;
            scope: string;
            escalation_level: number;
            status: string;
            is_permanent: boolean;
            started_at: string | null;
            expires_at: string | null;
            cf_sync_status: string;
        }>;
        total: number;
    };
    whitelist: Array<{
        id: number;
        name: string;
        ip_or_cidr: string;
        scope: string;
        reason: string;
        is_active: boolean;
    }>;
    analytics: {
        statusDistribution: Array<{ name: string; value: number; color: string }>;
        sourceComparison: Array<{ name: string; count: number }>;
    };
}

export default function AutoBlocking({
    admin,
    settings,
    kpis,
    rules,
    restrictions,
    whitelist,
    analytics,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'rules' | 'blacklist' | 'whitelist' | 'simulator' | 'settings'>('overview');
    const [simResult, setSimResult] = useState<{
        decision: string;
        matched_rule: string | null;
        proposed_duration_minutes: number;
        explanation: string;
    } | null>(null);
    const [simLoading, setSimLoading] = useState(false);
    const [simInput, setSimInput] = useState({
        ip: '203.0.113.10',
        event_category: 'sensitive_file_probe',
        attempts: 3,
        escalation_level: 1,
    });

    const settingsForm = useForm({
        operating_mode: settings.operating_mode,
        default_window_minutes: settings.default_window_minutes,
        default_duration_minutes: settings.default_duration_minutes,
        max_duration_minutes: settings.max_duration_minutes,
        escalation_enabled: Boolean(settings.escalation_enabled),
        localhost_monitor_only: Boolean(settings.localhost_monitor_only),
        cloudflare_sync_enabled: Boolean(settings.cloudflare_sync_enabled),
    });

    const ruleForm = useForm({
        name: '',
        description: '',
        event_category: 'sensitive_file_probe',
        attempt_threshold: 3,
        window_minutes: 5,
        initial_duration_minutes: 30,
        is_enabled: false as boolean,
    });

    const restrictForm = useForm({
        ip_or_cidr: '',
        reason: '',
        scope: 'platform',
        duration_minutes: 60,
        is_permanent: false as boolean,
    });

    const whitelistForm = useForm({
        name: '',
        ip_or_cidr: '',
        scope: 'platform',
        reason: '',
    });

    const runSimulation = async (e: FormEvent) => {
        e.preventDefault();
        setSimLoading(true);
        try {
            const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const res = await fetch('/admin/security/auto-blocking/simulate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                    Accept: 'application/json',
                },
                body: JSON.stringify(simInput),
            });
            if (res.ok) {
                setSimResult(await res.json());
            }
        } finally {
            setSimLoading(false);
        }
    };

    const kpiCards = [
        { title: 'Active Restrictions', value: kpis.active_restrictions, gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)', icon: ShieldAlert },
        { title: 'Automatic Restrictions', value: kpis.automatic_restrictions, gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)', icon: Activity },
        { title: 'Manual Restrictions', value: kpis.manual_restrictions, gradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 100%)', icon: Lock },
        { title: 'Expiring Soon', value: kpis.expiring_soon, gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 100%)', icon: Clock3 },
        { title: 'Expired Restrictions', value: kpis.expired_restrictions, gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)', icon: ShieldCheck },
        { title: 'Enabled Blocking Rules', value: kpis.enabled_rules, gradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 100%)', icon: ShieldOff },
    ];

    return (
        <PlatformLayout admin={admin} title="Automatic IP Protection">
            <Head title="Automatic IP Protection" />

            <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 sm:p-6">
                {/* Gradient Hero */}
                <div
                    className="relative overflow-hidden rounded-2xl p-6 text-white shadow-sm"
                    style={{
                        background:
                            'var(--platform-gradient, linear-gradient(115deg, #172554, #312E81, #4338CA, #6366F1))',
                    }}
                >
                    <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                                <ShieldAlert className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    AUTOMATIC IP PROTECTION · {settings.operating_mode.replaceAll('_', ' ').toUpperCase()}
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">Intelligent Automatic IP Blocking</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    Threshold-based temporary restrictions, escalation profiles, dynamic blacklist & whitelist.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => router.reload()}
                                className="border-0 bg-white/15 text-white hover:bg-white/25"
                            >
                                <RefreshCw className="mr-1.5 h-4 w-4" />
                                Refresh
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => setTab('simulator')}
                                className="bg-white font-semibold text-indigo-950 hover:bg-white/90"
                            >
                                <FlaskConical className="mr-1.5 h-4 w-4" />
                                Policy Simulator
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {[
                        { key: 'overview', label: 'Protection Overview' },
                        { key: 'rules', label: `Blocking Rules (${rules.length})` },
                        { key: 'blacklist', label: `IP Blacklist (${restrictions.total})` },
                        { key: 'whitelist', label: `IP Whitelist (${whitelist.length})` },
                        { key: 'simulator', label: 'Restriction Simulator' },
                        { key: 'settings', label: 'Protection Settings' },
                    ].map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setTab(t.key as any)}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                tab === t.key ? 'text-white shadow-xs' : 'text-muted-foreground hover:bg-muted'
                            }`}
                            style={tab === t.key ? { background: 'var(--platform-gradient, #4338CA)' } : undefined}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* 6 KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <div
                                key={card.title}
                                className="flex min-h-[112px] flex-col justify-between rounded-[14px] p-4 text-white shadow-sm"
                                style={{ background: card.gradient }}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[12px] font-medium text-white/90">{card.title}</span>
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                                        <Icon className="h-4 w-4 text-white" />
                                    </span>
                                </div>
                                <div className="text-2xl font-bold">{card.value}</div>
                            </div>
                        );
                    })}
                </div>

                {/* OVERVIEW */}
                {tab === 'overview' && (
                    <div className="grid grid-cols-12 gap-4">
                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-6">
                            <h2 className="mb-3 text-base font-semibold">Manual vs Automatic Restrictions</h2>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.sourceComparison}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="count" fill="#6366F1" radius={[6, 6, 0, 0]} maxBarSize={42} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-6">
                            <h2 className="mb-3 text-base font-semibold">Restriction Status Distribution</h2>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={
                                                analytics.statusDistribution.some((d) => d.value > 0)
                                                    ? analytics.statusDistribution.filter((d) => d.value > 0)
                                                    : [{ name: 'None', value: 1, color: '#334155' }]
                                            }
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius="62%"
                                            outerRadius="86%"
                                        >
                                            {(analytics.statusDistribution.some((d) => d.value > 0)
                                                ? analytics.statusDistribution.filter((d) => d.value > 0)
                                                : [{ name: 'None', value: 1, color: '#334155' }]
                                            ).map((d) => (
                                                <Cell key={d.name} fill={d.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* RULES */}
                {tab === 'rules' && (
                    <div className="space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                ruleForm.post('/admin/security/auto-blocking/rules', {
                                    preserveScroll: true,
                                    onSuccess: () => ruleForm.reset(),
                                });
                            }}
                            className="space-y-4 rounded-2xl border bg-card p-5"
                        >
                            <h2 className="text-base font-semibold">Create Automatic Blocking Rule</h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                                <Input
                                    required
                                    placeholder="Rule Name"
                                    value={ruleForm.data.name}
                                    onChange={(e) => ruleForm.setData('name', e.target.value)}
                                />
                                <SearchableSelect
                                    value={ruleForm.data.event_category}
                                    onValueChange={(v) => ruleForm.setData('event_category', v)}
                                    options={[
                                        { value: 'sensitive_file_probe', label: 'Sensitive File Probe' },
                                        { value: 'repository_probe', label: 'Repository Probe' },
                                        { value: 'directory_traversal', label: 'Directory Traversal' },
                                        { value: 'auth_failure', label: 'Auth Failure' },
                                    ]}
                                />
                                <Input
                                    type="number"
                                    min={1}
                                    placeholder="Threshold"
                                    value={ruleForm.data.attempt_threshold}
                                    onChange={(e) => ruleForm.setData('attempt_threshold', Number(e.target.value))}
                                />
                                <Input
                                    type="number"
                                    min={1}
                                    placeholder="Duration (min)"
                                    value={ruleForm.data.initial_duration_minutes}
                                    onChange={(e) => ruleForm.setData('initial_duration_minutes', Number(e.target.value))}
                                />
                            </div>
                            <Button type="submit" size="sm" disabled={ruleForm.processing}>
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Add Rule
                            </Button>
                        </form>

                        <div className="space-y-2.5 rounded-2xl border bg-card p-5">
                            {rules.map((r) => (
                                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                    <div>
                                        <div className="font-semibold">{r.name}</div>
                                        <div className="text-muted-foreground">
                                            {r.attempt_threshold} attempts / {r.window_minutes}m → {r.initial_duration_minutes}m block · {r.event_category}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge variant={r.is_enabled ? 'default' : 'secondary'}>
                                            {r.is_enabled ? 'Enabled' : 'Disabled'}
                                        </Badge>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => router.post(`/admin/security/auto-blocking/rules/${r.id}/toggle`)}
                                        >
                                            {r.is_enabled ? 'Disable' : 'Enable'}
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* BLACKLIST */}
                {tab === 'blacklist' && (
                    <div className="space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                restrictForm.post('/admin/security/auto-blocking/restrictions', {
                                    preserveScroll: true,
                                    onSuccess: () => restrictForm.reset(),
                                });
                            }}
                            className="space-y-4 rounded-2xl border bg-card p-5"
                        >
                            <h2 className="text-base font-semibold">Add Manual IP Restriction</h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                                <Input
                                    required
                                    placeholder="IPv4, IPv6 or CIDR"
                                    value={restrictForm.data.ip_or_cidr}
                                    onChange={(e) => restrictForm.setData('ip_or_cidr', e.target.value)}
                                />
                                <Input
                                    required
                                    placeholder="Reason"
                                    value={restrictForm.data.reason}
                                    onChange={(e) => restrictForm.setData('reason', e.target.value)}
                                />
                                <Input
                                    type="number"
                                    min={1}
                                    placeholder="Duration (min)"
                                    value={restrictForm.data.duration_minutes}
                                    onChange={(e) => restrictForm.setData('duration_minutes', Number(e.target.value))}
                                />
                                <Button type="submit" disabled={restrictForm.processing}>
                                    Restrict IP
                                </Button>
                            </div>
                        </form>

                        <div className="rounded-2xl border bg-card p-5">
                            {restrictions.data.length === 0 ? (
                                <p className="py-8 text-center text-xs text-muted-foreground">No IP restrictions recorded.</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {restrictions.data.map((r) => (
                                        <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                            <div>
                                                <div className="font-mono font-semibold">{r.restriction_ref} · {r.ip_or_cidr}</div>
                                                <div className="text-muted-foreground">{r.reason}</div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline" className="capitalize">{r.status}</Badge>
                                                {r.status === 'active' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.post(`/admin/security/auto-blocking/restrictions/${r.id}/release`)}
                                                    >
                                                        <Unlock className="mr-1.5 h-3.5 w-3.5" />
                                                        Release
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* WHITELIST */}
                {tab === 'whitelist' && (
                    <div className="space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                whitelistForm.post('/admin/security/auto-blocking/whitelist', {
                                    preserveScroll: true,
                                    onSuccess: () => whitelistForm.reset(),
                                });
                            }}
                            className="space-y-4 rounded-2xl border bg-card p-5"
                        >
                            <h2 className="text-base font-semibold">Add Whitelist Exception</h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                                <Input
                                    required
                                    placeholder="Exception Name"
                                    value={whitelistForm.data.name}
                                    onChange={(e) => whitelistForm.setData('name', e.target.value)}
                                />
                                <Input
                                    required
                                    placeholder="IP or CIDR"
                                    value={whitelistForm.data.ip_or_cidr}
                                    onChange={(e) => whitelistForm.setData('ip_or_cidr', e.target.value)}
                                />
                                <Input
                                    required
                                    placeholder="Reason"
                                    value={whitelistForm.data.reason}
                                    onChange={(e) => whitelistForm.setData('reason', e.target.value)}
                                />
                                <Button type="submit" disabled={whitelistForm.processing}>
                                    Add Exception
                                </Button>
                            </div>
                        </form>

                        <div className="rounded-2xl border bg-card p-5">
                            {whitelist.length === 0 ? (
                                <p className="py-8 text-center text-xs text-muted-foreground">No whitelist exceptions configured.</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {whitelist.map((w) => (
                                        <div key={w.id} className="flex items-center justify-between rounded-xl border p-3.5 text-xs">
                                            <div>
                                                <div className="font-semibold">{w.name} ({w.ip_or_cidr})</div>
                                                <div className="text-muted-foreground">{w.reason}</div>
                                            </div>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => router.delete(`/admin/security/auto-blocking/whitelist/${w.id}`)}
                                            >
                                                <Trash2 className="h-4 w-4 text-rose-500" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* SIMULATOR */}
                {tab === 'simulator' && (
                    <div className="space-y-4 rounded-2xl border bg-card p-6">
                        <div>
                            <h2 className="text-lg font-semibold">Automatic Restriction Simulator</h2>
                            <p className="text-xs text-muted-foreground">
                                Synthetic policy evaluation. Never creates real restrictions, incidents, or evidence.
                            </p>
                        </div>
                        <form onSubmit={runSimulation} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                            <Input
                                value={simInput.ip}
                                onChange={(e) => setSimInput((p) => ({ ...p, ip: e.target.value }))}
                                placeholder="Source IP"
                            />
                            <SearchableSelect
                                value={simInput.event_category}
                                onValueChange={(v) => setSimInput((p) => ({ ...p, event_category: v }))}
                                options={[
                                    { value: 'sensitive_file_probe', label: 'Sensitive File Probe' },
                                    { value: 'repository_probe', label: 'Repository Probe' },
                                    { value: 'directory_traversal', label: 'Directory Traversal' },
                                    { value: 'auth_failure', label: 'Auth Failure' },
                                ]}
                            />
                            <Input
                                type="number"
                                min={1}
                                value={simInput.attempts}
                                onChange={(e) => setSimInput((p) => ({ ...p, attempts: Number(e.target.value) }))}
                                placeholder="Attempts"
                            />
                            <Button type="submit" disabled={simLoading}>
                                {simLoading ? 'Simulating...' : 'Run Simulation'}
                            </Button>
                        </form>
                        {simResult && (
                            <div className="rounded-xl border bg-muted/30 p-4 text-xs space-y-1">
                                <div className="font-semibold text-sm">{simResult.decision}</div>
                                <div className="text-muted-foreground">{simResult.explanation}</div>
                            </div>
                        )}
                    </div>
                )}

                {/* SETTINGS */}
                {tab === 'settings' && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            settingsForm.put('/admin/security/auto-blocking/settings', { preserveScroll: true });
                        }}
                        className="space-y-4 rounded-2xl border bg-card p-6"
                    >
                        <h2 className="text-lg font-semibold">Protection Operating Mode & Safeguards</h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Operating Mode</Label>
                                <SearchableSelect
                                    value={settingsForm.data.operating_mode}
                                    onValueChange={(v) => settingsForm.setData('operating_mode', v as any)}
                                    options={[
                                        { value: 'disabled', label: 'Disabled' },
                                        { value: 'monitor_only', label: 'Monitor Only (Recommended Default)' },
                                        { value: 'automatic_enforcement', label: 'Automatic Enforcement' },
                                        { value: 'manual_only', label: 'Manual Restrictions Only' },
                                    ]}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Max Automatic Duration (minutes)</Label>
                                <Input
                                    type="number"
                                    value={settingsForm.data.max_duration_minutes}
                                    onChange={(e) => settingsForm.setData('max_duration_minutes', Number(e.target.value))}
                                />
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-4 text-xs">
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={settingsForm.data.localhost_monitor_only}
                                    onChange={(e) => settingsForm.setData('localhost_monitor_only', e.target.checked)}
                                />
                                Localhost (127.0.0.1 / ::1) Monitor Only safeguard
                            </label>
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={settingsForm.data.escalation_enabled}
                                    onChange={(e) => settingsForm.setData('escalation_enabled', e.target.checked)}
                                />
                                Progressive escalation enabled
                            </label>
                        </div>
                        <Button type="submit" disabled={settingsForm.processing}>
                            Save Settings
                        </Button>
                    </form>
                )}
            </div>
        </PlatformLayout>
    );
}
