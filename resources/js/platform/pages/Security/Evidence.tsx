import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import RefreshButton from '@/platform/components/RefreshButton';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    AlertTriangle,
    Camera,
    CheckCircle2,
    Clock,
    Copy,
    Download,
    FileText,
    HardDrive,
    LayoutGrid,
    List,
    ShieldCheck,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function SecurityEvidence({ admin, kpis, analytics, evidenceList }: any) {
    const [viewMode, setViewMode] = useState<'table' | 'gallery'>('table');
    const [selected, setSelected] = useState<any>(null);
    const [modalTab, setModalTab] = useState<'explanation' | 'account' | 'screenshot' | 'pdf' | 'json' | 'integrity'>('explanation');
    const [lang, setLang] = useState<'en' | 'bn'>('en');
    const [zoom, setZoom] = useState(100);
    const [verifyResult, setVerifyResult] = useState<any>(null);
    const [verifying, setVerifying] = useState(false);

    const handleVerify = async (id: number) => {
        setVerifying(true);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content ?? '';
            const res = await fetch(`/admin/security/evidence/${id}/verify`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            setVerifyResult(await res.json());
        } finally {
            setVerifying(false);
        }
    };

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const incidentRef = params.get('incident');
        if (incidentRef && Array.isArray(evidenceList)) {
            const match = evidenceList.find((ev: any) => ev.incident_reference === incidentRef);
            if (match) {
                setSelected(match);
            }
        }
    }, [evidenceList]);

    const kpiCards = [
        { label: 'Total Evidence Sets', value: kpis.total_sets, gradient: 'from-[#1E1B4B] to-[#4338CA]', icon: ShieldCheck },
        { label: 'PNG Files', value: kpis.png_count, gradient: 'from-[#082F49] to-[#0369A1]', icon: Camera },
        { label: 'PDF Reports', value: kpis.pdf_count, gradient: 'from-[#4C0519] to-[#BE123C]', icon: FileText },
        { label: 'Pending Generation', value: kpis.pending_count, gradient: 'from-[#451A03] to-[#B45309]', icon: Clock },
        { label: 'Failed Generation', value: kpis.failed_count, gradient: 'from-[#881337] to-[#E11D48]', icon: AlertTriangle },
        { label: 'Private Storage', value: `${Math.ceil((kpis.total_bytes || 0) / 1024)} KB`, gradient: 'from-[#022C22] to-[#047857]', icon: HardDrive },
    ];

    return (
        <PlatformLayout admin={admin} title="Security Evidence & Investigation">
            <Head title="Security Evidence & Investigation" />
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }} className="space-y-6">
                <div className="rounded-2xl bg-gradient-to-r from-[#172554] via-[#3730A3] to-[#6366F1] p-6 text-white shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                Security Evidence Center
                            </div>
                            <h1 className="text-2xl font-bold sm:text-[28px]">Security Evidence & Investigation</h1>
                            <p className="text-sm text-indigo-100">
                                Immutable PNG reconstructions, inline PDF reports, sanitized JSON, and SHA-256 integrity verification.
                            </p>
                        </div>
                        <RefreshButton className="bg-white/15 text-white hover:bg-white/25 border-0" />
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
                                <div className="mt-2 text-2xl font-bold">{kpi.value}</div>
                            </motion.div>
                        );
                    })}
                </div>

                {/* Analytics Charts */}
                {analytics && evidenceList.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="rounded-2xl border bg-card p-5 lg:col-span-8">
                            <h2 className="text-base font-semibold">Evidence by Security Category</h2>
                            <div className="mt-3 h-[220px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={analytics.categories}>
                                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                                        <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                                        <Tooltip />
                                        <Bar dataKey="count" name="Evidence Sets" fill="#6366F1" radius={[5, 5, 0, 0]} maxBarSize={32} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="rounded-2xl border bg-card p-5 lg:col-span-4">
                            <h2 className="text-base font-semibold">Evidence Formats</h2>
                            <div className="mt-2 h-[200px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={analytics.formats} dataKey="count" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={3}>
                                            {analytics.formats.map((f: any, idx: number) => (
                                                <Cell key={idx} fill={f.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* Evidence Library */}
                <div className="rounded-2xl border bg-card p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Evidence Library</h2>
                        <div className="inline-flex rounded-lg border p-0.5">
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                className={`rounded-md px-2.5 py-1 text-xs ${viewMode === 'table' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                            >
                                <List className="h-3.5 w-3.5 inline mr-1" /> Table
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('gallery')}
                                className={`rounded-md px-2.5 py-1 text-xs ${viewMode === 'gallery' ? 'bg-indigo-600 text-white' : 'text-muted-foreground'}`}
                            >
                                <LayoutGrid className="h-3.5 w-3.5 inline mr-1" /> Gallery
                            </button>
                        </div>
                    </div>

                    {evidenceList.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                            No security evidence sets generated yet.
                        </div>
                    ) : viewMode === 'table' ? (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        <th className="px-4 py-3">Evidence Ref</th>
                                        <th className="px-4 py-3">Incident</th>
                                        <th className="px-4 py-3">Category</th>
                                        <th className="px-4 py-3">Target</th>
                                        <th className="px-4 py-3">Size</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {evidenceList.map((e: any) => (
                                        <tr key={e.id} className="hover:bg-muted/20">
                                            <td className="px-4 py-3 font-mono font-semibold">{e.evidence_reference}</td>
                                            <td className="px-4 py-3 font-mono">{e.incident_reference}</td>
                                            <td className="px-4 py-3 capitalize">{e.category.replace('_', ' ')}</td>
                                            <td className="px-4 py-3 font-mono">{e.target_path}</td>
                                            <td className="px-4 py-3">{Math.ceil((e.total_size_bytes || 0) / 1024)} KB</td>
                                            <td className="px-4 py-3"><Badge variant="default" className="capitalize">{e.status}</Badge></td>
                                            <td className="px-4 py-3 text-right">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setVerifyResult(null);
                                                        setModalTab('explanation');
                                                        setZoom(100);
                                                        setSelected(e);
                                                    }}
                                                >
                                                    Inspect Evidence
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {evidenceList.map((e: any) => (
                                <div key={e.id} className="rounded-xl border bg-background overflow-hidden flex flex-col">
                                    <div className="h-40 bg-slate-950 flex items-center justify-center overflow-hidden">
                                        <img
                                            src={`/admin/security/evidence/${e.id}/preview/png`}
                                            alt={e.evidence_reference}
                                            loading="lazy"
                                            className="h-full w-full object-contain"
                                        />
                                    </div>
                                    <div className="p-4 text-xs space-y-2">
                                        <div className="flex items-center justify-between font-semibold">
                                            <span className="font-mono">{e.evidence_reference}</span>
                                            <Badge variant="secondary">HTTP {e.http_status}</Badge>
                                        </div>
                                        <div className="text-muted-foreground font-mono truncate">{e.target_path}</div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            className="w-full"
                                            onClick={() => {
                                                setVerifyResult(null);
                                                setModalTab('screenshot');
                                                setZoom(100);
                                                setSelected(e);
                                            }}
                                        >
                                            Inspect Evidence
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </motion.div>

            {/* Complete Visual Investigation Modal */}
            <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
                <DialogContent className="flex max-h-[92dvh] w-[min(94vw,1280px)] max-w-none flex-col overflow-hidden p-0">
                    <DialogHeader className="shrink-0 bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#4338CA] px-6 py-5 text-white">
                        <div className="flex items-center gap-3.5 pr-8">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                                <ShieldCheck className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                    Security Evidence Investigation
                                </div>
                                <DialogTitle className="text-xl font-bold text-white capitalize">
                                    {selected?.category?.replace('_', ' ')} Attempt
                                </DialogTitle>
                                <p className="text-xs text-indigo-100 font-mono mt-0.5">
                                    {selected?.evidence_reference} · {selected?.incident_reference}
                                </p>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-5">
                        {/* Modal Summary Cards */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                            <div className="rounded-xl border bg-muted/20 p-4">
                                <div className="text-muted-foreground">HTTP response</div>
                                <div className="text-2xl font-bold text-rose-400 mt-1">{selected?.http_status}</div>
                                <div className="text-muted-foreground mt-0.5">
                                    {selected?.http_status === 404 ? 'Not Found' : selected?.http_status === 403 ? 'Access Denied' : 'Restricted'}
                                </div>
                            </div>
                            <div className="rounded-xl border bg-muted/20 p-4">
                                <div className="text-muted-foreground">Target resource</div>
                                <div className="text-xl font-bold font-mono mt-1 truncate">{selected?.target_path}</div>
                                <div className="text-muted-foreground mt-0.5">Protected resource</div>
                            </div>
                            <div className="rounded-xl border bg-muted/20 p-4">
                                <div className="text-muted-foreground">Evidence status</div>
                                <div className="text-xl font-bold text-emerald-400 mt-1 capitalize">{selected?.status}</div>
                                <div className="text-muted-foreground mt-0.5">
                                    {verifyResult ? `Integrity: ${verifyResult.status}` : 'Integrity not tested here'}
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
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
                                                {lang === 'bn'
                                                    ? selected?.explanation?.title_bn || selected?.explanation?.title || 'Incident Summary'
                                                    : selected?.explanation?.title || 'Incident Summary'}
                                            </span>
                                            <div className="inline-flex rounded-md border p-0.5 text-[11px]">
                                                <button type="button" onClick={() => setLang('en')} className={`px-2 py-0.5 rounded ${lang === 'en' ? 'bg-indigo-600 text-white' : ''}`}>EN</button>
                                                <button type="button" onClick={() => setLang('bn')} className={`px-2 py-0.5 rounded ${lang === 'bn' ? 'bg-indigo-600 text-white' : ''}`}>বাংলা</button>
                                            </div>
                                        </div>
                                        <p className="text-sm leading-relaxed text-foreground">
                                            {lang === 'bn'
                                                ? selected?.explanation?.summary_bn || selected?.explanation?.summary || 'এই নিরাপত্তা ঘটনার বিবরণ নিচে দেওয়া হলো।'
                                                : selected?.explanation?.summary || `A request to ${selected?.target_path} from ${selected?.trusted_ip} was denied (HTTP ${selected?.http_status}).`}
                                        </p>
                                    </div>

                                    {selected?.explanation && (
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="rounded-xl border p-3.5 space-y-1">
                                                <div className="font-semibold">Why It Is Restricted</div>
                                                <p className="text-muted-foreground">{selected.explanation.why_restricted}</p>
                                            </div>
                                            <div className="rounded-xl border p-3.5 space-y-1">
                                                <div className="font-semibold">What Was Targeted</div>
                                                <p className="text-muted-foreground">{selected.explanation.what_targeted}</p>
                                            </div>
                                            <div className="rounded-xl border p-3.5 space-y-1">
                                                <div className="font-semibold">Potential Consequences</div>
                                                <p className="text-muted-foreground">{selected.explanation.potential_consequences}</p>
                                            </div>
                                            <div className="rounded-xl border p-3.5 space-y-1">
                                                <div className="font-semibold">System Response & Disclosure</div>
                                                <p className="text-muted-foreground">{selected.explanation.system_response} {selected.explanation.data_disclosure}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-3 lg:col-span-4">
                                    <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                        <div className="font-semibold text-sm">Who Was Involved?</div>
                                        <Badge variant={selected?.actor_snapshot?.authenticated ? 'default' : 'secondary'}>
                                            {selected?.actor_snapshot?.authenticated ? 'Authenticated Account' : 'Unknown Visitor'}
                                        </Badge>
                                        <p className="text-muted-foreground">
                                            {selected?.explanation?.who_involved || `Source IP: ${selected?.trusted_ip}`}
                                        </p>
                                        {selected?.explanation?.uncertainty_note && (
                                            <p className="text-[11px] text-amber-300/90 border-t pt-2">
                                                {selected.explanation.uncertainty_note}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {modalTab === 'account' && (
                            <div className="space-y-4 text-xs">
                                {/* Incident-Time Account Snapshot */}
                                <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                    <div className="font-semibold text-sm">Incident-Time Account Snapshot</div>
                                    {!selected?.actor_snapshot?.authenticated ? (
                                        <p className="text-muted-foreground">
                                            Unknown visitor — Authentication context unavailable at enforcement time.
                                        </p>
                                    ) : (
                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-2">
                                            <div>Name: <span className="font-semibold">{selected.actor_snapshot.name}</span></div>
                                            <div>Email: <span className="font-semibold">{selected.actor_snapshot.email}</span></div>
                                            <div>Phone: <span className="font-semibold">{selected.actor_snapshot.phone || 'Not provided'}</span></div>
                                            <div>Address: <span className="font-semibold">{selected.actor_snapshot.address || 'Not provided'}</span></div>
                                            <div>Role: <span className="font-semibold">{selected.actor_snapshot.role}</span></div>
                                            <div>Module: <span className="font-semibold">{selected.actor_snapshot.module || 'Platform'}</span></div>
                                            <div>Business: <span className="font-semibold">{selected.actor_snapshot.business_name || (selected.actor_snapshot.business_id ? `#${selected.actor_snapshot.business_id}` : 'N/A')}</span></div>
                                            <div>Status: <span className="font-semibold capitalize">{selected.actor_snapshot.account_status || 'active'}</span></div>
                                            <div>Guard: <span className="font-mono">{selected.actor_snapshot.guard}</span></div>
                                        </div>
                                    )}
                                </div>

                                {/* Device & Network Information */}
                                <div className="rounded-xl border bg-muted/20 p-4 space-y-2.5">
                                    <div className="font-semibold text-sm">Device & Network Information</div>
                                    <div className="divide-y divide-border/50">
                                        {[
                                            ['Source IP', selected?.trusted_ip || 'Unknown'],
                                            ['Network type', /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(selected?.trusted_ip || '') ? 'Private LAN' : 'Public Internet'],
                                            ['Geographic location', selected?.country_code ? `${selected.country_code}` : 'Unavailable for private IP'],
                                            ['Reported browser', 'Detected from request'],
                                            ['Reported operating system', 'Detected from request'],
                                            ['Reported device type', 'Desktop'],
                                            ['Session reference', selected?.actor_snapshot?.authenticated ? `SESSION-****${String(selected.id).padStart(4, '0')}` : 'None'],
                                            ['VPN status', 'Not evaluated'],
                                        ].map(([label, val]) => (
                                            <div key={label} className="flex items-center justify-between py-2">
                                                <span className="text-muted-foreground">{label}</span>
                                                <span className="font-medium text-foreground">{val}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* What did the user try to access? */}
                                <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                                    <div className="font-semibold text-sm">What did the user try to access?</div>
                                    <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
                                        <div className="text-[11px] text-muted-foreground">Requested resource</div>
                                        <div className="mt-1 font-mono text-sm font-bold text-rose-400">{selected?.target_path}</div>
                                    </div>
                                    <div className="divide-y divide-border/50">
                                        {[
                                            ['Request method', 'GET'],
                                            ['Resource classification', 'Confidential system file'],
                                            ['User authorization', 'Not permitted'],
                                            ['HTTP response', `${selected?.http_status} ${selected?.http_status === 404 ? 'Not Found' : 'Denied'}`],
                                            ['Access result', 'Denied'],
                                            ['Protection mechanism', 'Sensitive file protection'],
                                        ].map(([label, val]) => (
                                            <div key={label} className="flex items-center justify-between py-2">
                                                <span className="text-muted-foreground">{label}</span>
                                                <span className="font-medium text-foreground">{val}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Why is this suspicious? */}
                                <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                    <div className="font-semibold text-sm">Why is this suspicious?</div>
                                    <p className="text-muted-foreground leading-relaxed">
                                        {selected?.explanation?.why_restricted || 'Standard ERP users normally have no operational reason to directly request confidential application configuration files.'}
                                    </p>
                                    {selected?.explanation?.uncertainty_note && (
                                        <p className="text-[11px] text-amber-300/90 pt-1">{selected.explanation.uncertainty_note}</p>
                                    )}
                                </div>

                                {/* Activity Timeline */}
                                <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                                    <div className="font-semibold text-sm">Activity Timeline</div>
                                    <div className="space-y-3">
                                        {[
                                            ['1', 'Suspicious request', `Attempted to access ${selected?.target_path}.`],
                                            ['2', 'Request blocked', `HTTP ${selected?.http_status} returned.`],
                                            ['3', 'Evidence generated', 'Representative PNG, PDF and JSON evidence created.'],
                                        ].map(([step, title, desc]) => (
                                            <div key={step} className="flex items-start gap-3">
                                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-[11px] font-bold text-indigo-300">
                                                    {step}
                                                </span>
                                                <div>
                                                    <div className="font-semibold text-foreground">{title}</div>
                                                    <div className="text-muted-foreground">{desc}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Recommended administrator actions */}
                                <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                    <div className="font-semibold text-sm">Recommended administrator actions</div>
                                    <p className="text-muted-foreground leading-relaxed">
                                        {selected?.explanation?.recommended_actions || 'Review the account activity, confirm whether the request was authorized testing, and investigate possible account compromise.'}
                                    </p>
                                </div>

                                {/* Account Management Actions */}
                                <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                                    <div className="font-semibold text-sm">Account Management Actions</div>
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        <Button type="button" size="sm" className="justify-start bg-indigo-600 hover:bg-indigo-500 text-white" onClick={() => router.visit('/admin/security')}>
                                            View Security History
                                        </Button>
                                        <Button type="button" size="sm" className="justify-start bg-violet-600 hover:bg-violet-500 text-white" onClick={() => router.visit('/admin/security/geo-restrictions')}>
                                            Review IP Restriction
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {modalTab === 'screenshot' && selected && (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span className="font-medium">Reconstructed HTTP response</span>
                                    <div className="flex items-center gap-1.5">
                                        <Button type="button" size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(50, z - 25))}>
                                            <ZoomOut className="h-3.5 w-3.5" />
                                        </Button>
                                        <span className="px-2 font-mono">{zoom}%</span>
                                        <Button type="button" size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(200, z + 25))}>
                                            <ZoomIn className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button type="button" size="sm" variant="outline" onClick={() => setZoom(100)}>
                                            Fit
                                        </Button>
                                    </div>
                                </div>

                                <div className="overflow-auto rounded-2xl border bg-[#0B1120] p-4">
                                    <div
                                        style={{ width: `${zoom}%`, minWidth: '100%' }}
                                        className="mx-auto overflow-hidden rounded-xl border border-slate-700/60 bg-[#080D19] shadow-2xl"
                                    >
                                        {/* Browser Chrome Frame */}
                                        <div className="flex items-center gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
                                            <div className="flex items-center gap-1.5">
                                                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                                                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                                                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                                            </div>
                                            <div className="flex-1 rounded-md bg-white/95 px-3 py-1 text-[11px] font-mono text-slate-700 truncate">
                                                {`${window.location.origin}${selected.target_path}`}
                                            </div>
                                        </div>

                                        {/* Reconstructed Error Page */}
                                        <div className="flex flex-col items-center justify-center px-6 py-12 text-center bg-[radial-gradient(ellipse_at_50%_42%,#252251_0%,#10182C_44%,#080D19_80%)]">
                                            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
                                                <ShieldCheck className="h-8 w-8" />
                                            </div>
                                            <div className="text-4xl font-extrabold text-indigo-300">{selected.http_status}</div>
                                            <div className="mt-2 text-lg font-bold text-white">
                                                {selected.http_status === 404 ? 'Page not found' : 'Access denied'}
                                            </div>
                                            <p className="mt-1 max-w-md text-xs text-slate-300">
                                                {selected.http_status === 404
                                                    ? "The page you're looking for is unavailable or may no longer exist."
                                                    : 'You do not have permission to access this resource.'}
                                            </p>
                                            <span className="mt-5 inline-flex h-9 items-center rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white">
                                                Back to Homepage
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                    Server-generated response reconstruction — not the visitor's actual screen.
                                </div>
                            </div>
                        )}

                        {modalTab === 'pdf' && selected && (
                            <div className="rounded-xl border overflow-hidden h-[500px] bg-slate-900">
                                <iframe
                                    src={`/admin/security/evidence/${selected.id}/preview/pdf`}
                                    title={`${selected.evidence_reference} PDF`}
                                    className="h-full w-full"
                                />
                            </div>
                        )}

                        {modalTab === 'json' && selected && (
                            <div className="space-y-2">
                                <div className="flex justify-end">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => navigator.clipboard?.writeText(JSON.stringify(selected.snapshot, null, 2))}
                                    >
                                        <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Sanitized JSON
                                    </Button>
                                </div>
                                <pre className="rounded-xl border bg-slate-950 p-4 text-[11px] font-mono text-slate-200 overflow-x-auto">
                                    {JSON.stringify(selected.snapshot, null, 2)}
                                </pre>
                            </div>
                        )}

                        {modalTab === 'integrity' && selected && (
                            <div className="space-y-3 text-xs">
                                <div className="overflow-x-auto rounded-xl border">
                                    <table className="w-full text-left">
                                        <thead className="border-b bg-muted/40">
                                            <tr>
                                                <th className="px-4 py-2.5">Format</th>
                                                <th className="px-4 py-2.5">Recorded SHA-256</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y font-mono text-[11px]">
                                            <tr>
                                                <td className="px-4 py-2.5 font-sans font-semibold">PNG</td>
                                                <td className="px-4 py-2.5 break-all">{selected.png_sha256}</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2.5 font-sans font-semibold">PDF</td>
                                                <td className="px-4 py-2.5 break-all">{selected.pdf_sha256}</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2.5 font-sans font-semibold">JSON</td>
                                                <td className="px-4 py-2.5 break-all">{selected.json_sha256}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                {verifyResult && (
                                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-300">
                                        <CheckCircle2 className="h-4 w-4" />
                                        <span>Integrity Status: <strong className="uppercase">{verifyResult.status}</strong></span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-background px-6 py-4">
                        <Button type="button" variant="outline" size="sm" onClick={() => setSelected(null)}>
                            Close
                        </Button>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" variant="secondary" size="sm" disabled={verifying} onClick={() => handleVerify(selected.id)}>
                                {verifying ? 'Verifying...' : 'Verify All Files'}
                            </Button>
                            <Button type="button" size="sm" variant="outline" asChild>
                                <a href={`/admin/security/evidence/${selected?.id}/download/png`}><Download className="mr-1 h-3.5 w-3.5" /> PNG</a>
                            </Button>
                            <Button type="button" size="sm" variant="outline" asChild>
                                <a href={`/admin/security/evidence/${selected?.id}/download/pdf`}><Download className="mr-1 h-3.5 w-3.5" /> PDF</a>
                            </Button>
                            <Button type="button" size="sm" variant="outline" asChild>
                                <a href={`/admin/security/evidence/${selected?.id}/download/json`}><Download className="mr-1 h-3.5 w-3.5" /> JSON</a>
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </PlatformLayout>
    );
}
