import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, router } from '@inertiajs/react';
import { Database, Lock, Trash2 } from 'lucide-react';

export default function LoggingSettings({ admin, loggingMode, groupingWindowMinutes, retentionDays, cleanupPreview }: any) {
    return (
        <PlatformLayout admin={admin} title="Logging & Retention Settings">
            <Head title="Logging & Retention Settings" />
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <Database className="h-6 w-6 text-indigo-400" />
                    <div>
                        <h1 className="text-2xl font-bold">Security Logging & Retention</h1>
                        <p className="text-xs text-muted-foreground">
                            Exception-based logging prevents millions of unnecessary normal-traffic database rows.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-2xl border bg-card p-5 space-y-1.5 text-xs">
                        <div className="text-muted-foreground flex items-center gap-1.5">
                            <Lock className="h-3.5 w-3.5 text-emerald-400" /> Active Logging Mode
                        </div>
                        <div className="text-sm font-semibold">{loggingMode}</div>
                        <Badge variant="secondary">Normal Allowed Requests: Disabled</Badge>
                    </div>
                    <div className="rounded-2xl border bg-card p-5 space-y-1.5 text-xs">
                        <div className="text-muted-foreground">Incident Grouping Window</div>
                        <div className="text-sm font-semibold">{groupingWindowMinutes} minutes</div>
                    </div>
                    <div className="rounded-2xl border bg-card p-5 space-y-1.5 text-xs">
                        <div className="text-muted-foreground">Routine Retention Policy</div>
                        <div className="text-sm font-semibold">{retentionDays} days (held/critical preserved)</div>
                    </div>
                </div>

                <div className="rounded-2xl border bg-card p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div>
                        <div className="font-semibold text-sm">Authorized Retention Cleanup</div>
                        <div className="text-muted-foreground mt-0.5">
                            Eligible expired incidents: {cleanupPreview.eligible_count} · Protected/Held incidents: {cleanupPreview.held_count}
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => router.post('/admin/security/settings/retention/cleanup', { retention_days: retentionDays })}
                    >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Run Authorized Cleanup
                    </Button>
                </div>
            </div>
        </PlatformLayout>
    );
}
