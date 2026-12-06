import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useDateTime } from '@/hooks/use-date-time';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import {
    Clock3,
    LogOut,
    Monitor,
    MonitorSmartphone,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    ShieldX,
    Smartphone,
    Tablet,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';

interface SessionRow {
    public_ref: string;
    user_id: number;
    user_name: string;
    user_email: string;
    ip_address: string;
    device_type: 'desktop' | 'mobile' | 'tablet' | 'unknown';
    browser: string;
    os: string;
    last_activity: string;
    is_current: boolean;
    status: string;
    can_revoke: boolean;
}

interface Props {
    sessions: SessionRow[];
    kpis: {
        active_sessions: number;
        authenticated_users: number;
        my_sessions: number;
        other_sessions: number;
        expired_sessions: number;
        revoked_sessions: number;
    };
}

export default function ActiveSessions({ sessions, kpis }: Props) {
    const { formatDateTime } = useDateTime();
    const { t } = useLocalization();
    const [confirmRef, setConfirmRef] = useState<SessionRow | null>(null);
    const [revoking, setRevoking] = useState(false);

    const currentSession = sessions.find((s) => s.is_current) ?? null;

    const handleRevoke = (ref: string) => {
        setRevoking(true);
        router.post(
            `/grocery/security/sessions/${ref}/revoke`,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setRevoking(false);
                    setConfirmRef(null);
                },
            },
        );
    };

    const handleRevokeOthers = () => {
        router.post('/grocery/security/sessions/revoke-others', {}, { preserveScroll: true });
    };

    const DeviceIcon = (type: string) => {
        if (type === 'mobile') return Smartphone;
        if (type === 'tablet') return Tablet;
        return Monitor;
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: t('sessions.title'), href: '/grocery/security/sessions' },
            ]}
        >
            <Head title={t('sessions.title')} />
            <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                            style={{ background: 'linear-gradient(135deg, #075985 0%, #0369A1 100%)' }}
                        >
                            <MonitorSmartphone className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('sessions.title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">{t('sessions.subtitle')}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => router.reload()}>
                            <RefreshCw className="mr-1.5 h-4 w-4" />
                            Refresh
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/security/login-history">{t('login_history.title')}</Link>
                        </Button>
                        {kpis.my_sessions > 1 && (
                            <Button variant="destructive" size="sm" onClick={handleRevokeOthers}>
                                <LogOut className="mr-1.5 h-4 w-4" />
                                Sign Out Other Sessions
                            </Button>
                        )}
                    </div>
                </div>

                {/* 6 KPI Cards */}
                <MetricCardGrid columns={3}>
                    <MetricCard title={t('sessions.title')} value={kpis.active_sessions} icon={MonitorSmartphone} variant="blue" />
                    <MetricCard title="Authenticated Users" value={kpis.authenticated_users} icon={Users} variant="indigo" />
                    <MetricCard title="My Active Sessions" value={kpis.my_sessions} icon={UserCheck} variant="emerald" />
                    <MetricCard title="Other Users' Sessions" value={kpis.other_sessions} icon={Monitor} variant="teal" />
                    <MetricCard title="Expired Sessions" value={kpis.expired_sessions} icon={Clock3} variant="amber" />
                    <MetricCard title="Revoked Sessions" value={kpis.revoked_sessions} icon={ShieldX} variant="violet" />
                </MetricCardGrid>

                {/* Current Browser Session Card */}
                {currentSession && (
                    <div
                        className="flex flex-col justify-between gap-4 rounded-[14px] p-6 text-white sm:flex-row sm:items-center"
                        style={{ background: 'linear-gradient(135deg, #064E3B 0%, #115E59 100%)' }}
                    >
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs font-medium text-teal-200">
                                <ShieldCheck className="h-4 w-4" />
                                {t('sessions.your_current')}
                            </div>
                            <h2 className="text-lg font-semibold">
                                {currentSession.user_name} ({currentSession.user_email})
                            </h2>
                            <p className="text-xs text-teal-100">
                                {currentSession.browser} on {currentSession.os} · {currentSession.device_type} · {currentSession.public_ref}
                            </p>
                        </div>
                        <div className="text-xs text-teal-100 sm:text-right">
                            <div>{t('sessions.last_activity')}: {formatDateTime(currentSession.last_activity)}</div>
                            <div className="mt-1 inline-flex rounded-full bg-white/15 px-2.5 py-0.5 font-medium text-white">
                                {t('sessions.current_session')}
                            </div>
                        </div>
                    </div>
                )}

                {/* Sessions List */}
                <Card className="rounded-[14px]">
                    <CardHeader>
                        <CardTitle className="text-base">{t('sessions.title')}</CardTitle>
                        <CardDescription>
                            Opaque public session references are shown; raw session tokens are never exposed.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {sessions.length === 0 ? (
                            <div className="py-10 text-center text-sm text-muted-foreground">
                                No active authenticated sessions found.
                            </div>
                        ) : (
                            <div className="divide-y">
                                {sessions.map((s) => {
                                    const Icon = DeviceIcon(s.device_type);
                                    return (
                                        <div
                                            key={s.public_ref}
                                            className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                                    <Icon className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-sm font-semibold">{s.user_name}</span>
                                                        <span className="font-mono text-xs text-muted-foreground">{s.public_ref}</span>
                                                        {s.is_current && (
                                                            <Badge variant="secondary" className="text-[11px]">
                                                                {t('sessions.current_session')}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {s.browser} · {s.os} · {s.ip_address}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-3">
                                                <span className="text-xs text-muted-foreground">
                                                    {t('sessions.last_activity')}: {formatDateTime(s.last_activity)}
                                                </span>
                                                {s.can_revoke && (
                                                    <Button
                                                        variant="destructive"
                                                        size="sm"
                                                        onClick={() => setConfirmRef(s)}
                                                    >
                                                        {t('sessions.revoke')}
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Revocation Confirmation Modal */}
                {confirmRef && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-[480px] rounded-2xl border bg-card p-6 shadow-xl">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                                    <ShieldAlert className="h-5 w-5" />
                                </div>
                                <h3 className="text-lg font-semibold">Revoke Session?</h3>
                            </div>
                            <p className="mt-3 text-sm text-muted-foreground">
                                This will immediately terminate session <span className="font-mono font-medium">{confirmRef.public_ref}</span> for{' '}
                                <span className="font-medium text-foreground">{confirmRef.user_name}</span>.
                            </p>
                            <div className="mt-5 flex justify-end gap-2">
                                <Button variant="outline" size="sm" onClick={() => setConfirmRef(null)} disabled={revoking}>
                                    Cancel
                                </Button>
                                <Button
                                    variant="destructive"
                                    size="sm"
                                    disabled={revoking}
                                    onClick={() => handleRevoke(confirmRef.public_ref)}
                                >
                                    {revoking ? 'Revoking...' : 'Confirm Revocation'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
