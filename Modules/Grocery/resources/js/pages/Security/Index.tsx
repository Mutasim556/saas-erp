import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useDateTime } from '@/hooks/use-date-time';
import { useLocalization } from '@/hooks/use-localization';
import { ShieldCheck, ShieldAlert, MonitorSmartphone, LogOut, BellRing, Mail, Settings } from 'lucide-react';

export default function SecurityCenterIndex({ dashboard }: { dashboard: any }) {
    const { formatDateTime } = useDateTime();
    const { t } = useLocalization();
    const kpis = dashboard?.kpis ?? {};
    const recent = dashboard?.recent_logins ?? [];

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Security Center', href: '/grocery/security' }]}>
            <Head title={t('security.title')} />
            <div className="space-y-5 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('security.title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                {t('security.subtitle')}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link href="/grocery/security/sessions">
                            <Button variant="outline" size="sm">Active Sessions</Button>
                        </Link>
                        <Link href="/grocery/security/settings">
                            <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <Settings className="mr-1.5 h-3.5 w-3.5" />
                                Security Settings
                            </Button>
                        </Link>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard title="Successful Logins" value={String(kpis.successful_logins ?? 0)} subtitle="Authenticated events" icon={ShieldCheck} variant="emerald" />
                    <MetricCard title="Failed Attempts" value={String(kpis.failed_attempts ?? 0)} subtitle="Rejected logins" icon={ShieldAlert} variant="rose" />
                    <MetricCard title="Active Sessions" value={String(kpis.active_sessions ?? 0)} subtitle="Current sessions" icon={MonitorSmartphone} variant="blue" />
                    <MetricCard title="Revoked Sessions" value={String(kpis.revoked_sessions ?? 0)} subtitle="Terminated access" icon={LogOut} variant="violet" />
                    <MetricCard title="Security Alerts" value={String(kpis.security_alerts ?? 0)} subtitle="Flagged events" icon={BellRing} variant="amber" />
                    <MetricCard title="Pending Invites" value={String(kpis.pending_invitations ?? 0)} subtitle="Unclaimed accounts" icon={Mail} variant="teal" />
                </MetricCardGrid>

                <div className="rounded-xl border bg-card p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-base font-semibold">Recent Login History</h2>
                        <Link href="/grocery/security/login-history" className="text-xs font-medium text-emerald-600 hover:underline">
                            View Full History →
                        </Link>
                    </div>
                    {recent.length === 0 ? (
                        <p className="py-8 text-center text-xs text-muted-foreground">No login events recorded yet.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2">Event Ref</th>
                                        <th className="px-3 py-2">Identifier</th>
                                        <th className="px-3 py-2">Timestamp</th>
                                        <th className="px-3 py-2">IP Address</th>
                                        <th className="px-3 py-2">Result</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {recent.map((r: any) => (
                                        <tr key={r.id} className="hover:bg-muted/30">
                                            <td className="px-3 py-2 font-mono text-xs">{r.event_ref}</td>
                                            <td className="px-3 py-2 font-medium">{r.identifier}</td>
                                            <td className="px-3 py-2 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                                            <td className="px-3 py-2 font-mono text-xs">{r.ip_address}</td>
                                            <td className="px-3 py-2"><Badge variant={r.result === 'success' ? 'default' : 'destructive'}>{r.result}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
