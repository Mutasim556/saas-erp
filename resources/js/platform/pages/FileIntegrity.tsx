import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Clock3,
    FileCheck2,
    FileCode2,
    FilePlus2,
    FileWarning,
    FileX2,
    Play,
    Plus,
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
    settings: {
        operating_mode: string;
        critical_scan_interval_minutes: number;
        standard_scan_interval_minutes: number;
        auto_baseline_accept: boolean;
        exclusions: string[];
    };
    kpis: {
        monitored_files: number;
        integrity_verified: number;
        modified_files: number;
        unexpected_files: number;
        deleted_files: number;
        pending_review: number;
    };
    activeBaseline: {
        version_ref: string;
        environment: string;
        file_count: number;
        manifest_hash: string;
        published_at: string;
    } | null;
    baselines: Array<{
        id: number;
        version_ref: string;
        environment: string;
        file_count: number;
        manifest_hash: string;
        is_active: boolean;
        published_at: string;
    }>;
    scans: Array<{
        id: number;
        scan_ref: string;
        scan_type: string;
        status: string;
        files_scanned: number;
        verified_count: number;
        modified_count: number;
        deleted_count: number;
        duration_ms: number;
        completed_at: string;
    }>;
    findings: {
        data: Array<{
            id: number;
            finding_ref: string;
            relative_path: string;
            file_category: string;
            change_type: string;
            severity: string;
            detection_count: number;
            status: string;
            last_detected_at: string;
        }>;
        total: number;
    };
    inventory: Array<{
        relative_path: string;
        category: string;
        sha256: string;
        size: number;
    }>;
    analytics: {
        integrityDistribution: Array<{ name: string; value: number; color: string }>;
        scanDurations: Array<{ scan: string; ms: number }>;
    };
}

