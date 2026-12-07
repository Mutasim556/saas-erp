import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Bug,
    CheckCircle2,
    Download,
    Package,
    Play,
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
        monitored_dependencies: number;
        critical_vulnerabilities: number;
        high_vulnerabilities: number;
        open_findings: number;
        verified_remediations: number;
        scan_coverage: string;
    };
    releaseGate: {
        status: string;
        reason: string;
    };
    inventory: Array<{
        name: string;
        ecosystem: string;
        version: string;
        scope: string;
        license: string;
    }>;
    totalDependencies: number;
    scans: Array<{
        id: number;
        scan_ref: string;
        scanner_type: string;
        status: string;
        packages_evaluated: number;
        findings_count: number;
        duration_ms: number;
        completed_at: string;
    }>;
    findings: Array<{
        id: number;
        finding_ref: string;
        ecosystem: string;
        package_name: string;
        affected_version: string | null;
        advisory_id: string | null;
        title: string;
        severity: string;
        status: string;
    }>;
    analytics: {
        severityDistribution: Array<{ name: string; value: number; color: string }>;
        ecosystemCounts: Array<{ name: string; count: number }>;
    };
}

export default function Vulnerabilities({
    admin,
    kpis,
    releaseGate,
    inventory,
    totalDependencies,
    scans,
    findings,
    analytics,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'inventory' | 'findings' | 'scans'>('overview');

    const kpiCards = [
        { title: 'Monitored Dependencies', value: String(kpis.monitored_dependencies), gradient: 'linear-gradient(135deg, #172554 0%, #1D4ED8 100%)', icon: Package },
        { title: 'Critical Vulnerabilities', value: String(kpis.critical_vulnerabilities), gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)', icon: ShieldAlert },
        { title: 'High-Risk Vulnerabilities', value: String(kpis.high_vulnerabilities), gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 100%)', icon: AlertTriangle },
        { title: 'Open Security Findings', value: String(kpis.open_findings), gradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 100%)', icon: Bug },
        { title: 'Verified Remediations', value: String(kpis.verified_remediations), gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)', icon: CheckCircle2 },
        { title: 'Scan Coverage', value: kpis.scan_coverage, gradient: 'linear-gradient(135deg, #164E63 0%, #0891B2 100%)', icon: ShieldCheck },
    ];

    return (
        <PlatformLayout admin={admin} title="Vulnerability Management">
            <Head title="Vulnerability & Dependency Security" />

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
                                <Bug className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    VULNERABILITY & SUPPLY CHAIN
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">Vulnerability & Dependency Security</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    Composer & npm auditing, SBOM generation, and release security gates.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                asChild
                                className="border-0 bg-white/15 text-white hover:bg-white/25"
                            >
                                <a href="/admin/security/vulnerabilities/sbom/download">
                                    <Download className="mr-1.5 h-4 w-4" />
                                    Download SBOM
                                </a>
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => router.post('/admin/security/vulnerabilities/scans', { scanner_type: 'full' })}
                                className="bg-white font-semibold text-indigo-950 hover:bg-white/90"
                            >
                                <Play className="mr-1.5 h-4 w-4" />
                                Run Security Scan
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Release Gate Banner */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-5 py-3 text-xs">
                    <div className="flex items-center gap-2">
                        <Badge
                            variant="outline"
                            className={
                                releaseGate.status === 'Passed'
                                    ? 'bg-emerald-500/15 text-emerald-600'
                                    : releaseGate.status === 'Blocked'
                                      ? 'bg-rose-500/15 text-rose-600'
                                      : 'text-amber-600'
                            }
                        >
                            Release Gate: {releaseGate.status}
                        </Badge>
                        <span className="text-muted-foreground">{releaseGate.reason}</span>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {[
                        { key: 'overview', label: 'Vulnerability Overview' },
                        { key: 'inventory', label: `Dependency Inventory (${totalDependencies})` },
                        { key: 'findings', label: `Security Findings (${findings.length})` },
                        { key: 'scans', label: `Scan History (${scans.length})` },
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
                        <div className="col-span-12 rounded-2xl border bg-card p-5 lg:col-span-6">
                            <h2 className="mb-3 text-base font-semibold">Findings by Severity</h2>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={
                                                analytics.severityDistribution.some((d) => d.value > 0)
                                                    ? analytics.severityDistribution.filter((d) => d.value > 0)
                                                    : [{ name: 'No Findings', value: 1, color: '#334155' }]
                                            }
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius="62%"
                                            outerRadius="86%"
                                        >
                                            {(analytics.severityDistribution.some((d) => d.value > 0)
                                                ? analytics.severityDistribution.filter((d) => d.value > 0)
                                                : [{ name: 'No Findings', value: 1, color: '#334155' }]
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
                            <h2 className="mb-3 text-base font-semibold">Dependency Ecosystem Distribution</h2>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.ecosystemCounts}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="count" name="Packages" fill="#6366F1" radius={[6, 6, 0, 0]} maxBarSize={42} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* INVENTORY */}
                {tab === 'inventory' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Dependency Inventory (showing {inventory.length} of {totalDependencies})</h2>
                        <div className="space-y-2">
                            {inventory.map((pkg, idx) => (
                                <div key={`${pkg.ecosystem}-${pkg.name}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs">
                                    <div>
                                        <div className="font-mono font-semibold">{pkg.name}</div>
                                        <div className="text-muted-foreground">Version: {pkg.version} · {pkg.scope}</div>
                                    </div>
                                    <Badge variant="outline" className="uppercase">{pkg.ecosystem}</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* FINDINGS */}
                {tab === 'findings' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Security Findings ({findings.length})</h2>
                        {findings.length === 0 ? (
                            <p className="py-8 text-center text-xs text-muted-foreground">No vulnerability findings recorded.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {findings.map((f) => (
                                    <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                        <div>
                                            <div className="font-mono font-semibold">{f.finding_ref} · {f.package_name}</div>
                                            <div className="text-muted-foreground">{f.title} ({f.advisory_id})</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline" className="capitalize">{f.severity}</Badge>
                                            <Badge variant="secondary" className="capitalize">{f.status.replaceAll('_', ' ')}</Badge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* SCANS */}
                {tab === 'scans' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Scan History ({scans.length})</h2>
                        {scans.length === 0 ? (
                            <p className="py-8 text-center text-xs text-muted-foreground">No security scans executed yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {scans.map((s) => (
                                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                        <div>
                                            <div className="font-mono font-semibold">{s.scan_ref} ({s.scanner_type})</div>
                                            <div className="text-muted-foreground">
                                                Packages: {s.packages_evaluated} · Findings: {s.findings_count} · {s.duration_ms}ms
                                            </div>
                                        </div>
                                        <Badge variant="outline" className="capitalize">{s.status.replaceAll('_', ' ')}</Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </PlatformLayout>
    );
}
