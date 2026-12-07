import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Database,
    ExternalLink,
    Globe,
    KeyRound,
    Search,
    ShieldCheck,
    Upload,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PlatformLayout from '@/platform/layouts/PlatformLayout';

export default function GeoIpProvider({ admin, kpis, credentials, databases = [], policies = [] }: any) {
    const [lookupIp, setLookupIp] = useState('127.0.0.1');
    const [lookupResult, setLookupResult] = useState<any>(null);

    const credForm = useForm({
        account_id: credentials?.account_id || '',
        license_key: '',
    });

    const uploadForm = useForm<{ edition: string; file: File | null }>({
        edition: 'Country',
        file: null,
    });

    const runLookup = async () => {
        const token = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/admin/security/geo-restrictions/provider/lookup', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': token,
                Accept: 'application/json',
            },
            body: JSON.stringify({ ip: lookupIp }),
        });
        if (res.ok) {
            setLookupResult(await res.json());
        }
    };

    const kpiCards = [
        { label: 'Installed Databases', value: `${kpis.installed_databases ?? 0}/3`, gradient: 'from-[#1E1B4B] to-[#4338CA]' },
        { label: 'Required Ready', value: kpis.required_ready, gradient: 'from-[#082F49] to-[#0369A1]' },
        { label: 'Provider Config', value: kpis.provider_configured, gradient: 'from-[#2E1065] to-[#7C3AED]' },
        { label: 'Latest Update', value: kpis.latest_update, gradient: 'from-[#134E4A] to-[#0F766E]' },
        { label: 'Lookup Verification', value: kpis.lookup_verification, gradient: 'from-[#022C22] to-[#047857]' },
        { label: 'Effective Enforcement', value: kpis.effective_enforcement, gradient: 'from-[#451A03] to-[#B45309]' },
    ];

    return (
        <PlatformLayout admin={admin} title="MaxMind GeoLite2 Provider Setup">
            <Head title="MaxMind GeoLite2 Provider Setup" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Hero */}
                <div className="rounded-2xl bg-[linear-gradient(115deg,#172554_0%,#312E81_48%,#4338CA_78%,#6366F1_100%)] p-6 text-white shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
                                SEC007.5 · GEOIP PROVIDER SETUP WIZARD
                            </div>
                            <h1 className="text-2xl font-bold sm:text-[28px]">MaxMind GeoLite2 Provider</h1>
                            <p className="text-sm text-indigo-100">
                                Configure MaxMind credentials, install local MMDB databases, verify IP lookups, and review policy safety.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <a
                                href="https://www.maxmind.com/en/geolite2/signup"
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center rounded-md bg-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/25"
                            >
                                Free MaxMind Account
                                <ExternalLink className="ml-2 h-3.5 w-3.5" />
                            </a>
                            <Button type="button" variant="secondary" onClick={() => router.visit('/admin/security/geo-restrictions')}>
                                Geographic Policies
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Six KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((card) => (
                        <div
                            key={card.label}
                            className={`rounded-2xl bg-gradient-to-br ${card.gradient} p-4 text-white shadow-md min-h-[108px] flex flex-col justify-between`}
                        >
                            <span className="text-xs font-medium text-white/85">{card.label}</span>
                            <div className="text-xl font-extrabold tracking-tight truncate">{card.value}</div>
                        </div>
                    ))}
                </div>

                {/* Credentials & Manual Offline Upload */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-6 rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex items-center gap-2 font-semibold">
                            <KeyRound className="h-4 w-4 text-indigo-400" />
                            MaxMind Account Credentials
                        </div>
                        <p className="text-xs text-muted-foreground">
                            License keys are encrypted at rest and never returned to the browser. Current key status:{' '}
                            <span className="font-mono font-semibold text-foreground">{credentials?.masked_key}</span>
                        </p>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                credForm.post('/admin/security/geo-restrictions/provider/credentials', {
                                    onSuccess: () => credForm.setData('license_key', ''),
                                });
                            }}
                            className="space-y-3 text-xs"
                        >
                            <Input
                                placeholder="MaxMind Account ID"
                                value={credForm.data.account_id}
                                onChange={(e) => credForm.setData('account_id', e.target.value)}
                            />
                            <Input
                                type="password"
                                placeholder="Write-only License Key (leave blank to keep existing)"
                                value={credForm.data.license_key}
                                onChange={(e) => credForm.setData('license_key', e.target.value)}
                            />
                            <Button type="submit" disabled={credForm.processing}>
                                Save Credentials
                            </Button>
                        </form>
                    </div>

                    <div className="lg:col-span-6 rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex items-center gap-2 font-semibold">
                            <Upload className="h-4 w-4 text-indigo-400" />
                            Manual Offline MMDB Installation
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Upload official <span className="font-mono">.mmdb</span> files directly into private storage (<span className="font-mono">storage/app/private/geoip/</span>).
                        </p>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                uploadForm.post('/admin/security/geo-restrictions/provider/upload', { forceFormData: true });
                            }}
                            className="space-y-3 text-xs"
                        >
                            <select
                                className="h-10 w-full rounded-md border bg-background px-3"
                                value={uploadForm.data.edition}
                                onChange={(e) => uploadForm.setData('edition', e.target.value)}
                            >
                                <option value="Country">GeoLite2-Country.mmdb (Required)</option>
                                <option value="City">GeoLite2-City.mmdb (Optional)</option>
                                <option value="ASN">GeoLite2-ASN.mmdb (Optional)</option>
                            </select>
                            <Input
                                type="file"
                                accept=".mmdb"
                                onChange={(e) => uploadForm.setData('file', e.target.files?.[0] || null)}
                            />
                            <Button type="submit" disabled={uploadForm.processing || !uploadForm.data.file}>
                                Upload &amp; Install MMDB
                            </Button>
                        </form>
                    </div>
                </div>

                {/* Database Details Cards */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                    {databases.map((db: any) => (
                        <div key={db.edition} className="rounded-2xl border bg-card p-5 space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 font-semibold text-sm">
                                    <Database className="h-4 w-4 text-indigo-400" />
                                    {db.edition}
                                </div>
                                <Badge variant={db.installed ? 'default' : 'secondary'}>
                                    {db.status}
                                </Badge>
                            </div>
                            <p className="text-muted-foreground">{db.purpose}</p>
                            <div className="pt-2 border-t text-muted-foreground space-y-1">
                                <div>Size: {db.installed ? `${Math.round(db.size_bytes / 1024)} KB` : 'Not installed'}</div>
                                <div>Updated: {db.updated_at || 'Never'}</div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* IP Lookup Simulator & Policy Safety Review */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-6 rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex items-center gap-2 font-semibold">
                            <Globe className="h-4 w-4 text-indigo-400" />
                            Authorized IP Lookup Simulator
                        </div>
                        <div className="flex gap-2">
                            <Input
                                placeholder="Enter IPv4 or IPv6 address (e.g. 127.0.0.1 or 8.8.8.8)"
                                value={lookupIp}
                                onChange={(e) => setLookupIp(e.target.value)}
                            />
                            <Button type="button" onClick={runLookup}>
                                <Search className="mr-2 h-4 w-4" />
                                Lookup
                            </Button>
                        </div>
                        {lookupResult && (
                            <div className="rounded-xl border bg-muted/20 p-4 text-xs space-y-1">
                                <div>IP: <span className="font-mono font-semibold">{lookupResult.ip}</span></div>
                                <div>Classification: <span className="font-semibold">{lookupResult.classification}</span></div>
                                {lookupResult.country && <div>Country: <span className="font-semibold">{lookupResult.country} ({lookupResult.country_code})</span></div>}
                                <div className="text-muted-foreground">{lookupResult.message}</div>
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-6 rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex items-center gap-2 font-semibold">
                            <ShieldCheck className="h-4 w-4 text-emerald-400" />
                            Effective Policy Safety Review ({policies.length})
                        </div>
                        {policies.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No geographic policies configured.</p>
                        ) : (
                            <div className="divide-y text-xs">
                                {policies.map((p: any) => (
                                    <div key={p.id} className="py-2.5 flex items-center justify-between">
                                        <div>
                                            <div className="font-semibold">{p.name}</div>
                                            <div className="text-muted-foreground">Mode: {p.mode} · Status: {p.status}</div>
                                        </div>
                                        {p.status === 'active' && kpis.required_ready !== 'Ready' ? (
                                            <Badge variant="secondary" className="bg-amber-500/20 text-amber-400">
                                                <AlertTriangle className="mr-1 h-3 w-3" />
                                                Degraded (No Country DB)
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline">
                                                <CheckCircle2 className="mr-1 h-3 w-3 text-emerald-400" />
                                                {p.status}
                                            </Badge>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </PlatformLayout>
    );
}
