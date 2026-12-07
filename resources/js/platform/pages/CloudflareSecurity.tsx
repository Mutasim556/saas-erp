import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    CheckCircle2,
    Cloud,
    Globe2,
    KeyRound,
    Lock,
    Plus,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

interface Props {
    admin: any;
    connection: {
        id: number | null;
        environment: 'local' | 'staging' | 'production';
        account_id: string | null;
        zone_id: string | null;
        domain_name: string | null;
        has_token: boolean;
        plan_name: string;
        custom_rules_quota: number;
        rate_limit_quota: number;
        status: string;
        proxy_verified: boolean;
        ssl_mode: string;
        monitoring_only: boolean;
        last_synced_at: string | null;
        last_error: string | null;
    };
    kpis: {
        connection_status: string;
        protected_domains: number;
        observed_denials: number;
        active_custom_rules: number;
        custom_rules_quota: number;
        rate_limit_quota: number;
        managed_waf_status: string;
        sync_status: string;
    };
    rules: Array<{
        id: number;
        source: string;
        name: string;
        description: string | null;
        expression: string;
        action: string;
        priority: number;
        is_enabled: boolean;
        is_draft: boolean;
        sync_status: string;
    }>;
    events: Array<{
        id: number;
        cf_event_ref: string;
        source_ip: string | null;
        country_code: string | null;
        request_path: string | null;
        http_method: string | null;
        security_action: string;
        occurred_at: string | null;
    }>;
    syncLogs: Array<{
        id: number;
        sync_type: string;
        status: string;
        imported_count: number;
        error_message: string | null;
        created_at: string;
    }>;
    analytics: {
        eventTrend: Array<{ date: string; count: number }>;
    };
    recommendedDrafts: Array<{
        name: string;
        description: string;
        expression: string;
        action: string;
    }>;
}

