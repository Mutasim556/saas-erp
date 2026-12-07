import { Head, router } from '@inertiajs/react';
import {
    Activity,
    Download,
    Globe,
    Pause,
    Play,
    RefreshCw,
    Search,
    Settings,
    ShieldAlert,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PlatformLayout from '@/platform/layouts/PlatformLayout';

interface Props {
    admin: any;
    mode: string;
    title: string;
    incidents?: any[];
    byCountry?: any[];
    users?: any[];
    networks?: any[];
    bySeverity?: any[];
    byCategory?: any[];
    topTargets?: any[];
    summary?: Record<string, number>;
    health?: Record<string, string>;
    filters?: Record<string, string>;
}

export default function Operations({
    admin,
    mode,
    title,
    incidents = [],
    byCountry = [],
    users = [],
    networks = [],
    bySeverity = [],
    byCategory = [],
    topTargets = [],
    summary,
    health,
    filters = {},
}: Props) {
    const [paused, setPaused] = useState(false);
    const [liveIncidents, setLiveIncidents] = useState<any[]>(incidents);
    const [search, setSearch] = useState(filters.search || '');

    useEffect(() => {
        setLiveIncidents(incidents);
    }, [incidents]);

    useEffect(() => {
        if (mode !== 'live-monitoring' || paused) {
            return;
        }
        const timer = setInterval(async () => {
            try {
                const res = await fetch('/admin/security/live-monitoring/feed');
                if (res.ok) {
                    const data = await res.json();
                    setLiveIncidents(data.incidents || []);
                }
            } catch {
                // Keep existing feed on transient error
            }
        }, 15000);
        return () => clearInterval(timer);
    }, [mode, paused]);

    return (
        <PlatformLayout admin={admin} title={title}>
            <Head title={title} />

            <div className="space-y-6 p-4 md:p-6">
                {/* Hero */}
                <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(115deg,#172554_0%,#312E81_48%,#4338CA_78%,#6366F1_100%)] p-6 text-white shadow-lg">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-indigo-200">
                                <ShieldAlert className="h-4 w-4" />
                                Security Operations Center
                            </div>
                            <h1 className="mt-1 text-2xl font-bold sm:text-[30px]">{title}</h1>
                            <p className="mt-1 text-sm text-indigo-100">
                                Monitor threats, investigate restricted activities, and manage platform security.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {mode === 'live-monitoring' && (
                                <Button type="button" variant="secondary" onClick={() => setPaused((p) => !p)}>
                                    {paused ? <Play className="mr-2 h-4 w-4" /> : <Pause className="mr-2 h-4 w-4" />}
                                    {paused ? 'Resume Feed' : 'Pause Feed'}
                                </Button>
                            )}
                            <Button type="button" variant="secondary" onClick={() => router.reload()}>
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Refresh
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/evidence')}>
                                Evidence Center
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Live Monitoring / Incidents / Restricted Activity / Sensitive Files */}
                {['live-monitoring', 'incidents', 'restricted-activity', 'sensitive-file-attempts'].includes(mode) && (
                    <div className="rounded-2xl border bg-card p-5 space-y-4">
                        {mode === 'incidents' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    router.get('/admin/security/incidents', { search }, { preserveState: true });
                                }}
                                className="flex flex-wrap gap-2"
                            >
                                <Input
                                    placeholder="Search reference, path, or IP..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="max-w-xs"
                                />
                                <Button type="submit" variant="outline">
                                    <Search className="mr-2 h-4 w-4" />
                                    Filter
                                </Button>
                            </form>
                        )}

                        {liveIncidents.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                                No matching security incidents recorded. Normal allowed requests remain unlogged.
                            </div>
                        ) : (
                            <div className="divide-y">
                                {liveIncidents.map((inc) => {
                                    const actor = (() => {
                                        try {
                                            return JSON.parse(inc.actor_snapshot || '{}');
                                        } catch {
                                            return {};
                                        }
                                    })();
                                    return (
                                        <div key={inc.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="space-y-1 text-xs">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Badge variant={inc.severity === 'critical' ? 'destructive' : 'secondary'}>
                                                        {inc.severity}
                                                    </Badge>
                                                    <span className="font-mono font-semibold">{inc.incident_reference}</span>
                                                    <span className="font-mono text-rose-400">{inc.target_path}</span>
                                                    <Badge variant="outline">HTTP {inc.http_status}</Badge>
                                                    <Badge variant="outline">{inc.attempt_count}x</Badge>
                                                </div>
                                                <div className="text-muted-foreground">
                                                    Actor: <span className="text-foreground font-medium">{actor.name || 'Unknown visitor'}</span>
                                                    {' · '}IP: <span className="font-mono">{inc.trusted_ip}</span>
                                                    {' · '}Status: <span className="capitalize">{inc.investigation_status}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <select
                                                    className="h-9 rounded-md border bg-background px-2 text-xs"
                                                    value={inc.investigation_status}
                                                    onChange={(e) =>
                                                        router.post(`/admin/security/incidents/${inc.id}/status`, {
                                                            investigation_status: e.target.value,
                                                        })
                                                    }
                                                >
                                                    <option value="open">Open</option>
                                                    <option value="under_review">Under Review</option>
                                                    <option value="investigating">Investigating</option>
                                                    <option value="resolved">Resolved</option>
                                                    <option value="false_positive">False Positive</option>
                                                </select>
                                                <Button type="button" size="sm" onClick={() => router.visit('/admin/security/evidence')}>
                                                    Evidence
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* Threat Map */}
                {mode === 'threat-map' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex items-center gap-2 text-lg font-semibold">
                            <Globe className="h-5 w-5 text-indigo-400" />
                            Geographic Incident Distribution
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Localhost and private LAN addresses are excluded from geographic country mapping and shown as Private / Unknown.
                        </p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {byCountry.map((c, idx) => (
                                <div key={idx} className="rounded-xl border p-4 text-xs flex items-center justify-between">
                                    <div>
                                        <div className="font-semibold text-sm">{c.country_code || 'Private / Unknown'}</div>
                                        <div className="text-muted-foreground">{c.incidents} grouped incidents</div>
                                    </div>
                                    <Badge>{c.attempts} attempts</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* User Investigations */}
                {mode === 'user-investigations' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="lg:col-span-5 rounded-2xl border bg-card p-5 space-y-3">
                            <div className="flex items-center gap-2 font-semibold">
                                <Users className="h-4 w-4 text-indigo-400" />
                                Authenticated Accounts ({users.length})
                            </div>
                            <div className="divide-y max-h-[420px] overflow-y-auto text-xs">
                                {users.map((u) => (
                                    <div key={u.id} className="py-2.5 flex items-center justify-between">
                                        <div>
                                            <div className="font-semibold">{u.name}</div>
                                            <div className="text-muted-foreground">{u.email}</div>
                                        </div>
                                        <Badge variant="outline">{u.role || 'user'}</Badge>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="lg:col-span-7 rounded-2xl border bg-card p-5 space-y-3">
                            <div className="font-semibold">Account-Attributed Security Incidents</div>
                            {incidents.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No authenticated user incidents recorded.</p>
                            ) : (
                                incidents.map((inc) => (
                                    <div key={inc.id} className="rounded-xl border p-3 text-xs flex items-center justify-between">
                                        <div>
                                            <div className="font-mono font-semibold">{inc.incident_reference} · {inc.target_path}</div>
                                            <div className="text-muted-foreground">IP: {inc.trusted_ip} · Attempts: {inc.attempt_count}</div>
                                        </div>
                                        <Badge>{inc.severity}</Badge>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Network Intelligence */}
                {mode === 'network-intelligence' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-3">
                        <div className="font-semibold">Observed Source Networks</div>
                        <div className="divide-y text-xs">
                            {networks.map((n, idx) => (
                                <div key={idx} className="py-3 flex items-center justify-between">
                                    <div>
                                        <div className="font-mono font-semibold text-sm">{n.trusted_ip}</div>
                                        <div className="text-muted-foreground">
                                            Type: {n.address_type} · Country: {n.country_code || 'Private / Unknown'}
                                        </div>
                                    </div>
                                    <Badge>{n.attempts} attempts ({n.incidents} incidents)</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Analytics */}
                {mode === 'analytics' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 text-xs">
                        <div className="rounded-2xl border bg-card p-5 space-y-3">
                            <div className="font-semibold text-sm">By Severity</div>
                            {bySeverity.map((s) => (
                                <div key={s.severity} className="flex justify-between py-1 border-b">
                                    <span className="capitalize">{s.severity}</span>
                                    <span className="font-bold">{s.count}</span>
                                </div>
                            ))}
                        </div>
                        <div className="rounded-2xl border bg-card p-5 space-y-3">
                            <div className="font-semibold text-sm">By Category</div>
                            {byCategory.map((c) => (
                                <div key={c.category} className="flex justify-between py-1 border-b">
                                    <span>{c.category}</span>
                                    <span className="font-bold">{c.attempts} attempts</span>
                                </div>
                            ))}
                        </div>
                        <div className="rounded-2xl border bg-card p-5 space-y-3">
                            <div className="font-semibold text-sm">Most Targeted Resources</div>
                            {topTargets.map((t) => (
                                <div key={t.target_path} className="flex justify-between py-1 border-b font-mono">
                                    <span className="truncate max-w-[180px]">{t.target_path}</span>
                                    <span className="font-bold">{t.attempts}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Reports */}
                {mode === 'reports' && summary && (
                    <div className="rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Executive Security Summary</h2>
                            <a
                                href="/admin/security/reports/export"
                                className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                            >
                                <Download className="h-4 w-4" />
                                Export CSV
                            </a>
                        </div>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 text-xs">
                            {Object.entries(summary).map(([k, v]) => (
                                <div key={k} className="rounded-xl border p-4">
                                    <div className="text-muted-foreground capitalize">{k.replace(/_/g, ' ')}</div>
                                    <div className="text-2xl font-bold mt-1">{v}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Health */}
                {mode === 'health' && health && (
                    <div className="rounded-2xl border bg-card p-5 space-y-3">
                        <div className="flex items-center gap-2 font-semibold">
                            <Activity className="h-4 w-4 text-emerald-400" />
                            Security System Health
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                            {Object.entries(health).map(([k, v]) => (
                                <div key={k} className="rounded-xl border p-4 flex items-center justify-between">
                                    <span className="capitalize">{k.replace(/_/g, ' ')}</span>
                                    <Badge variant={v === 'Operational' ? 'default' : 'destructive'}>{v}</Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Settings Directory */}
                {mode === 'settings' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                        {[
                            ['Geographic Access Control', '/admin/security/geo-restrictions'],
                            ['Logging & Retention Settings', '/admin/security/settings/logging'],
                            ['Evidence Center', '/admin/security/evidence'],
                            ['Notification Settings & Rules', '/admin/security/notifications'],
                            ['Vulnerability Findings', '/admin/security/vulnerabilities'],
                        ].map(([label, href]) => (
                            <button
                                key={href}
                                type="button"
                                onClick={() => router.visit(href)}
                                className="rounded-2xl border bg-card p-5 text-left hover:border-indigo-500 transition flex items-center justify-between"
                            >
                                <span className="font-semibold text-sm">{label}</span>
                                <Settings className="h-4 w-4 text-muted-foreground" />
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </PlatformLayout>
    );
}