export default function FileIntegrity({
    admin,
    settings,
    kpis,
    activeBaseline,
    baselines,
    scans,
    findings,
    inventory,
    analytics,
}: Props) {
    const [tab, setTab] = useState<'overview' | 'inventory' | 'findings' | 'baselines' | 'scans' | 'settings'>('overview');

    const settingsForm = useForm({
        operating_mode: settings.operating_mode,
        critical_scan_interval_minutes: settings.critical_scan_interval_minutes,
        standard_scan_interval_minutes: settings.standard_scan_interval_minutes,
        auto_baseline_accept: settings.auto_baseline_accept,
    });

    const kpiCards = [
        { title: 'Monitored Files', value: kpis.monitored_files, gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)', icon: FileCode2 },
        { title: 'Integrity Verified', value: kpis.integrity_verified, gradient: 'linear-gradient(135deg, #022C22 0%, #047857 100%)', icon: FileCheck2 },
        { title: 'Modified Files', value: kpis.modified_files, gradient: 'linear-gradient(135deg, #451A03 0%, #B45309 100%)', icon: FileWarning },
        { title: 'Unexpected Files', value: kpis.unexpected_files, gradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 100%)', icon: FilePlus2 },
        { title: 'Deleted Files', value: kpis.deleted_files, gradient: 'linear-gradient(135deg, #881337 0%, #E11D48 100%)', icon: FileX2 },
        { title: 'Pending Review', value: kpis.pending_review, gradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 100%)', icon: Clock3 },
    ];

    return (
        <PlatformLayout admin={admin} title="File Integrity Monitoring">
            <Head title="File Integrity Monitoring" />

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
                                <ShieldCheck className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    SYSTEM INTEGRITY · {settings.operating_mode.toUpperCase()}
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight">File Integrity Monitoring</h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    SHA-256 baseline verification, confidential config protection & deployment change alerts.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => router.post('/admin/security/file-integrity/baselines', { environment: 'local' })}
                                className="border-0 bg-white/15 text-white hover:bg-white/25"
                            >
                                <Plus className="mr-1.5 h-4 w-4" />
                                Create Baseline
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => router.post('/admin/security/file-integrity/scans', { scan_type: 'quick' })}
                                className="bg-white font-semibold text-indigo-950 hover:bg-white/90"
                            >
                                <Play className="mr-1.5 h-4 w-4" />
                                Run Quick Scan
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Active Baseline Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-5 py-3 text-xs">
                    <div className="flex items-center gap-2">
                        {activeBaseline ? (
                            <>
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                <span>
                                    Active Baseline: <strong className="font-mono">{activeBaseline.version_ref}</strong> ({activeBaseline.file_count} files)
                                </span>
                            </>
                        ) : (
                            <>
                                <AlertTriangle className="h-4 w-4 text-amber-500" />
                                <span>No trusted baseline published yet. Click Create Baseline or Run Quick Scan to initialize.</span>
                            </>
                        )}
                    </div>
                    <span className="text-muted-foreground">Confidential .env contents are never stored or displayed.</span>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {[
                        { key: 'overview', label: 'Integrity Overview' },
                        { key: 'inventory', label: `Monitored Files (${inventory.length})` },
                        { key: 'findings', label: `File Change Findings (${findings.total})` },
                        { key: 'baselines', label: `Trusted Baselines (${baselines.length})` },
                        { key: 'scans', label: `Scan History (${scans.length})` },
                        { key: 'settings', label: 'Integrity Settings' },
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
                            <h2 className="mb-3 text-base font-semibold">File Integrity Distribution</h2>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={
                                                analytics.integrityDistribution.some((d) => d.value > 0)
                                                    ? analytics.integrityDistribution.filter((d) => d.value > 0)
                                                    : [{ name: 'Not Evaluated', value: 1, color: '#334155' }]
                                            }
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius="62%"
                                            outerRadius="86%"
                                        >
                                            {(analytics.integrityDistribution.some((d) => d.value > 0)
                                                ? analytics.integrityDistribution.filter((d) => d.value > 0)
                                                : [{ name: 'Not Evaluated', value: 1, color: '#334155' }]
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
                            <h2 className="mb-3 text-base font-semibold">Scan Duration Trend (ms)</h2>
                            <div className="h-[240px] w-full">
                                {analytics.scanDurations.length === 0 ? (
                                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                        No scans executed yet.
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={analytics.scanDurations}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                                            <XAxis dataKey="scan" tick={{ fontSize: 11 }} />
                                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                            <Tooltip />
                                            <Bar dataKey="ms" name="Duration (ms)" fill="#6366F1" radius={[6, 6, 0, 0]} maxBarSize={32} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* INVENTORY */}
                {tab === 'inventory' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Monitored Critical Files ({inventory.length})</h2>
                        <div className="space-y-2">
                            {inventory.map((item) => (
                                <div key={item.relative_path} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs">
                                    <div>
                                        <div className="font-mono font-semibold">{item.relative_path}</div>
                                        <div className="text-muted-foreground">SHA-256: {item.sha256.slice(0, 20)}... · {item.size} bytes</div>
                                    </div>
                                    <Badge variant="outline" className="capitalize">{item.category}</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* FINDINGS */}
                {tab === 'findings' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">File Change Findings ({findings.total})</h2>
                        {findings.data.length === 0 ? (
                            <p className="py-8 text-center text-xs text-muted-foreground">No unexpected file changes detected.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {findings.data.map((f) => (
                                    <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                        <div>
                                            <div className="font-mono font-semibold">{f.finding_ref} · {f.relative_path}</div>
                                            <div className="text-muted-foreground">
                                                {f.change_type} · {f.severity} · Detections: {f.detection_count}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline" className="capitalize">{f.status.replaceAll('_', ' ')}</Badge>
                                            {f.status === 'pending_review' && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() =>
                                                        router.post(`/admin/security/file-integrity/findings/${f.id}/review`, {
                                                            status: 'approved',
                                                            reason: 'Approved deployment change',
                                                        })
                                                    }
                                                >
                                                    Approve
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* BASELINES */}
                {tab === 'baselines' && (
                    <div className="rounded-2xl border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Trusted Baselines ({baselines.length})</h2>
                        {baselines.length === 0 ? (
                            <p className="py-8 text-center text-xs text-muted-foreground">No baselines created yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {baselines.map((b) => (
                                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                        <div>
                                            <div className="font-mono font-semibold">{b.version_ref}</div>
                                            <div className="text-muted-foreground">{b.file_count} files · Hash: {b.manifest_hash.slice(0, 16)}...</div>
                                        </div>
                                        <Badge variant={b.is_active ? 'default' : 'secondary'}>
                                            {b.is_active ? 'Active' : 'Archived'}
                                        </Badge>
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
                            <p className="py-8 text-center text-xs text-muted-foreground">No scans executed yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {scans.map((s) => (
                                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs">
                                        <div>
                                            <div className="font-mono font-semibold">{s.scan_ref} ({s.scan_type})</div>
                                            <div className="text-muted-foreground">
                                                Verified: {s.verified_count} · Modified: {s.modified_count} · Deleted: {s.deleted_count} · {s.duration_ms}ms
                                            </div>
                                        </div>
                                        <Badge variant="outline" className="capitalize">{s.status}</Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* SETTINGS */}
                {tab === 'settings' && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            settingsForm.put('/admin/security/file-integrity/settings', { preserveScroll: true });
                        }}
                        className="space-y-4 rounded-2xl border bg-card p-6"
                    >
                        <h2 className="text-lg font-semibold">File Integrity Monitoring Settings</h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label>Operating Mode</Label>
                                <SearchableSelect
                                    value={settingsForm.data.operating_mode}
                                    onValueChange={(v) => settingsForm.setData('operating_mode', v)}
                                    options={[
                                        { value: 'development', label: 'Development Monitoring' },
                                        { value: 'production', label: 'Production Strict' },
                                        { value: 'disabled', label: 'Disabled' },
                                    ]}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Critical Scan Interval (min)</Label>
                                <Input
                                    type="number"
                                    value={settingsForm.data.critical_scan_interval_minutes}
                                    onChange={(e) => settingsForm.setData('critical_scan_interval_minutes', Number(e.target.value))}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Standard Scan Interval (min)</Label>
                                <Input
                                    type="number"
                                    value={settingsForm.data.standard_scan_interval_minutes}
                                    onChange={(e) => settingsForm.setData('standard_scan_interval_minutes', Number(e.target.value))}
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
