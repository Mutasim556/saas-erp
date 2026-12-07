import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head } from '@inertiajs/react';
import { Activity, Clock, History } from 'lucide-react';

export default function PackageHistory({ admin, logs }: any) {
    return (
        <PlatformLayout admin={admin} title="Package History">
            <Head title="Package History" />
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <History className="h-6 w-6 text-indigo-400" />
                    <div>
                        <h1 className="text-2xl font-bold">Package Audit History</h1>
                        <p className="text-xs text-muted-foreground">Authoritative package lifecycle and version events.</p>
                    </div>
                </div>

                <div className="space-y-2.5">
                    {logs.length === 0 ? (
                        <div className="rounded-2xl border border-dashed p-10 text-center text-xs text-muted-foreground">
                            No package audit events recorded yet.
                        </div>
                    ) : (
                        logs.map((log: any) => (
                            <div key={log.id} className="rounded-xl border bg-card p-4 text-xs">
                                <div className="flex items-center justify-between">
                                    <span className="font-semibold flex items-center gap-1.5">
                                        <Activity className="h-3.5 w-3.5 text-indigo-400" />
                                        {log.action}
                                    </span>
                                    <span className="text-muted-foreground flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {new Date(log.created_at).toLocaleString()}
                                    </span>
                                </div>
                                <div className="mt-1 text-muted-foreground">{log.details} · By {log.actor_name || 'System'}</div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </PlatformLayout>
    );
}
