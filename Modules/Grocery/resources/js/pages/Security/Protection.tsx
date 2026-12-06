import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Database,
    FileWarning,
    Lock,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    ShieldQuestion,
} from 'lucide-react';

interface ControlRow {
    id: string;
    name: string;
    category: string;
    description: string;
    status: string;
    evidence: string;
}

interface EventRow {
    ref: string;
    identifier: string;
    result: string;
    severity: string;
    ip_address: string;
    created_at: string;
}

interface Props {
    kpis: {
        verified_controls: number;
        requires_attention: number;
        unverified_controls: number;
        denied_access: number;
        open_findings: number;
        resolved_findings: number;
    };
    controls: ControlRow[];
    recentEvents: EventRow[];
}

export default function SecurityProtection({ kpis, controls, recentEvents }: Props) {
    const { t } = useLocalization();

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: t('protection.title'), href: '/grocery/security/protection' },
            ]}
        >
            <Head title={t('protection.title')} />
            <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                            style={{ background: 'linear-gradient(135deg, #065F46 0%, #047857 100%)' }}
                        >
                            <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('protection.title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">{t('protection.subtitle')}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => router.reload()}>
                            <RefreshCw className="mr-1.5 h-4 w-4" />
                            Refresh Status
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/security/data-protection">{t('protection.data_title')}</Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/security/security-events">{t('protection.events_title')}</Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid columns={3}>
                    <MetricCard title={t('protection.verified_controls')} value={kpis.verified_controls} icon={ShieldCheck} variant="emerald" />
                    <MetricCard title="Requires Attention" value={kpis.requires_attention} icon={AlertTriangle} variant="amber" />
                    <MetricCard title="Unverified Controls" value={kpis.unverified_controls} icon={ShieldQuestion} variant="slate" />
                    <MetricCard title="Denied Access Events" value={kpis.denied_access} icon={ShieldAlert} variant="rose" />
                    <MetricCard title="Open Findings" value={kpis.open_findings} icon={FileWarning} variant="indigo" />
                    <MetricCard title="Resolved Findings" value={kpis.resolved_findings} icon={CheckCircle2} variant="blue" />
                </MetricCardGrid>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="rounded-[14px] border bg-card p-5 lg:col-span-8">
                        <h2 className="mb-4 text-base font-semibold">Security Control Assessment</h2>
                        <div className="divide-y">
                            {controls.map((c) => (
                                <div key={c.id} className="flex items-start justify-between gap-4 py-3.5">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs text-muted-foreground">{c.id}</span>
                                            <span className="text-sm font-semibold">{c.name}</span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-muted-foreground">{c.description}</p>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">Evidence: {c.evidence}</p>
                                    </div>
                                    <Badge variant={c.status === 'verified' ? 'default' : 'secondary'} className="shrink-0 capitalize">
                                        {c.status.replace('_', ' ')}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-4 lg:col-span-4">
                        <div className="rounded-[14px] border bg-card p-5">
                            <div className="flex items-center gap-2 text-sm font-semibold">
                                <Lock className="h-4 w-4 text-emerald-600" />
                                Access &amp; Data Protection
                            </div>
                            <p className="mt-2 text-xs text-muted-foreground">
                                Multi-tenant isolation, role escalation guards, and private backup storage are enforced on the backend.
                            </p>
                            <div className="mt-4 flex flex-col gap-2">
                                <Button variant="outline" size="sm" asChild>
                                    <Link href="/grocery/permissions/access-review">Effective Access Review</Link>
                                </Button>
                                <Button variant="outline" size="sm" asChild>
                                    <Link href="/grocery/security/sessions">Active Sessions</Link>
                                </Button>
                            </div>
                        </div>

                        <div className="rounded-[14px] border bg-card p-5">
                            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                                <Database className="h-4 w-4 text-indigo-600" />
                                Recent Security Events
                            </div>
                            {recentEvents.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No security events recorded yet.</p>
                            ) : (
                                <div className="divide-y text-xs">
                                    {recentEvents.slice(0, 5).map((e) => (
                                        <div key={e.ref} className="flex justify-between py-2">
                                            <span className="font-mono">{e.ref}</span>
                                            <span className="capitalize">{e.result}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
