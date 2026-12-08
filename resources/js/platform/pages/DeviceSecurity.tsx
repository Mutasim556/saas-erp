import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Activity,
    CheckCircle2,
    Clock3,
    FlaskConical,
    Laptop,
    Monitor,
    Plus,
    RefreshCw,
    ShieldAlert,
    ShieldOff,
    Smartphone,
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
        global_mode: string;
        trust_duration_days: number;
        max_devices_per_account: number;
        pending_approval_ttl_minutes: number;
        idle_session_timeout_minutes: number;
        concurrent_session_limit: number;
    };
    kpis: {
        trusted_devices: number;
        active_sessions: number;
        pending_approvals: number;
        restricted_devices: number;
        unrecognized_devices: number;
        device_incidents: number;
    };
    devices: {
        data: Array<{
            id: number;
            device_ref: string;
            device_name: string;
            account_type: string;
            account_name: string | null;
            browser_family: string | null;
            os_family: string | null;
            source_ip: string | null;
            trust_status: string;
            trust_expires_at: string | null;
        }>;
        total: number;
    };
    sessions: Array<{
        session_ref: string;
        raw_id_hash: string;
        user_id: number | null;
        ip_address: string | null;
        user_agent: string;
        last_activity: string;
    }>;
    terminals: Array<{
        id: number;
        terminal_ref: string;
        terminal_name: string;
        category: string;
        approval_status: string;
        trust_expires_at: string | null;
    }>;
    businessPolicies: Array<{
        id: number;
        business_id: number;
        business_name: string | null;
        policy_mode: string;
        max_devices: number;
        trust_duration_days: number;
        concurrent_sessions: number;
    }>;
    businesses: Array<{ id: number; name: string }>;
    analytics: {
        trustDistribution: Array<{ name: string; value: number; color: string }>;
        browserDistribution: Array<{ name: string; count: number }>;
    };
}

