import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router } from '@inertiajs/react';
import {
    CheckCircle2,
    Database,
    FlaskConical,
    HardDrive,
    KeyRound,
    Lock,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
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
    kpis: {
        protected_businesses: number;
        verified_controls: number;
        unauthorized_attempts: number;
        security_findings: number;
        protected_fields: number;
        backup_readiness: string;
    };
    connectionHealth: {
        driver: string;
        version: string;
        connected: boolean;
        latency_ms: number;
        app_key_configured: boolean;
        strict_mode: boolean;
    };
    isolationMatrix: Array<{
        module: string;
        read: string;
        create: string;
        update: string;
        delete: string;
        export: string;
    }>;
    classificationRegistry: Array<{
        category: string;
        examples: string;
        protection: string;
    }>;
    analytics: {
        moduleCoverage: Array<{ module: string; controls: number }>;
    };
}

export default function DatabaseSecurity({
    admin,
    kpis,
    connectionHealth,
    isolationMatrix,
    classificationRegistry,
    analytics,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'matrix' | 'classification' | 'simulator'>('overview');
    const [simInput, setSimInput] = useState({ scenario: 'cross_tenant', operation: 'read' });
    const [simLoading, setSimLoading] = useState(false);
    const [simResult, setSimResult] = useState<{
        decision: string;
        boundary: string;
        explanation: string;
    } | null>(null);

    const runSimulation = async (e: FormEvent) => {
        e.preventDefault();
        setSimLoading(true);
        try {
            const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const res = await fetch('/admin/security/database/simulate', {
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
        { title: 'Protected Businesses', value: String(kpis.protected_businesses), gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)', icon: ShieldCheck },
        { title: 'Verified Tenant Controls', value: String(kpis.verified_controls), gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)', icon: CheckCircle2 },
        { title: 'Unauthorized Attempts', value: String(kpis.unauthorized_attempts), gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)', icon: ShieldAlert },
        { title: 'Security Findings', value: String(kpis.security_findings), gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 100%)', icon: Database },
        { title: 'Protected Field Groups', value: String(kpis.protected_fields), gradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 100%)', icon: Lock },
        { title: 'Backup Readiness', value: kpis.backup_readiness, gradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 100%)', icon: HardDrive },
    ];

    return (
        <PlatformLayout admin={admin} title="Database & Tenant Security">
            <Head title="Database & Tenant Security" />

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
                                <Database className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    DATA & TENANT PROTECTION
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">Database & Tenant Security</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    Multi-tenant data isolation, IDOR/BOLA prevention, encryption readiness & backup security.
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
                                Isolation Simulator
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {[
                        { key: 'overview', label: 'Security Overview' },
                        { key: 'matrix', label: 'Tenant Isolation Matrix' },
                        { key: 'classification', label: 'Sensitive Data Classification' },
                        { key: 'simulator', label: 'Isolation Simulator' },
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
                                <div className="truncate text-xl font-bold">{card.value}</div>
                            </div>
                        );
                    })}
                </div>

                {/* OVERVIEW */}
                {tab === 'overview' && (
                    <div className="grid grid-cols-12 gap-4">
                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-5">
                            <h2 className="mb-3 text-base font-semibold">Database Connection Health</h2>
                            <div className="space-y-2.5 text-xs">
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span>Driver & Version</span>
                                    <span className="font-mono font-semibold">{connectionHealth.driver} · {connectionHealth.version}</span>
                                </div>
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span>Connection Status</span>
                                    <Badge variant="outline" className="bg-emerald-500/15 text-emerald-600">
                                        {connectionHealth.connected ? `Connected (${connectionHealth.latency_ms}ms)` : 'Disconnected'}
                                    </Badge>
                                </div>
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span className="flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5" /> APP_KEY Encryption</span>
                                    <Badge variant="outline">{connectionHealth.app_key_configured ? 'Configured' : 'Missing'}</Badge>
                                </div>
                                <div className="flex justify-between rounded-xl border bg-muted/20 p-3">
                                    <span>MySQL Strict Mode</span>
                                    <Badge variant="outline">{connectionHealth.strict_mode ? 'Enabled' : 'Disabled'}</Badge>
                                </div>
                            </div>
                        </div>

                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-7">
                            <h2 className="mb-3 text-base font-semibold">Module Isolation Coverage</h2>
                            <div className="h-[230px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.moduleCoverage}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                        <XAxis dataKey="module" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="controls" name="Verified Controls" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* MATRIX */}
                {tab === 'matrix' && (
                    <div className="overflow-x-auto rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Tenant Isolation Verification Matrix</h2>
                        <table className="w-full text-left text-xs">
                            <thead className="border-b bg-muted/40 text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">Module / Resource</th>
                                    <th className="px-4 py-3 font-semibold">Read</th>
                                    <th className="px-4 py-3 font-semibold">Create</th>
                                    <th className="px-4 py-3 font-semibold">Update</th>
                                    <th className="px-4 py-3 font-semibold">Delete</th>
                                    <th className="px-4 py-3 font-semibold">Export</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {isolationMatrix.map((row) => (
                                    <tr key={row.module}>
                                        <td className="px-4 py-3 font-semibold">{row.module}</td>
                                        {[row.read, row.create, row.update, row.delete, row.export].map((val, i) => (
                                            <td key={i} className="px-4 py-3">
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        val === 'Verified'
                                                            ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                                                            : 'text-muted-foreground'
                                                    }
                                                >
                                                    {val}
                                                </Badge>
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* CLASSIFICATION */}
                {tab === 'classification' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-2.5">
                        <h2 className="mb-3 text-base font-semibold">Sensitive Data Classification Registry</h2>
                        {classificationRegistry.map((c) => (
                            <div key={c.category} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                <div>
                                    <div className="font-semibold">{c.category}</div>
                                    <div className="text-muted-foreground">{c.examples}</div>
                                </div>
                                <Badge variant="outline">{c.protection}</Badge>
                            </div>
                        ))}
                    </div>
                )}

                {/* SIMULATOR */}
                {tab === 'simulator' && (
                    <div className="space-y-4 rounded-2xl border bg-card p-6">
                        <div>
                            <h2 className="text-lg font-semibold">Tenant Isolation & Access Simulator</h2>
                            <p className="text-xs text-muted-foreground">
                                Synthetic authorization simulation. Never accesses genuine tenant records or creates real incidents.
                            </p>
                        </div>
                        <form onSubmit={runSimulation} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <SearchableSelect
                                value={simInput.scenario}
                                onValueChange={(v) => setSimInput((p) => ({ ...p, scenario: v }))}
                                options={[
                                    { value: 'cross_tenant', label: 'Cross-Tenant Access (Business A → B)' },
                                    { value: 'revoked_membership', label: 'Revoked Membership Access' },
                                    { value: 'missing_context', label: 'Missing Tenant Context' },
                                    { value: 'same_business_authorized', label: 'Same-Business Authorized' },
                                ]}
                            />
                            <SearchableSelect
                                value={simInput.operation}
                                onValueChange={(v) => setSimInput((p) => ({ ...p, operation: v }))}
                                options={[
                                    { value: 'read', label: 'Read' },
                                    { value: 'create', label: 'Create' },
                                    { value: 'update', label: 'Update' },
                                    { value: 'delete', label: 'Delete' },
                                    { value: 'export', label: 'Export' },
                                ]}
                            />
                            <Button type="submit" disabled={simLoading}>
                                {simLoading ? 'Simulating...' : 'Run Simulation'}
                            </Button>
                        </form>
                        {simResult && (
                            <div className="rounded-xl border bg-muted/30 p-4 text-xs space-y-1">
                                <div className="text-sm font-semibold">{simResult.decision}</div>
                                <div className="text-indigo-500 font-medium">Boundary: {simResult.boundary}</div>
                                <div className="text-muted-foreground">{simResult.explanation}</div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </PlatformLayout>
    );
}
