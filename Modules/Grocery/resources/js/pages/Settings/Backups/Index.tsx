import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDateTime } from '@/hooks/use-date-time';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarClock,
    CheckCircle2,
    DatabaseBackup,
    Download,
    HardDrive,
    History,
    Plus,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface BackupRow {
    id: number;
    public_ref: string;
    name: string;
    scope: string;
    storage_disk: string;
    size_bytes: number;
    checksum_sha256: string;
    status: string;
    verification_status: string;
    retention_until: string;
    created_by_name: string | null;
    created_at: string;
    manifest?: { record_counts?: Record<string, number> };
}

interface ScheduleRow {
    id: number;
    name: string;
    frequency: string;
    execution_time: string;
    timezone: string;
    retention_days: number;
    enabled: boolean;
    next_run_at: string | null;
}

interface AuditRow {
    id: number;
    event_type: string;
    details: string | null;
    actor_name: string | null;
    created_at: string;
}

interface Props {
    kpis: {
        last_backup_at: string | null;
        verified_backups: number;
        available_files: number;
        storage_bytes: number;
        active_schedules: number;
        failed_jobs: number;
    };
    protectionStatus: string;
    backups: BackupRow[];
    schedules: ScheduleRow[];
    audits: AuditRow[];
}

function formatBytes(bytes: number): string {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BackupCenterIndex({ kpis, protectionStatus, backups, schedules, audits }: Props) {
    const { t } = useLocalization();
    const { formatDateTime } = useDateTime();
    const [tab, setTab] = useState<'overview' | 'history' | 'schedules' | 'storage' | 'recovery' | 'audit'>('overview');
    const [createOpen, setCreateOpen] = useState(false);

    const form = useForm({
        name: 'Business Snapshot',
        scope: 'business_data',
        retention_days: 30,
    });

    const scheduleForm = useForm({
        name: 'Nightly Business Backup',
        frequency: 'daily',
        execution_time: '02:00',
        retention_days: 30,
    });

    const handleCreateBackup = (e: FormEvent) => {
        e.preventDefault();
        form.post('/grocery/settings/backups', {
            preserveScroll: true,
            onSuccess: () => setCreateOpen(false),
        });
    };

    const handleCreateSchedule = (e: FormEvent) => {
        e.preventDefault();
        scheduleForm.post('/grocery/settings/backups/schedules', {
            preserveScroll: true,
        });
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: t('backups.title'), href: '/grocery/settings/backups' },
            ]}
        >
            <Head title={t('backups.title')} />
            <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                            style={{ background: 'linear-gradient(135deg, #065F46 0%, #047857 100%)' }}
                        >
                            <DatabaseBackup className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('backups.title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">{t('backups.subtitle')}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => router.reload()}>
                            <RefreshCw className="mr-1.5 h-4 w-4" />
                            Refresh
                        </Button>
                        <Button size="sm" onClick={() => setCreateOpen(true)}>
                            <Plus className="mr-1.5 h-4 w-4" />
                            {t('backups.create')}
                        </Button>
                    </div>
                </div>

                {/* 6 KPI Cards */}
                <MetricCardGrid columns={3}>
                    <MetricCard
                        title="Last Successful Backup"
                        value={kpis.last_backup_at ? formatDateTime(kpis.last_backup_at) : 'Never'}
                        icon={DatabaseBackup}
                        variant="emerald"
                    />
                    <MetricCard title="Verified Backups" value={kpis.verified_backups} icon={ShieldCheck} variant="indigo" />
                    <MetricCard title="Available Backup Files" value={kpis.available_files} icon={HardDrive} variant="blue" />
                    <MetricCard title="Backup Storage Used" value={formatBytes(kpis.storage_bytes)} icon={HardDrive} variant="teal" />
                    <MetricCard title="Active Schedules" value={kpis.active_schedules} icon={CalendarClock} variant="violet" />
                    <MetricCard title="Failed Backup Jobs" value={kpis.failed_jobs} icon={AlertTriangle} variant="rose" />
                </MetricCardGrid>

                {/* Protection Status Banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border bg-card p-5">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                            <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Backup Protection Status</div>
                            <div className="text-base font-semibold">{protectionStatus}</div>
                        </div>
                    </div>
                    <Badge variant="outline">Tenant-Scoped Private Storage</Badge>
                </div>

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {[
                        { id: 'overview', label: 'Overview' },
                        { id: 'history', label: t('backups.history') },
                        { id: 'schedules', label: t('backups.schedules') },
                        { id: 'storage', label: t('backups.storage') },
                        { id: 'recovery', label: t('backups.recovery') },
                        { id: 'audit', label: 'Audit History' },
                    ].map((item) => (
                        <Button
                            key={item.id}
                            type="button"
                            size="sm"
                            variant={tab === item.id ? 'default' : 'outline'}
                            onClick={() => setTab(item.id as any)}
                        >
                            {item.label}
                        </Button>
                    ))}
                </div>

                {/* Overview / History */}
                {(tab === 'overview' || tab === 'history') && (
                    <div className="rounded-[14px] border bg-card p-5">
                        <h2 className="mb-4 text-base font-semibold">{t('backups.history')}</h2>
                        {backups.length === 0 ? (
                            <p className="py-10 text-center text-sm text-muted-foreground">
                                No business backups created yet. Click {t('backups.create')} to generate a tenant-scoped backup.
                            </p>
                        ) : (
                            <div className="divide-y">
                                {backups.map((b) => (
                                    <div key={b.public_ref} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-xs font-semibold">{b.public_ref}</span>
                                                <span className="text-sm font-medium">{b.name}</span>
                                                <Badge variant="secondary" className="text-[11px]">{b.verification_status.replace('_', ' ')}</Badge>
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {formatBytes(b.size_bytes)} · {b.created_by_name ?? 'System'} · {formatDateTime(b.created_at)}
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => router.post(`/grocery/settings/backups/${b.public_ref}/verify`, {}, { preserveScroll: true })}
                                            >
                                                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                                Verify Integrity
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => router.post(`/grocery/settings/backups/${b.public_ref}/restore-verify`, {}, { preserveScroll: true })}
                                            >
                                                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                                Restore Verify
                                            </Button>
                                            <Button type="button" variant="outline" size="sm" asChild>
                                                <a href={`/grocery/settings/backups/${b.public_ref}/download`}>
                                                    <Download className="mr-1 h-3.5 w-3.5" />
                                                    Download
                                                </a>
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => router.delete(`/grocery/settings/backups/${b.public_ref}`, { preserveScroll: true })}
                                            >
                                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Schedules */}
                {tab === 'schedules' && (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                        <form onSubmit={handleCreateSchedule} className="space-y-4 rounded-[14px] border bg-card p-5">
                            <h2 className="text-base font-semibold">Add Backup Schedule</h2>
                            <div className="space-y-1">
                                <Label className="text-xs">Schedule Name</Label>
                                <Input value={scheduleForm.data.name} onChange={(e) => scheduleForm.setData('name', e.target.value)} required />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Frequency</Label>
                                <select
                                    value={scheduleForm.data.frequency}
                                    onChange={(e) => scheduleForm.setData('frequency', e.target.value)}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                                >
                                    <option value="daily">Daily</option>
                                    <option value="weekly">Weekly</option>
                                    <option value="monthly">Monthly</option>
                                </select>
                            </div>
                            <Button type="submit" size="sm" className="w-full" disabled={scheduleForm.processing}>
                                Save Schedule
                            </Button>
                        </form>

                        <div className="rounded-[14px] border bg-card p-5 lg:col-span-2">
                            <h2 className="mb-3 text-base font-semibold">{t('backups.schedules')}</h2>
                            {schedules.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No schedules configured yet.</p>
                            ) : (
                                <div className="divide-y">
                                    {schedules.map((s) => (
                                        <div key={s.id} className="flex items-center justify-between py-3 text-sm">
                                            <div>
                                                <div className="font-medium">{s.name}</div>
                                                <div className="text-xs text-muted-foreground capitalize">
                                                    {s.frequency} · {s.execution_time} ({s.timezone})
                                                </div>
                                            </div>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={s.enabled ? 'default' : 'outline'}
                                                onClick={() => router.post(`/grocery/settings/backups/schedules/${s.id}/toggle`, {}, { preserveScroll: true })}
                                            >
                                                {s.enabled ? 'Enabled' : 'Disabled'}
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Storage */}
                {tab === 'storage' && (
                    <div className="rounded-[14px] border bg-card p-5">
                        <h2 className="text-base font-semibold">{t('backups.storage')}</h2>
                        <div className="mt-4 rounded-xl border p-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="font-semibold">Private Local Storage</div>
                                    <div className="text-xs text-muted-foreground">Tenant-isolated private disk outside public web root</div>
                                </div>
                                <Badge>Active Default</Badge>
                            </div>
                        </div>
                    </div>
                )}

                {/* Recovery Center */}
                {tab === 'recovery' && (
                    <div className="rounded-[14px] border bg-card p-5">
                        <h2 className="text-base font-semibold">{t('backups.recovery')}</h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Isolated non-destructive restore verification checks SHA-256 integrity and manifest tenant consistency without overwriting live data.
                        </p>
                    </div>
                )}

                {/* Audit History */}
                {tab === 'audit' && (
                    <div className="rounded-[14px] border bg-card p-5">
                        <h2 className="mb-3 text-base font-semibold">Backup Audit History</h2>
                        {audits.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">No backup audit events recorded yet.</p>
                        ) : (
                            <div className="divide-y">
                                {audits.map((a) => (
                                    <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
                                        <div>
                                            <span className="font-semibold">{a.event_type}</span>
                                            {a.details && <span className="ml-2 text-muted-foreground">{a.details}</span>}
                                        </div>
                                        <span className="text-muted-foreground">{a.actor_name ?? 'System'} · {formatDateTime(a.created_at)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Create Backup Modal */}
            {createOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
                    <div className="w-full max-w-[640px] overflow-hidden rounded-2xl bg-card shadow-2xl">
                        <div
                            className="flex items-center justify-between px-6 py-5 text-white"
                            style={{ background: 'linear-gradient(135deg, #064E3B 0%, #047857 100%)' }}
                        >
                            <div>
                                <h2 className="text-lg font-semibold">Create Business Backup</h2>
                                <p className="text-xs text-emerald-100">Generate a tenant-scoped backup with SHA-256 manifest.</p>
                            </div>
                            <button type="button" onClick={() => setCreateOpen(false)} className="text-white/80 hover:text-white">
                                ✕
                            </button>
                        </div>
                        <form onSubmit={handleCreateBackup} className="space-y-4 p-6 text-xs">
                            <div className="space-y-1">
                                <Label className="text-xs">Backup Name *</Label>
                                <Input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Backup Scope</Label>
                                <select
                                    value={form.data.scope}
                                    onChange={(e) => form.setData('scope', e.target.value)}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                                >
                                    <option value="business_data">Business Data (Products, Customers, Suppliers, Accounts, Settings)</option>
                                    <option value="business_full">Full Business Snapshot</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs">Retention (Days)</Label>
                                <Input
                                    type="number"
                                    min={1}
                                    max={365}
                                    value={form.data.retention_days}
                                    onChange={(e) => form.setData('retention_days', Number(e.target.value))}
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t pt-4">
                                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={form.processing}>
                                    {form.processing ? 'Creating...' : t('backups.create')}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