export default function DeviceSecurity({
    admin,
    settings,
    kpis,
    devices,
    sessions,
    terminals,
    businessPolicies,
    businesses,
    analytics,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'devices' | 'sessions' | 'terminals' | 'policies' | 'simulator' | 'settings'>('overview');
    const [simInput, setSimInput] = useState({ account_type: 'user', trust_status: 'unrecognized' });
    const [simLoading, setSimLoading] = useState(false);
    const [simResult, setSimResult] = useState<{
        decision: string;
        required_verification: string;
        explanation: string;
    } | null>(null);

    const terminalForm = useForm({
        terminal_name: '',
        business_id: businesses[0]?.id ? String(businesses[0].id) : '',
        category: 'desktop_pos',
    });

    const policyForm = useForm({
        business_id: businesses[0]?.id ? String(businesses[0].id) : '',
        policy_mode: 'any_verified',
        max_devices: 5,
        trust_duration_days: 30,
        concurrent_sessions: 3,
    });

    const settingsForm = useForm({
        global_mode: settings.global_mode,
        trust_duration_days: settings.trust_duration_days,
        max_devices_per_account: settings.max_devices_per_account,
        pending_approval_ttl_minutes: settings.pending_approval_ttl_minutes,
        idle_session_timeout_minutes: settings.idle_session_timeout_minutes,
        concurrent_session_limit: settings.concurrent_session_limit,
    });

    const runSimulation = async (e: FormEvent) => {
        e.preventDefault();
        setSimLoading(true);
        try {
            const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const res = await fetch('/admin/security/devices/simulate', {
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
        { title: 'Trusted Devices', value: kpis.trusted_devices, gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)', icon: CheckCircle2 },
        { title: 'Active Sessions', value: kpis.active_sessions, gradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 100%)', icon: Activity },
        { title: 'Pending Approvals', value: kpis.pending_approvals, gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 100%)', icon: Clock3 },
        { title: 'Restricted Devices', value: kpis.restricted_devices, gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)', icon: ShieldOff },
        { title: 'Unrecognized Devices', value: kpis.unrecognized_devices, gradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 100%)', icon: Smartphone },
        { title: 'Device Incidents', value: kpis.device_incidents, gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)', icon: ShieldAlert },
    ];

    return (
        <PlatformLayout admin={admin} title="Device & Session Security">
            <Head title="Device & Session Security" />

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
                                <Laptop className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    DEVICE & SESSION SECURITY · {settings.global_mode.replaceAll('_', ' ').toUpperCase()}
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">Trusted Device & Session Protection</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    Browser recognition, device approval, remote session revocation & POS terminal registry.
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
                        { key: 'overview', label: 'Device Overview' },
                        { key: 'devices', label: `Devices & Approvals (${devices.total})` },
                        { key: 'sessions', label: `Active Sessions (${sessions.length})` },
                        { key: 'terminals', label: `POS Terminals (${terminals.length})` },
                        { key: 'policies', label: `Business Policies (${businessPolicies.length})` },
                        { key: 'simulator', label: 'Policy Simulator' },
                        { key: 'settings', label: 'Device Settings' },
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
                            <h2 className="mb-3 text-base font-semibold">Device Trust Status Distribution</h2>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={
                                                analytics.trustDistribution.some((d) => d.value > 0)
                                                    ? analytics.trustDistribution.filter((d) => d.value > 0)
                                                    : [{ name: 'No Devices', value: 1, color: '#334155' }]
                                            }
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius="62%"
                                            outerRadius="86%"
                                        >
                                            {(analytics.trustDistribution.some((d) => d.value > 0)
                                                ? analytics.trustDistribution.filter((d) => d.value > 0)
                                                : [{ name: 'No Devices', value: 1, color: '#334155' }]
                                            ).map((d) => (
                                                <Cell key={d.name} fill={d.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-6">
                            <h2 className="mb-3 text-base font-semibold">Registered Browser Distribution</h2>
                            <div className="h-[240px] w-full">
                                {analytics.browserDistribution.length === 0 ? (
                                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                        No registered devices recorded yet.
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={analytics.browserDistribution}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                            <Tooltip />
                                            <Bar dataKey="count" fill="#6366F1" radius={[6, 6, 0, 0]} maxBarSize={36} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* DEVICES */}
                {tab === 'devices' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Devices & Pending Approvals ({devices.total})</h2>
                        {devices.data.length === 0 ? (
                            <p className="py-8 text-center text-xs text-muted-foreground">No devices registered yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {devices.data.map((d) => (
                                    <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                        <div>
                                            <div className="font-semibold">{d.device_name} ({d.device_ref})</div>
                                            <div className="text-muted-foreground">
                                                {d.account_name ?? d.account_type} · {d.browser_family ?? 'Browser'} · {d.source_ip ?? '—'}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline" className="capitalize">{d.trust_status.replaceAll('_', ' ')}</Badge>
                                            {d.trust_status !== 'trusted' && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() => router.post(`/admin/security/devices/${d.id}/approve`)}
                                                >
                                                    Approve
                                                </Button>
                                            )}
                                            {d.trust_status === 'trusted' && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() =>
                                                        router.post(`/admin/security/devices/${d.id}/revoke`, {
                                                            reason: 'Administrator revoked device trust',
                                                        })
                                                    }
                                                >
                                                    Revoke
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* SESSIONS */}
                {tab === 'sessions' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Active Authenticated Sessions ({sessions.length})</h2>
                        {sessions.length === 0 ? (
                            <p className="py-8 text-center text-xs text-muted-foreground">No database sessions recorded.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {sessions.map((s) => (
                                    <div key={s.session_ref} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                        <div>
                                            <div className="font-mono font-semibold">{s.session_ref} · {s.ip_address ?? '—'}</div>
                                            <div className="text-muted-foreground">{s.user_agent} · Last: {s.last_activity}</div>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="destructive"
                                            onClick={() =>
                                                router.post('/admin/security/devices/sessions/revoke', {
                                                    raw_id_hash: s.raw_id_hash,
                                                })
                                            }
                                        >
                                            Revoke Session
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* POS TERMINALS */}
                {tab === 'terminals' && (
                    <div className="space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                terminalForm.post('/admin/security/devices/terminals', {
                                    preserveScroll: true,
                                    onSuccess: () => terminalForm.reset('terminal_name'),
                                });
                            }}
                            className="space-y-4 rounded-2xl border bg-card p-5"
                        >
                            <h2 className="text-base font-semibold">Register POS Terminal</h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <Input
                                    required
                                    placeholder="Terminal Name (e.g. Counter 1 POS)"
                                    value={terminalForm.data.terminal_name}
                                    onChange={(e) => terminalForm.setData('terminal_name', e.target.value)}
                                />
                                <SearchableSelect
                                    value={terminalForm.data.category}
                                    onValueChange={(v) => terminalForm.setData('category', v)}
                                    options={[
                                        { value: 'desktop_pos', label: 'Desktop POS Terminal' },
                                        { value: 'shared_workstation', label: 'Shared Cashier Workstation' },
                                        { value: 'tablet', label: 'Tablet' },
                                        { value: 'laptop', label: 'Laptop' },
                                    ]}
                                />
                                <Button type="submit" disabled={terminalForm.processing}>
                                    <Plus className="mr-1.5 h-4 w-4" />
                                    Register Terminal
                                </Button>
                            </div>
                        </form>

                        <div className="rounded-2xl border bg-card p-5">
                            {terminals.length === 0 ? (
                                <p className="py-8 text-center text-xs text-muted-foreground">No POS terminals registered yet.</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {terminals.map((t) => (
                                        <div key={t.id} className="flex items-center justify-between rounded-xl border p-3.5 text-xs">
                                            <div className="flex items-center gap-2.5">
                                                <Monitor className="h-4 w-4 text-indigo-500" />
                                                <div>
                                                    <div className="font-semibold">{t.terminal_name} ({t.terminal_ref})</div>
                                                    <div className="text-muted-foreground capitalize">{t.category.replaceAll('_', ' ')}</div>
                                                </div>
                                            </div>
                                            <Badge variant="outline" className="capitalize">{t.approval_status}</Badge>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* BUSINESS POLICIES */}
                {tab === 'policies' && (
                    <div className="space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                policyForm.post('/admin/security/devices/business-policies', { preserveScroll: true });
                            }}
                            className="space-y-4 rounded-2xl border bg-card p-5"
                        >
                            <h2 className="text-base font-semibold">Configure Business Device Policy</h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <SearchableSelect
                                    value={policyForm.data.business_id}
                                    onValueChange={(v) => policyForm.setData('business_id', v)}
                                    options={businesses.map((b) => ({ value: String(b.id), label: b.name }))}
                                    placeholder="Select Business"
                                />
                                <SearchableSelect
                                    value={policyForm.data.policy_mode}
                                    onValueChange={(v) => policyForm.setData('policy_mode', v)}
                                    options={[
                                        { value: 'any_verified', label: 'Any Verified Device' },
                                        { value: 'additional_verification', label: 'Additional Verification' },
                                        { value: 'admin_approval', label: 'Admin Approval Required' },
                                        { value: 'approved_only', label: 'Approved Devices Only' },
                                    ]}
                                />
                                <Button type="submit" disabled={policyForm.processing}>
                                    Save Business Policy
                                </Button>
                            </div>
                        </form>

                        <div className="rounded-2xl border bg-card p-5">
                            {businessPolicies.length === 0 ? (
                                <p className="py-8 text-center text-xs text-muted-foreground">No business-specific policies configured.</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {businessPolicies.map((p) => (
                                        <div key={p.id} className="flex items-center justify-between rounded-xl border p-3.5 text-xs">
                                            <div className="font-semibold">{p.business_name ?? `Business #${p.business_id}`}</div>
                                            <Badge variant="outline" className="capitalize">{p.policy_mode.replaceAll('_', ' ')}</Badge>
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
                            <h2 className="text-lg font-semibold">Device Policy Simulator</h2>
                            <p className="text-xs text-muted-foreground">
                                Synthetic simulation. Never creates genuine devices, sessions, or restrictions.
                            </p>
                        </div>
                        <form onSubmit={runSimulation} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <SearchableSelect
                                value={simInput.account_type}
                                onValueChange={(v) => setSimInput((p) => ({ ...p, account_type: v }))}
                                options={[
                                    { value: 'user', label: 'Business User' },
                                    { value: 'cashier', label: 'POS Cashier' },
                                    { value: 'platform_admin', label: 'Platform Admin' },
                                ]}
                            />
                            <SearchableSelect
                                value={simInput.trust_status}
                                onValueChange={(v) => setSimInput((p) => ({ ...p, trust_status: v }))}
                                options={[
                                    { value: 'unrecognized', label: 'Unrecognized Device' },
                                    { value: 'trusted', label: 'Trusted Device' },
                                    { value: 'expired', label: 'Expired Trust' },
                                    { value: 'revoked', label: 'Revoked Device' },
                                ]}
                            />
                            <Button type="submit" disabled={simLoading}>
                                {simLoading ? 'Simulating...' : 'Run Simulation'}
                            </Button>
                        </form>
                        {simResult && (
                            <div className="rounded-xl border bg-muted/30 p-4 text-xs space-y-1">
                                <div className="text-sm font-semibold">{simResult.decision}</div>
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
                            settingsForm.put('/admin/security/devices/settings', { preserveScroll: true });
                        }}
                        className="space-y-4 rounded-2xl border bg-card p-6"
                    >
                        <h2 className="text-lg font-semibold">Global Device Security Settings</h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label>Global Mode</Label>
                                <SearchableSelect
                                    value={settingsForm.data.global_mode}
                                    onValueChange={(v) => settingsForm.setData('global_mode', v)}
                                    options={[
                                        { value: 'recognition_only', label: 'Recognition Only (Default)' },
                                        { value: 'additional_verification', label: 'Additional Verification' },
                                        { value: 'admin_approval_required', label: 'Admin Approval Required' },
                                        { value: 'approved_only', label: 'Approved Devices Only' },
                                    ]}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Trust Duration (days)</Label>
                                <Input
                                    type="number"
                                    value={settingsForm.data.trust_duration_days}
                                    onChange={(e) => settingsForm.setData('trust_duration_days', Number(e.target.value))}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Max Devices Per Account</Label>
                                <Input
                                    type="number"
                                    value={settingsForm.data.max_devices_per_account}
                                    onChange={(e) => settingsForm.setData('max_devices_per_account', Number(e.target.value))}
                                />
                            </div>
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
