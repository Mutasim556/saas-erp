import { Head, router, useForm } from '@inertiajs/react';
import {
    Bell,
    CheckCheck,
    Mail,
    RefreshCw,
    Send,
    Settings2,
    ShieldAlert,
    ShieldCheck,
    Sliders,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PlatformLayout from '@/platform/layouts/PlatformLayout';

interface Props {
    admin: any;
    kpis: {
        total_alerts: number;
        unread_alerts: number;
        smtp_accepted: number;
        pending_deliveries: number;
        failed_deliveries: number;
        critical_incidents: number;
    };
    recentNotifications: any[];
    recentDeliveries: any[];
    rules: any[];
    recipients: any[];
    provider: any;
    settings: Record<string, any>;
}

export default function Notifications({
    admin,
    kpis,
    recentNotifications,
    recentDeliveries,
    rules,
    recipients,
    provider,
}: Props) {
    const [tab, setTab] = useState<'inbox' | 'rules' | 'recipients' | 'provider' | 'deliveries'>('inbox');
    const [testEmail, setTestEmail] = useState('');

    const ruleForm = useForm({
        name: '',
        description: '',
        event_category: 'sensitive_resource',
        min_severity: 'medium',
        outcome: 'denied',
        actor_type: 'any',
        min_attempt_count: 1,
        recipient_group: 'Platform Owner',
        cooldown_minutes: 15,
        escalation_threshold: 10,
    });

    const recipientForm = useForm({
        group_name: 'Platform Owner',
        name: '',
        email: '',
        min_severity: 'high',
    });

    const providerForm = useForm({
        display_name: provider?.display_name || 'Local MailHog / SMTP',
        host: provider?.host || '127.0.0.1',
        port: provider?.port || 1025,
        encryption: provider?.encryption || 'none',
        username: provider?.username || '',
        password: '',
        from_name: provider?.from_name || 'SaaS ERP Security',
        from_email: provider?.from_email || 'security@localhost',
        reply_to: provider?.reply_to || '',
        timeout_seconds: provider?.timeout_seconds || 10,
    });

    const kpiCards = [
        { label: 'Security Alerts', value: kpis.total_alerts, gradient: 'from-[#1E1B4B] to-[#4338CA]' },
        { label: 'Unread Alerts', value: kpis.unread_alerts, gradient: 'from-[#082F49] to-[#0369A1]' },
        { label: 'SMTP Accepted', value: kpis.smtp_accepted, gradient: 'from-[#022C22] to-[#047857]' },
        { label: 'Pending Deliveries', value: kpis.pending_deliveries, gradient: 'from-[#451A03] to-[#B45309]' },
        { label: 'Failed Deliveries', value: kpis.failed_deliveries, gradient: 'from-[#881337] to-[#E11D48]' },
        { label: 'Critical Incidents', value: kpis.critical_incidents, gradient: 'from-[#4C0519] to-[#BE123C]' },
    ];

    return (
        <PlatformLayout admin={admin} title="Security Notifications">
            <Head title="Security Notifications" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Hero */}
                <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#172554,#3730A3,#6366F1)] p-6 text-white shadow-lg">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-indigo-200">
                                <Bell className="h-4 w-4" />
                                SEC006 · Real-Time Security Notifications
                            </div>
                            <h1 className="mt-1 text-2xl font-bold sm:text-[28px]">Security Notification Center</h1>
                            <p className="mt-1 text-sm text-indigo-100">
                                Automated incident alerts, dynamic notification rules, verified recipients, and SMTP delivery tracking.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => router.post('/admin/security/notifications/read-all')}
                            >
                                <CheckCheck className="mr-2 h-4 w-4" />
                                Mark All Read
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Six KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {kpiCards.map((card) => (
                        <div
                            key={card.label}
                            className={`rounded-2xl bg-gradient-to-br ${card.gradient} p-4 text-white shadow-md min-h-[110px] flex flex-col justify-between`}
                        >
                            <div className="text-xs font-medium text-white/80">{card.label}</div>
                            <div className="text-3xl font-extrabold tracking-tight">{card.value}</div>
                        </div>
                    ))}
                </div>

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-1 rounded-xl border bg-muted/40 p-1">
                    {[
                        { key: 'inbox', label: 'Notification Inbox', icon: Bell },
                        { key: 'rules', label: 'Notification Rules', icon: Sliders },
                        { key: 'recipients', label: 'Email Recipients', icon: Users },
                        { key: 'provider', label: 'Email Provider & Test', icon: Mail },
                        { key: 'deliveries', label: 'Delivery History', icon: Settings2 },
                    ].map((item) => {
                        const Icon = item.icon;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setTab(item.key as any)}
                                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
                                    tab === item.key ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {item.label}
                            </button>
                        );
                    })}
                </div>

                {/* Inbox Tab */}
                {tab === 'inbox' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Recent Security Alerts</h2>
                            <span className="text-xs text-muted-foreground">{recentNotifications.length} shown</span>
                        </div>
                        {recentNotifications.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                                No security notifications recorded yet. Normal allowed requests do not generate security alerts.
                            </div>
                        ) : (
                            <div className="divide-y">
                                {recentNotifications.map((n) => (
                                    <div key={n.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant={n.severity === 'critical' ? 'destructive' : 'secondary'}>
                                                    {n.severity}
                                                </Badge>
                                                <span className="font-mono text-xs text-muted-foreground">{n.notification_reference}</span>
                                                <span className="font-semibold text-sm">{n.title}</span>
                                                {!n.read_at && <Badge className="bg-indigo-600 text-white">Unread</Badge>}
                                            </div>
                                            <p className="text-xs text-muted-foreground">{n.summary}</p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            {!n.read_at && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => router.post(`/admin/security/notifications/${n.id}/read`)}
                                                >
                                                    Mark Read
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => router.visit('/admin/security/evidence')}
                                            >
                                                Investigate
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Rules Tab */}
                {tab === 'rules' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="lg:col-span-5 rounded-2xl border bg-card p-5 space-y-4">
                            <h2 className="text-lg font-semibold">Create Notification Rule</h2>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    ruleForm.post('/admin/security/notifications/rules', { onSuccess: () => ruleForm.reset() });
                                }}
                                className="space-y-3 text-xs"
                            >
                                <Input
                                    placeholder="Rule name"
                                    value={ruleForm.data.name}
                                    onChange={(e) => ruleForm.setData('name', e.target.value)}
                                />
                                <div className="grid grid-cols-2 gap-2">
                                    <select
                                        className="h-10 rounded-md border bg-background px-3"
                                        value={ruleForm.data.event_category}
                                        onChange={(e) => ruleForm.setData('event_category', e.target.value)}
                                    >
                                        <option value="all">All Categories</option>
                                        <option value="sensitive_resource">Sensitive Resource</option>
                                        <option value="geographic_restriction">Geographic Restriction</option>
                                    </select>
                                    <select
                                        className="h-10 rounded-md border bg-background px-3"
                                        value={ruleForm.data.min_severity}
                                        onChange={(e) => ruleForm.setData('min_severity', e.target.value)}
                                    >
                                        <option value="low">Low+</option>
                                        <option value="medium">Medium+</option>
                                        <option value="high">High+</option>
                                        <option value="critical">Critical Only</option>
                                    </select>
                                </div>
                                <Button type="submit" disabled={ruleForm.processing}>
                                    <ShieldAlert className="mr-2 h-4 w-4" />
                                    Save Rule
                                </Button>
                            </form>
                        </div>
                        <div className="lg:col-span-7 rounded-2xl border bg-card p-5 space-y-3">
                            <h2 className="text-lg font-semibold">Configured Rules</h2>
                            {rules.map((r) => (
                                <div key={r.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                    <div>
                                        <div className="font-semibold text-sm">{r.name}</div>
                                        <div className="text-muted-foreground">
                                            Category: {r.event_category} · Min Severity: {r.min_severity} · Group: {r.recipient_group}
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={r.is_enabled ? 'default' : 'outline'}
                                        onClick={() => router.post(`/admin/security/notifications/rules/${r.id}/toggle`)}
                                    >
                                        {r.is_enabled ? 'Enabled' : 'Disabled'}
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Recipients Tab */}
                {tab === 'recipients' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="lg:col-span-5 rounded-2xl border bg-card p-5 space-y-3">
                            <h2 className="text-lg font-semibold">Add Verified Recipient</h2>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    recipientForm.post('/admin/security/notifications/recipients', { onSuccess: () => recipientForm.reset() });
                                }}
                                className="space-y-3 text-xs"
                            >
                                <Input
                                    placeholder="Recipient name"
                                    value={recipientForm.data.name}
                                    onChange={(e) => recipientForm.setData('name', e.target.value)}
                                />
                                <Input
                                    type="email"
                                    placeholder="Recipient email"
                                    value={recipientForm.data.email}
                                    onChange={(e) => recipientForm.setData('email', e.target.value)}
                                />
                                <Button type="submit" disabled={recipientForm.processing}>
                                    <ShieldCheck className="mr-2 h-4 w-4" />
                                    Add & Verify Recipient
                                </Button>
                            </form>
                        </div>
                        <div className="lg:col-span-7 rounded-2xl border bg-card p-5 space-y-3">
                            <h2 className="text-lg font-semibold">Authorized Recipients</h2>
                            {recipients.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No email recipients configured yet.</p>
                            ) : (
                                recipients.map((rec) => (
                                    <div key={rec.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                        <div>
                                            <div className="font-semibold text-sm">{rec.name}</div>
                                            <div className="text-muted-foreground">{rec.email} · {rec.group_name}</div>
                                        </div>
                                        <Badge variant={rec.is_verified ? 'default' : 'secondary'}>
                                            {rec.is_verified ? 'Verified' : 'Pending'}
                                        </Badge>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Email Provider & Test Tab */}
                {tab === 'provider' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="lg:col-span-7 rounded-2xl border bg-card p-5 space-y-3">
                            <h2 className="text-lg font-semibold">SMTP Provider Configuration</h2>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    providerForm.post('/admin/security/notifications/email-provider');
                                }}
                                className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs"
                            >
                                <Input
                                    placeholder="Provider Display Name"
                                    value={providerForm.data.display_name}
                                    onChange={(e) => providerForm.setData('display_name', e.target.value)}
                                />
                                <Input
                                    placeholder="SMTP Host"
                                    value={providerForm.data.host}
                                    onChange={(e) => providerForm.setData('host', e.target.value)}
                                />
                                <Input
                                    type="number"
                                    placeholder="SMTP Port"
                                    value={providerForm.data.port}
                                    onChange={(e) => providerForm.setData('port', Number(e.target.value))}
                                />
                                <Input
                                    placeholder="From Email"
                                    value={providerForm.data.from_email}
                                    onChange={(e) => providerForm.setData('from_email', e.target.value)}
                                />
                                <div className="sm:col-span-2">
                                    <Button type="submit" disabled={providerForm.processing}>
                                        Save Provider
                                    </Button>
                                </div>
                            </form>
                        </div>
                        <div className="lg:col-span-5 rounded-2xl border bg-card p-5 space-y-3">
                            <h2 className="text-lg font-semibold">Send Test Email</h2>
                            <div className="flex gap-2">
                                <Input
                                    type="email"
                                    placeholder="test@localhost"
                                    value={testEmail}
                                    onChange={(e) => setTestEmail(e.target.value)}
                                />
                                <Button
                                    type="button"
                                    onClick={() => router.post('/admin/security/notifications/test-email', { email: testEmail })}
                                >
                                    <Send className="mr-2 h-4 w-4" />
                                    Send
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Deliveries Tab */}
                {tab === 'deliveries' && (
                    <div className="rounded-2xl border bg-card p-5 space-y-3">
                        <h2 className="text-lg font-semibold">Delivery History</h2>
                        {recentDeliveries.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No email deliveries recorded yet.</p>
                        ) : (
                            recentDeliveries.map((d) => (
                                <div key={d.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                    <div>
                                        <div className="font-semibold">{d.recipient_email}</div>
                                        <div className="text-muted-foreground">
                                            Status: {d.status} · Attempts: {d.attempts}
                                        </div>
                                    </div>
                                    {d.status === 'failed' && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => router.post(`/admin/security/notifications/deliveries/${d.id}/retry`)}
                                        >
                                            <RefreshCw className="mr-1 h-3.5 w-3.5" />
                                            Retry
                                        </Button>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </PlatformLayout>
    );
}