export default function CloudflareSecurity({
    admin,
    connection,
    kpis,
    rules,
    events,
    syncLogs,
    analytics,
    recommendedDrafts,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'setup' | 'rules' | 'events' | 'ssl'>('overview');

    const connForm = useForm({
        environment: connection.environment ?? 'local',
        account_id: connection.account_id ?? '',
        zone_id: connection.zone_id ?? '',
        domain_name: connection.domain_name ?? '',
        api_token: '',
        ssl_mode: connection.ssl_mode ?? 'full_strict',
        monitoring_only: connection.monitoring_only ?? true,
        verify_remote: false as boolean,
    });

    const ruleForm = useForm({
        name: '',
        description: '',
        expression: '',
        action: 'block',
        publish_now: false as boolean,
    });

    const saveConnection = (e: FormEvent) => {
        e.preventDefault();
        connForm.post('/admin/security/cloudflare/connection', { preserveScroll: true });
    };

    const saveRule = (e: FormEvent) => {
        e.preventDefault();
        ruleForm.post('/admin/security/cloudflare/rules', {
            preserveScroll: true,
            onSuccess: () => ruleForm.reset(),
        });
    };

    const kpiCards = [
        {
            title: 'Connection Status',
            value: connection.status === 'not_configured' ? 'Not Connected' : kpis.connection_status,
            desc: connection.environment === 'local' ? 'Local Development' : connection.environment,
            gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)',
            icon: Cloud,
        },
        {
            title: 'Protected Domains',
            value: String(kpis.protected_domains),
            desc: connection.domain_name || 'No domain configured',
            gradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 100%)',
            icon: Globe2,
        },
        {
            title: 'Observed Denials',
            value: String(kpis.observed_denials),
            desc: 'Sampled Free plan events',
            gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)',
            icon: ShieldAlert,
        },
        {
            title: 'Active Custom Rules',
            value: `${kpis.active_custom_rules} / ${kpis.custom_rules_quota}`,
            desc: 'Free plan WAF quota',
            gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 100%)',
            icon: ShieldCheck,
        },
        {
            title: 'Managed WAF Status',
            value: kpis.managed_waf_status,
            desc: 'Cloudflare Free Managed',
            gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)',
            icon: CheckCircle2,
        },
        {
            title: 'Sync Status',
            value: kpis.sync_status,
            desc: connection.last_synced_at ?? 'Never synced',
            gradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 100%)',
            icon: Activity,
        },
    ];

    return (
        <PlatformLayout admin={admin} title="Cloudflare Firewall">
            <Head title="Cloudflare Firewall Integration" />

            <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 sm:p-6">
                {/* Gradient Header */}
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
                                <Cloud className="h-6 w-6 text-[#F6821F]" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    CLOUDFLARE EDGE PROTECTION
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">Cloudflare Firewall Integration</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    External WAF, Free-plan rule quotas, trusted proxy readiness & sampled event sync.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => router.post('/admin/security/cloudflare/sync', {}, { preserveScroll: true })}
                                className="border-0 bg-white/15 text-white hover:bg-white/25"
                            >
                                <RefreshCw className="mr-1.5 h-4 w-4" />
                                Sync Now
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => setTab('setup')}
                                className="bg-white font-semibold text-indigo-950 hover:bg-white/90"
                            >
                                <KeyRound className="mr-1.5 h-4 w-4" />
                                Connection Setup
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Local Development Honest Banner */}
                {connection.status === 'not_configured' && (
                    <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <div>
                            <div className="font-semibold text-amber-600 dark:text-amber-300">
                                Not Connected — Local Development
                            </div>
                            <p className="mt-0.5 text-muted-foreground">
                                Cloudflare does not protect localhost (127.0.0.1:8000). Laravel SEC001–SEC007 middleware remains active. Configure a scoped API token and domain in Connection Setup for staging or production.
                            </p>
                        </div>
                    </div>
                )}

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {[
                        { key: 'overview', label: 'Cloudflare Overview' },
                        { key: 'setup', label: 'Connection Setup' },
                        { key: 'rules', label: `Custom Firewall Rules (${rules.length})` },
                        { key: 'events', label: `Security Events & Sync (${events.length})` },
                        { key: 'ssl', label: 'SSL/TLS & Origin' },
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
                                className="flex min-h-[116px] flex-col justify-between rounded-[14px] p-4 text-white shadow-sm"
                                style={{ background: card.gradient }}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[12px] font-medium text-white/90">{card.title}</span>
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                                        <Icon className="h-4 w-4 text-white" />
                                    </span>
                                </div>
                                <div>
                                    <div className="truncate text-lg font-bold">{card.value}</div>
                                    <div className="truncate text-[11px] text-white/80">{card.desc}</div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* OVERVIEW TAB */}
                {tab === 'overview' && (
                    <div className="grid grid-cols-12 gap-4">
                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-8">
                            <h2 className="text-base font-semibold">External Security Event Trend</h2>
                            <p className="mb-4 text-xs text-muted-foreground">
                                Sampled Cloudflare Free plan events (normal allowed traffic is never imported)
                            </p>
                            <div className="h-[260px] w-full">
                                {analytics.eventTrend.length === 0 ? (
                                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                        No external Cloudflare security events imported yet.
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={analytics.eventTrend}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                            <Tooltip />
                                            <Bar dataKey="count" name="Events" fill="#F6821F" radius={[6, 6, 0, 0]} maxBarSize={32} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>

                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-4">
                            <h2 className="text-base font-semibold">Free Plan Capabilities</h2>
                            <p className="mb-3 text-xs text-muted-foreground">Detected plan: {connection.plan_name}</p>
                            <div className="space-y-2.5 text-xs">
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span>Custom WAF Rules</span>
                                    <span className="font-semibold">{kpis.active_custom_rules} / {kpis.custom_rules_quota}</span>
                                </div>
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span>Rate Limiting Rules</span>
                                    <span className="font-semibold">0 / {kpis.rate_limit_quota}</span>
                                </div>
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span>Security Events</span>
                                    <span className="font-semibold">Sampled (Free)</span>
                                </div>
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span>Laravel SEC001–SEC007</span>
                                    <Badge variant="outline" className="bg-emerald-500/15 text-emerald-600">Active</Badge>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* SETUP TAB */}
                {tab === 'setup' && (
                    <form onSubmit={saveConnection} className="space-y-5 rounded-2xl border bg-card p-6">
                        <div>
                            <h2 className="text-lg font-semibold">Cloudflare Connection & Scoped API Token</h2>
                            <p className="text-xs text-muted-foreground">
                                API tokens are encrypted at rest and never returned to the browser.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Environment</Label>
                                <SearchableSelect
                                    value={connForm.data.environment}
                                    onValueChange={(v) => connForm.setData('environment', v as any)}
                                    options={[
                                        { value: 'local', label: 'Local Development' },
                                        { value: 'staging', label: 'Staging' },
                                        { value: 'production', label: 'Production' },
                                    ]}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Authorized Domain</Label>
                                <Input
                                    value={connForm.data.domain_name}
                                    onChange={(e) => connForm.setData('domain_name', e.target.value)}
                                    placeholder="erp.yourdomain.com"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Account ID</Label>
                                <Input
                                    value={connForm.data.account_id}
                                    onChange={(e) => connForm.setData('account_id', e.target.value)}
                                    placeholder="Cloudflare Account ID"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Zone ID</Label>
                                <Input
                                    value={connForm.data.zone_id}
                                    onChange={(e) => connForm.setData('zone_id', e.target.value)}
                                    placeholder="Cloudflare Zone ID"
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Scoped API Token {connection.has_token ? '(Saved — enter new token to replace)' : ''}</Label>
                                <Input
                                    type="password"
                                    value={connForm.data.api_token}
                                    onChange={(e) => connForm.setData('api_token', e.target.value)}
                                    placeholder={connection.has_token ? '••••••••••••••••••••••••' : 'Paste scoped Cloudflare API token'}
                                />
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                            <div className="flex items-center gap-4 text-xs">
                                <label className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={connForm.data.monitoring_only}
                                        onChange={(e) => connForm.setData('monitoring_only', e.target.checked)}
                                    />
                                    Monitoring-only mode
                                </label>
                                <label className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={connForm.data.verify_remote}
                                        onChange={(e) => connForm.setData('verify_remote', e.target.checked)}
                                    />
                                    Verify token with Cloudflare API
                                </label>
                            </div>
                            <div className="flex gap-2">
                                {connection.has_token && (
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        onClick={() => router.delete('/admin/security/cloudflare/token')}
                                    >
                                        Remove Token
                                    </Button>
                                )}
                                <Button type="submit" disabled={connForm.processing}>
                                    {connForm.processing ? 'Saving...' : 'Save Connection'}
                                </Button>
                            </div>
                        </div>
                    </form>
                )}

                {/* RULES TAB */}
                {tab === 'rules' && (
                    <div className="space-y-5">
                        <div className="rounded-2xl border bg-card p-5">
                            <h2 className="mb-3 text-base font-semibold">Recommended Free-Plan Drafts</h2>
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                {recommendedDrafts.map((d) => (
                                    <div key={d.name} className="flex flex-col justify-between rounded-xl border bg-muted/20 p-4 text-xs">
                                        <div>
                                            <div className="font-semibold">{d.name}</div>
                                            <div className="mt-1 text-muted-foreground">{d.description}</div>
                                            <code className="mt-2 block truncate rounded bg-muted p-1.5 text-[11px]">{d.expression}</code>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="mt-3 w-fit"
                                            onClick={() =>
                                                router.post('/admin/security/cloudflare/rules', {
                                                    ...d,
                                                    publish_now: false,
                                                })
                                            }
                                        >
                                            <Plus className="mr-1.5 h-3.5 w-3.5" />
                                            Save as Draft
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <form onSubmit={saveRule} className="space-y-4 rounded-2xl border bg-card p-5">
                            <h2 className="text-base font-semibold">Create Custom Rule Draft</h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <Input
                                    required
                                    placeholder="Rule Name"
                                    value={ruleForm.data.name}
                                    onChange={(e) => ruleForm.setData('name', e.target.value)}
                                />
                                <Input
                                    required
                                    placeholder='Expression e.g. (http.request.uri.path contains "/.env")'
                                    value={ruleForm.data.expression}
                                    onChange={(e) => ruleForm.setData('expression', e.target.value)}
                                />
                                <SearchableSelect
                                    value={ruleForm.data.action}
                                    onValueChange={(v) => ruleForm.setData('action', v)}
                                    options={[
                                        { value: 'block', label: 'Block' },
                                        { value: 'managed_challenge', label: 'Managed Challenge' },
                                        { value: 'js_challenge', label: 'JS Challenge' },
                                        { value: 'log', label: 'Log Only' },
                                    ]}
                                />
                            </div>
                            <Button type="submit" size="sm" disabled={ruleForm.processing}>
                                Save Rule Draft
                            </Button>
                        </form>

                        <div className="rounded-2xl border bg-card p-5">
                            <h2 className="mb-3 text-base font-semibold">Firewall Rules ({rules.length})</h2>
                            {rules.length === 0 ? (
                                <p className="py-6 text-center text-xs text-muted-foreground">No firewall rules or drafts yet.</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {rules.map((r) => (
                                        <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                            <div className="min-w-0 flex-1">
                                                <div className="font-semibold">{r.name}</div>
                                                <code className="text-[11px] text-muted-foreground">{r.expression}</code>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline" className="capitalize">{r.action}</Badge>
                                                <Badge variant={r.is_enabled ? 'default' : 'secondary'}>
                                                    {r.is_enabled ? 'Enabled' : 'Draft'}
                                                </Badge>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => router.post(`/admin/security/cloudflare/rules/${r.id}/toggle`)}
                                                >
                                                    {r.is_enabled ? 'Disable' : 'Enable'}
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="ghost"
                                                    onClick={() => router.delete(`/admin/security/cloudflare/rules/${r.id}`)}
                                                >
                                                    <Trash2 className="h-4 w-4 text-rose-500" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* EVENTS & SYNC TAB */}
                {tab === 'events' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Synchronization History ({syncLogs.length})</h2>
                        {syncLogs.length === 0 ? (
                            <p className="py-6 text-center text-xs text-muted-foreground">No synchronization runs recorded yet.</p>
                        ) : (
                            <div className="space-y-2">
                                {syncLogs.map((l) => (
                                    <div key={l.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                        <div>
                                            <span className="font-semibold capitalize">{l.sync_type} Sync</span>
                                            {l.error_message && <span className="ml-2 text-muted-foreground">{l.error_message}</span>}
                                        </div>
                                        <Badge variant="outline" className="capitalize">{l.status}</Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* SSL & ORIGIN TAB */}
                {tab === 'ssl' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border bg-card p-5 text-xs space-y-2">
                            <div className="flex items-center gap-2 text-base font-semibold">
                                <Lock className="h-4 w-4 text-emerald-500" />
                                SSL/TLS Protection
                            </div>
                            <p className="text-muted-foreground">
                                Current configured mode: <strong className="text-foreground">{connection.ssl_mode}</strong>. Recommended production mode is <strong>Full (strict)</strong> with a valid origin certificate.
                            </p>
                        </div>
                        <div className="rounded-2xl border bg-card p-5 text-xs space-y-2">
                            <div className="flex items-center gap-2 text-base font-semibold">
                                <ShieldCheck className="h-4 w-4 text-indigo-500" />
                                Origin Server Protection
                            </div>
                            <p className="text-muted-foreground">
                                Trusted proxy headers (`CF-Connecting-IP`, `CF-IPCountry`) are only trusted when requests arrive from verified Cloudflare IP ranges.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </PlatformLayout>
    );
}
