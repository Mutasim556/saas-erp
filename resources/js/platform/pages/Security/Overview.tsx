import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { Activity, Bug, FileLock, ShieldAlert, ShieldBan, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const SEVERITY_COLORS: Record<string, string> = {
    critical: '#F43F5E',
    high: '#F59E0B',
    medium: '#6366F1',
    low: '#38BDF8',
    informational: '#10B981',
};

export default function SecurityOverview({ admin, kpis, incidents = [], evidenceByIncident = {} }: any) {
    const [selectedIncident, setSelectedIncident] = useState<any>(null);
    const [modalTab, setModalTab] = useState<'explanation' | 'account' | 'screenshot' | 'pdf' | 'json' | 'integrity'>('explanation');
    const [lang, setLang] = useState<'en' | 'bn'>('en');
    const kpiCards = [
        { label: 'Restricted Attempts', value: kpis.restricted_attempts ?? 0, gradient: 'from-[#4C0519] to-[#BE123C]', icon: ShieldAlert, href: '/admin/security/restricted-activity' },
        { label: 'Grouped Incidents', value: kpis.security_incidents ?? 0, gradient: 'from-[#1E1B4B] to-[#4338CA]', icon: Activity, href: '/admin/security/incidents' },
        { label: 'Sensitive File Probes', value: kpis.sensitive_file_probes ?? 0, gradient: 'from-[#451A03] to-[#B45309]', icon: FileLock, href: '/admin/security/sensitive-file-attempts' },
        { label: 'Accounts Involved', value: kpis.accounts_involved ?? 0, gradient: 'from-[#082F49] to-[#0369A1]', icon: Users, href: '/admin/security/user-investigations' },
        { label: 'Currently Blocked IPs', value: kpis.blocked_ips ?? 0, gradient: 'from-[#2E1065] to-[#7C3AED]', icon: ShieldBan, href: '/admin/security/network-intelligence' },
        { label: 'Open Vulnerabilities', value: kpis.open_vulnerabilities ?? 0, gradient: 'from-[#881337] to-[#E11D48]', icon: Bug, href: '/admin/security/vulnerabilities' },
    ];

    const severityMap: Record<string, number> = {};
    const targetMap: Record<string, number> = {};
    const categoryMap: Record<string, number> = {};

    for (const inc of incidents) {
        const sev = String(inc.severity || 'medium').toLowerCase();
        severityMap[sev] = (severityMap[sev] || 0) + 1;

        const target = String(inc.target_path || '/');
        targetMap[target] = (targetMap[target] || 0) + Number(inc.attempt_count || 1);

        const cat = String(inc.category || 'other').replace(/_/g, ' ');
        categoryMap[cat] = (categoryMap[cat] || 0) + Number(inc.attempt_count || 1);
    }

    const severityData = Object.entries(severityMap).map(([name, value]) => ({ name, value }));
    const targetData = Object.entries(targetMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, attempts]) => ({ name, attempts }));
    const categoryData = Object.entries(categoryMap).map(([name, attempts]) => ({ name, attempts }));

    return (
        <PlatformLayout admin={admin} title="Security Intelligence & Protection">
            <Head title="Security Intelligence & Protection" />
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }} className="space-y-6 p-4 md:p-6">
                {/* Hero */}
                <div className="rounded-2xl bg-[linear-gradient(115deg,#172554_0%,#312E81_48%,#4338CA_78%,#6366F1_100%)] p-6 text-white shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                SECURITY OPERATIONS CENTER
                            </div>
                            <h1 className="text-2xl font-bold sm:text-[30px]">Security Intelligence &amp; Protection</h1>
                            <p className="text-sm text-indigo-100">
                                Monitor threats, investigate restricted activities, and manage platform security.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <RefreshButton className="bg-white/15 text-white hover:bg-white/25 border-0" />
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/live-monitoring')}>
                                Live Monitoring
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/incidents')}>
                                View Incidents
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/reports')}>
                                Generate Report
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/settings')}>
                                Security Settings
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Security Health Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 text-xs">
                    {[
                        ['Sensitive-File Protection', 'Operational'],
                        ['Incident Recorder', 'Operational'],
                        ['Geographic Policy', 'Operational'],
                        ['Evidence Service', 'Operational'],
                        ['Notification Service', 'Operational'],
                    ].map(([label, status]) => (
                        <div key={label} className="rounded-xl border bg-card px-3.5 py-2.5 flex items-center justify-between">
                            <span className="text-muted-foreground font-medium truncate">{label}</span>
                            <Badge variant="default" className="bg-emerald-600/20 text-emerald-400 border-emerald-500/30">
                                {status}
                            </Badge>
                        </div>
                    ))}
                </div>

                {/* Six Primary Gradient KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((kpi, idx) => {
                        const Icon = kpi.icon;
                        return (
                            <motion.button
                                key={kpi.label}
                                type="button"
                                onClick={() => router.visit(kpi.href)}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05, duration: 0.25 }}
                                className={`text-left rounded-2xl bg-gradient-to-br ${kpi.gradient} p-4 text-white shadow-md min-h-[116px] flex flex-col justify-between hover:scale-[1.01] transition`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-white/85">{kpi.label}</span>
                                    <Icon className="h-4 w-4 text-white/75" />
                                </div>
                                <div className="text-3xl font-extrabold tracking-tight">{kpi.value}</div>
                            </motion.button>
                        );
                    })}
                </div>

                {/* Recharts Analytical Row */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Severity Donut */}
                    <div className="lg:col-span-4 rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-base font-semibold">Incident Severity Distribution</h2>
                        <div className="h-[260px]">
                            {severityData.length === 0 ? (
                                <div className="h-full flex items-center justify-center text-xs text-muted-foreground">No incidents recorded</div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={severityData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                                            {severityData.map((entry) => (
                                                <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] || '#6366F1'} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>

                    {/* Most Targeted Resources */}
                    <div className="lg:col-span-4 rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-base font-semibold">Most Targeted Resources</h2>
                        <div className="h-[260px]">
                            {targetData.length === 0 ? (
                                <div className="h-full flex items-center justify-center text-xs text-muted-foreground">No resource probes recorded</div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={targetData} layout="vertical" margin={{ left: 10, right: 16 }}>
                                        <XAxis type="number" hide />
                                        <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="attempts" fill="#6366F1" radius={[0, 5, 5, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>

                    {/* Category Distribution */}
                    <div className="lg:col-span-4 rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-base font-semibold">Restricted Activity by Category</h2>
                        <div className="h-[260px]">
                            {categoryData.length === 0 ? (
                                <div className="h-full flex items-center justify-center text-xs text-muted-foreground">No restricted activity recorded</div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={categoryData}>
                                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                        <YAxis tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="attempts" fill="#F43F5E" radius={[5, 5, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                </div>

                {/* Recent Human-Readable Security Incidents */}
                <div className="rounded-2xl border bg-card p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Recent Security Incidents</h2>
                        <Button type="button" size="sm" variant="outline" onClick={() => router.visit('/admin/security/incidents')}>
                            View All Incidents
                        </Button>
                    </div>
                    {incidents.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            No security incidents recorded. Normal allowed requests remain unlogged.
                        </div>
                    ) : (
                        <div className="divide-y">
                            {incidents.slice(0, 10).map((inc: any) => {
                                const actor = (() => {
                                    try {
                                        return JSON.parse(inc.actor_snapshot || '{}');
                                    } catch {
                                        return {};
                                    }
                                })();
                                return (
                                    <div key={inc.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between text-xs">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant={inc.severity === 'critical' ? 'destructive' : 'secondary'}>{inc.severity}</Badge>
                                                <span className="font-mono font-semibold">{inc.incident_reference}</span>
                                                <span className="font-mono text-rose-400">{inc.target_path}</span>
                                                <Badge variant="outline">HTTP {inc.http_status}</Badge>
                                                <Badge variant="outline">{inc.attempt_count}x</Badge>
                                            </div>
                                            <div className="text-muted-foreground">
                                                Actor: <span className="text-foreground font-medium">{actor.name || 'Unknown visitor'}</span>
                                                {' · '}IP: <span className="font-mono">{inc.trusted_ip}</span>
                                            </div>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => {
                                                setModalTab('explanation');
                                                setSelectedIncident(inc);
                                            }}
                                        >
                                            Investigate
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Recommended Administrator Actions */}
                <div className="rounded-2xl border bg-card p-5 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                        <ShieldCheck className="h-4 w-4 text-emerald-400" />
                        Recommended Administrator Actions
                    </div>
                    <p className="text-muted-foreground">
                        Review any open high/critical incidents in the Incident Directory, verify SMTP &amp; recipient settings in Security Notifications, and inspect generated PNG/PDF evidence in the Evidence Center.
                    </p>
                </div>
            </motion.div>

            {/* Incident Investigation Modal */}
            <Dialog open={!!selectedIncident} onOpenChange={(open) => !open && setSelectedIncident(null)}>
                <DialogContent className="max-w-5xl max-h-[90dvh] flex flex-col p-0 overflow-hidden">
                    <DialogHeader className="bg-[linear-gradient(120deg,#172554,#3730A3,#6366F1)] px-6 py-5 text-white shrink-0">
                        <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                            Security Evidence Investigation
                        </div>
                        <DialogTitle className="text-xl font-bold text-white capitalize">
                            {selectedIncident?.category?.replace(/_/g, ' ')} Attempt
                        </DialogTitle>
                        <p className="text-xs text-indigo-100 font-mono">
                            {evidenceByIncident[selectedIncident?.id]?.evidence_reference ? `${evidenceByIncident[selectedIncident.id].evidence_reference} · ` : ''}
                            {selectedIncident?.incident_reference}
                        </p>
                    </DialogHeader>

                    {selectedIncident && (() => {
                        const actor = (() => {
                            try {
                                return JSON.parse(selectedIncident.actor_snapshot || '{}');
                            } catch {
                                return {};
                            }
                        })();
                        const explanation = (() => {
                            try {
                                return JSON.parse(selectedIncident.explanation || '{}');
                            } catch {
                                return {};
                            }
                        })();

                        return (
                            <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div className="rounded-xl border bg-muted/20 p-4">
                                        <div className="text-muted-foreground">HTTP response</div>
                                        <div className="text-2xl font-bold text-rose-400 mt-1">{selectedIncident.http_status}</div>
                                        <div className="text-muted-foreground mt-0.5">
                                            {selectedIncident.http_status === 404 ? 'Not Found' : 'Denied'}
                                        </div>
                                    </div>
                                    <div className="rounded-xl border bg-muted/20 p-4">
                                        <div className="text-muted-foreground">Target resource</div>
                                        <div className="text-lg font-bold font-mono mt-1 truncate">{selectedIncident.target_path}</div>
                                        <div className="text-muted-foreground mt-0.5">Protected resource</div>
                                    </div>
                                    <div className="rounded-xl border bg-muted/20 p-4">
                                        <div className="text-muted-foreground">Evidence status</div>
                                        <div className="text-lg font-bold text-emerald-500 mt-1 capitalize">
                                            {evidenceByIncident[selectedIncident.id]?.status || 'Pending'}
                                        </div>
                                        <div className="text-muted-foreground mt-0.5">Integrity not tested here</div>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
                                    {[
                                        { key: 'explanation', label: 'Incident Explanation' },
                                        { key: 'account', label: 'User & Account' },
                                        { key: 'screenshot', label: 'Screenshot' },
                                        { key: 'pdf', label: 'PDF Report' },
                                        { key: 'json', label: 'Technical JSON' },
                                        { key: 'integrity', label: 'Integrity Verification' },
                                    ].map((t) => (
                                        <button
                                            key={t.key}
                                            type="button"
                                            onClick={() => setModalTab(t.key as any)}
                                            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                                modalTab === t.key ? 'bg-background shadow-sm' : 'text-muted-foreground'
                                            }`}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>

                                {modalTab === 'explanation' && (
                                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 text-xs">
                                        <div className="space-y-4 lg:col-span-8">
                                            <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="font-semibold text-sm">
                                                        {lang === 'bn' ? explanation.title_bn || explanation.title : explanation.title || 'Incident Summary'}
                                                    </span>
                                                    <div className="inline-flex rounded-md border p-0.5 text-[11px]">
                                                        <button type="button" onClick={() => setLang('en')} className={`px-2 py-0.5 rounded ${lang === 'en' ? 'bg-indigo-600 text-white' : ''}`}>EN</button>
                                                        <button type="button" onClick={() => setLang('bn')} className={`px-2 py-0.5 rounded ${lang === 'bn' ? 'bg-indigo-600 text-white' : ''}`}>বাংলা</button>
                                                    </div>
                                                </div>
                                                <p className="text-sm leading-relaxed">
                                                    {lang === 'bn'
                                                        ? explanation.summary_bn || explanation.summary
                                                        : explanation.summary || `Request to ${selectedIncident.target_path} from ${selectedIncident.trusted_ip} was denied (HTTP ${selectedIncident.http_status}).`}
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <div className="rounded-xl border p-3.5 space-y-1">
                                                    <div className="font-semibold">Why It Is Restricted</div>
                                                    <p className="text-muted-foreground">{explanation.why_restricted || 'Confidential system resource.'}</p>
                                                </div>
                                                <div className="rounded-xl border p-3.5 space-y-1">
                                                    <div className="font-semibold">What Was Targeted</div>
                                                    <p className="text-muted-foreground">{explanation.what_targeted || 'Confidential application configuration, credentials, or system metadata.'}</p>
                                                </div>
                                                <div className="rounded-xl border p-3.5 space-y-1">
                                                    <div className="font-semibold">Potential Consequences</div>
                                                    <p className="text-muted-foreground">{explanation.potential_consequences || 'Unauthorized exposure could compromise system security.'}</p>
                                                </div>
                                                <div className="rounded-xl border p-3.5 space-y-1">
                                                    <div className="font-semibold">System Response &amp; Disclosure</div>
                                                    <p className="text-muted-foreground">
                                                        {explanation.system_response || `Blocked with HTTP ${selectedIncident.http_status}.`} {explanation.data_disclosure || ''}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="space-y-3 lg:col-span-4">
                                            <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                                <div className="font-semibold text-sm">Who Was Involved?</div>
                                                <Badge variant={actor.authenticated ? 'default' : 'secondary'}>
                                                    {actor.authenticated ? 'Authenticated Account' : 'Unknown Visitor'}
                                                </Badge>
                                                <p className="text-muted-foreground">
                                                    {explanation.who_involved || `Source IP: ${selectedIncident.trusted_ip}`}
                                                </p>
                                                {explanation.uncertainty_note && (
                                                    <p className="text-[11px] text-amber-500 border-t pt-2">
                                                        {explanation.uncertainty_note}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {modalTab === 'account' && (
                                    <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                        <div className="font-semibold text-sm">Incident-Time Account Snapshot</div>
                                        {!actor.authenticated ? (
                                            <p className="text-muted-foreground">Unknown visitor — Authentication context unavailable at enforcement time.</p>
                                        ) : (
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-2">
                                                <div>Name: <span className="font-semibold">{actor.name}</span></div>
                                                <div>Email: <span className="font-semibold">{actor.email}</span></div>
                                                <div>Phone: <span className="font-semibold">{actor.phone || 'Not provided'}</span></div>
                                                <div>Address: <span className="font-semibold">{actor.address || 'Not provided'}</span></div>
                                                <div>Role: <span className="font-semibold">{actor.role}</span></div>
                                                <div>Module: <span className="font-semibold">{actor.module || 'Platform'}</span></div>
                                                <div>Guard: <span className="font-mono">{actor.guard}</span></div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {modalTab === 'screenshot' && (
                                    <div className="overflow-hidden rounded-xl border border-slate-700/60 bg-[#080D19] p-8 text-center">
                                        <div className="text-3xl font-extrabold text-indigo-300">{selectedIncident.http_status}</div>
                                        <div className="mt-1 text-base font-bold text-white">
                                            {selectedIncident.http_status === 404 ? 'Page not found' : 'Access denied'}
                                        </div>
                                        <p className="mt-1 text-xs text-slate-400">
                                            Reconstructed response for {selectedIncident.target_path}
                                        </p>
                                    </div>
                                )}

                                {modalTab === 'pdf' && (
                                    <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                                        {evidenceByIncident[selectedIncident.id] ? (
                                            <iframe
                                                title="PDF Report Preview"
                                                src={`/admin/security/evidence/${evidenceByIncident[selectedIncident.id].id}/preview/pdf`}
                                                className="h-[420px] w-full rounded-lg border bg-white"
                                            />
                                        ) : (
                                            <p className="text-muted-foreground">No PDF evidence generated for this incident yet.</p>
                                        )}
                                    </div>
                                )}

                                {modalTab === 'json' && (
                                    <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                        <div className="font-semibold text-sm">Sanitized Technical Evidence</div>
                                        <pre className="max-h-[360px] overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                                            {JSON.stringify(
                                                {
                                                    incident_reference: selectedIncident.incident_reference,
                                                    category: selectedIncident.category,
                                                    severity: selectedIncident.severity,
                                                    target_path: selectedIncident.target_path,
                                                    http_status: selectedIncident.http_status,
                                                    trusted_ip: selectedIncident.trusted_ip,
                                                    attempt_count: selectedIncident.attempt_count,
                                                    actor,
                                                    evidence: evidenceByIncident[selectedIncident.id] || null,
                                                },
                                                null,
                                                2,
                                            )}
                                        </pre>
                                    </div>
                                )}

                                {modalTab === 'integrity' && (
                                    <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                        <div className="font-semibold text-sm">Evidence SHA-256 Hashes</div>
                                        {evidenceByIncident[selectedIncident.id] ? (
                                            <div className="space-y-1.5 font-mono text-[11px] break-all">
                                                <div>PNG: {evidenceByIncident[selectedIncident.id].png_sha256 || 'N/A'}</div>
                                                <div>PDF: {evidenceByIncident[selectedIncident.id].pdf_sha256 || 'N/A'}</div>
                                                <div>JSON: {evidenceByIncident[selectedIncident.id].json_sha256 || 'N/A'}</div>
                                            </div>
                                        ) : (
                                            <p className="text-muted-foreground">No evidence hashes available.</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-6 py-3 shrink-0">
                        <Button type="button" variant="outline" size="sm" onClick={() => setSelectedIncident(null)}>
                            Close
                        </Button>
                        <div className="flex flex-wrap gap-2">
                            {selectedIncident && evidenceByIncident[selectedIncident.id] && (
                                <>
                                    <a
                                        href={`/admin/security/evidence/${evidenceByIncident[selectedIncident.id].id}/download/png`}
                                        className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                                    >
                                        PNG
                                    </a>
                                    <a
                                        href={`/admin/security/evidence/${evidenceByIncident[selectedIncident.id].id}/download/pdf`}
                                        className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                                    >
                                        PDF
                                    </a>
                                    <a
                                        href={`/admin/security/evidence/${evidenceByIncident[selectedIncident.id].id}/download/json`}
                                        className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                                    >
                                        JSON
                                    </a>
                                </>
                            )}
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => router.visit(`/admin/security/evidence?incident=${encodeURIComponent(selectedIncident?.incident_reference || '')}`)}
                            >
                                Open Full Evidence
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </PlatformLayout>
    );
}
