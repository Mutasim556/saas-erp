import { Head, router } from '@inertiajs/react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import {
    AlertTriangle,
    Download,
    Globe,
    Maximize2,
    Minimize2,
    RefreshCw,
    RotateCcw,
    Settings,
    ShieldAlert,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { feature } from 'topojson-client';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import PlatformLayout from '@/platform/layouts/PlatformLayout';

const NET_COLORS: Record<string, string> = {
    Loopback: '#7C3AED',
    'Private LAN': '#0F766E',
    'Public IP — Geographic Location Resolved': '#0369A1',
    'Public IP — Geographic Location Unknown': '#475569',
};

export default function ThreatMap({
    admin,
    kpis,
    geoipReady,
    byCountry = [],
    networkClassification = [],
    incidents = [],
}: any) {
    const [zoom, setZoom] = useState(1);
    const [fullscreen, setFullscreen] = useState(false);
    const [classFilter, setClassFilter] = useState<string>('all');
    const [hoveredCountry, setHoveredCountry] = useState<{ name: string; count: number } | null>(null);
    const [selectedCountry, setSelectedCountry] = useState<{ name: string; count: number } | null>(null);

    const countryPaths = useMemo(() => {
        const geo = feature(countriesAtlas as any, (countriesAtlas as any).objects.countries) as any;
        const projection = geoNaturalEarth1().fitSize([980, 480], geo);
        const pathGen = geoPath().projection(projection);
        return (geo.features || []).map((f: any, idx: number) => ({
            id: f.id ?? idx,
            name: f.properties?.name || 'Unknown',
            d: pathGen(f) || '',
        }));
    }, []);

    const filteredIncidents = incidents.filter((inc: any) =>
        classFilter === 'all' ? true : inc.network_classification === classFilter,
    );

    const kpiCards = [
        { label: 'Restricted Attempts', value: kpis?.restricted_attempts ?? 0, gradient: 'from-[#4C0519] to-[#BE123C]', filter: 'all' },
        { label: 'Grouped Incidents', value: kpis?.grouped_incidents ?? 0, gradient: 'from-[#1E1B4B] to-[#4338CA]', filter: 'all' },
        { label: 'Resolved Countries', value: kpis?.resolved_countries ?? 0, gradient: 'from-[#082F49] to-[#0369A1]', filter: 'Public IP — Geographic Location Resolved' },
        { label: 'Localhost Attempts', value: kpis?.localhost_attempts ?? 0, gradient: 'from-[#2E1065] to-[#7C3AED]', filter: 'Loopback' },
        { label: 'Private LAN Attempts', value: kpis?.private_lan_attempts ?? 0, gradient: 'from-[#134E4A] to-[#0F766E]', filter: 'Private LAN' },
        { label: 'Unresolved Public IPs', value: kpis?.unresolved_public_attempts ?? 0, gradient: 'from-[#1E293B] to-[#475569]', filter: 'Public IP — Geographic Location Unknown' },
    ];

    return (
        <PlatformLayout admin={admin} title="Geographic Threat Map">
            <Head title="Geographic Threat Map" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Hero */}
                <div className="rounded-2xl bg-[linear-gradient(115deg,#172554_0%,#312E81_48%,#4338CA_78%,#6366F1_100%)] p-6 text-white shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                SEC007.3 · GEOGRAPHIC INTELLIGENCE
                            </div>
                            <h1 className="text-2xl font-bold sm:text-[30px]">Geographic Threat Map</h1>
                            <p className="text-sm text-indigo-100">
                                Investigate estimated network origins, geographic restrictions, and recorded security incidents.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="secondary" onClick={() => router.reload()}>
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Refresh
                            </Button>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/geo-restrictions')}>
                                View Geographic Policies
                            </Button>
                            <a
                                href="/admin/security/reports/export"
                                className="inline-flex items-center rounded-md bg-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/25"
                            >
                                <Download className="mr-2 h-4 w-4" />
                                Export Report
                            </a>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/geo-restrictions')}>
                                <Settings className="mr-2 h-4 w-4" />
                                GeoIP Settings
                            </Button>
                        </div>
                    </div>
                </div>

                {/* GeoIP Provider Readiness Banner */}
                <div className="rounded-2xl border bg-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                        {geoipReady ? (
                            <Globe className="h-4 w-4 text-emerald-400" />
                        ) : (
                            <AlertTriangle className="h-4 w-4 text-amber-400" />
                        )}
                        <span>
                            <strong>GeoIP Provider:</strong>{' '}
                            {geoipReady
                                ? 'MaxMind GeoLite2 Country database is installed and ready.'
                                : 'Setup Required — GeoLite2 Country database (.mmdb) is not installed. Loopback and Private LAN addresses are classified locally.'}
                        </span>
                    </div>
                    <Badge variant={geoipReady ? 'default' : 'secondary'}>
                        {geoipReady ? 'Operational' : 'Setup Required'}
                    </Badge>
                </div>

                {/* Six Geographic KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((card) => (
                        <button
                            key={card.label}
                            type="button"
                            onClick={() => setClassFilter(card.filter)}
                            className={`text-left rounded-2xl bg-gradient-to-br ${card.gradient} p-4 text-white shadow-md min-h-[112px] flex flex-col justify-between hover:scale-[1.01] transition`}
                        >
                            <span className="text-xs font-medium text-white/85">{card.label}</span>
                            <div className="text-3xl font-extrabold tracking-tight">{card.value}</div>
                        </button>
                    ))}
                </div>

                {/* World Map & Network Classification */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className={`${fullscreen ? 'fixed inset-4 z-50' : 'lg:col-span-8'} rounded-2xl border bg-card p-5 flex flex-col space-y-3`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-semibold">
                                <Globe className="h-4 w-4 text-indigo-400" />
                                Interactive World Map
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Button type="button" size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(1, z - 0.25))}>
                                    <ZoomOut className="h-3.5 w-3.5" />
                                </Button>
                                <span className="px-2 text-xs font-mono">{Math.round(zoom * 100)}%</span>
                                <Button type="button" size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}>
                                    <ZoomIn className="h-3.5 w-3.5" />
                                </Button>
                                <Button type="button" size="sm" variant="outline" onClick={() => setZoom(1)}>
                                    <RotateCcw className="h-3.5 w-3.5" />
                                </Button>
                                <Button type="button" size="sm" variant="outline" onClick={() => setFullscreen((f) => !f)}>
                                    {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                                </Button>
                            </div>
                        </div>

                        <div className="relative flex-1 min-h-[420px] overflow-hidden rounded-xl border bg-[#0F172A] flex items-center justify-center">
                            <svg
                                viewBox="0 0 980 480"
                                style={{ transform: `scale(${zoom})`, transition: 'transform 180ms ease' }}
                                className="w-full h-full select-none"
                            >
                                <rect width="980" height="480" fill="#0F172A" />
                                <g>
                                    {countryPaths.map((c: any) => {
                                        const isSelected = selectedCountry?.name === c.name;
                                        const isHovered = hoveredCountry?.name === c.name;
                                        return (
                                            <path
                                                key={c.id}
                                                d={c.d}
                                                fill={isHovered ? '#475569' : '#334155'}
                                                stroke={isSelected ? '#A5B4FC' : isHovered ? '#818CF8' : '#475569'}
                                                strokeWidth={isSelected ? 1.5 : 0.5}
                                                className="cursor-pointer transition-colors"
                                                onMouseEnter={() => setHoveredCountry({ name: c.name, count: 0 })}
                                                onMouseLeave={() => setHoveredCountry(null)}
                                                onClick={() => setSelectedCountry({ name: c.name, count: 0 })}
                                            />
                                        );
                                    })}
                                </g>
                            </svg>

                            {hoveredCountry && (
                                <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs text-slate-100 shadow-lg">
                                    <div className="font-semibold">{hoveredCountry.name}</div>
                                    <div className="text-slate-400">No recorded incidents in the selected period</div>
                                </div>
                            )}

                            {selectedCountry && (
                                <div className="absolute top-3 right-3 rounded-lg border border-indigo-500/40 bg-slate-900/95 px-3 py-2 text-xs text-slate-100 shadow-lg flex items-center gap-3">
                                    <div>
                                        <div className="font-semibold">{selectedCountry.name}</div>
                                        <div className="text-slate-400">0 grouped incidents · 0 attempts</div>
                                    </div>
                                    <button type="button" className="text-slate-400 hover:text-white" onClick={() => setSelectedCountry(null)}>
                                        ✕
                                    </button>
                                </div>
                            )}

                            {byCountry.length === 0 && (
                                <div className="absolute bottom-4 left-4 right-4 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-xs text-slate-200 flex items-center justify-between">
                                    <span>No geographically resolvable incidents in the selected period. All recorded attempts originated from Loopback / Private LAN.</span>
                                    <Badge variant="outline" className="text-indigo-300 border-indigo-400/40">
                                        {kpis?.localhost_attempts ?? 0} Loopback
                                    </Badge>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="lg:col-span-4 rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-base font-semibold">Network Classification</h2>
                        <div className="h-[240px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={networkClassification} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                                        {networkClassification.map((entry: any) => (
                                            <Cell key={entry.name} fill={NET_COLORS[entry.name] || '#6366F1'} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="space-y-1.5 text-xs">
                            {networkClassification.map((n: any) => (
                                <div key={n.name} className="flex items-center justify-between">
                                    <span className="text-muted-foreground truncate">{n.name}</span>
                                    <span className="font-bold">{n.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Geographic Incident Directory */}
                <div className="rounded-2xl border bg-card p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Geographic Incident Directory ({filteredIncidents.length})</h2>
                        {classFilter !== 'all' && (
                            <Button type="button" size="sm" variant="outline" onClick={() => setClassFilter('all')}>
                                Clear Filter ({classFilter})
                            </Button>
                        )}
                    </div>
                    <div className="divide-y text-xs">
                        {filteredIncidents.map((inc: any) => (
                            <div key={inc.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                                        <span className="font-mono font-semibold">{inc.incident_reference}</span>
                                        <span className="font-mono">{inc.trusted_ip}</span>
                                        <Badge variant="outline">{inc.network_classification}</Badge>
                                        <Badge variant="secondary">{inc.attempt_count}x</Badge>
                                    </div>
                                    <div className="text-muted-foreground">
                                        Target: <span className="font-mono text-rose-400">{inc.target_path}</span> · Country: {inc.country_code || 'N/A (Local/Private)'}
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => router.visit(`/admin/security/evidence?incident=${encodeURIComponent(inc.incident_reference)}`)}
                                >
                                    Investigate
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </PlatformLayout>
    );
}
