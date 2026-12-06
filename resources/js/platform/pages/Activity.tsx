import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head } from '@inertiajs/react';
import { Activity } from 'lucide-react';

interface LogRow {
    id: number;
    action: string;
    resource_type: string | null;
    details: string | null;
    ip_address: string | null;
    created_at: string;
    admin_name: string | null;
}

export default function PlatformActivity({ admin, logs }: { admin: any; logs: LogRow[] }) {
    return (
        <PlatformLayout admin={admin} title="Platform Activity">
            <Head title="Platform Activity" />
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-700 text-white">
                        <Activity className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Platform Activity</h1>
                        <p className="text-xs text-muted-foreground sm:text-sm">Audited SaaS control-plane events.</p>
                    </div>
                </div>

                <div className="divide-y rounded-[14px] border bg-card p-5 text-xs">
                    {logs.length === 0 ? (
                        <p className="py-8 text-center text-muted-foreground">No platform activity recorded yet.</p>
                    ) : (
                        logs.map((l) => (
                            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                                <div>
                                    <span className="font-semibold">{l.action}</span>
                                    {l.details && <span className="ml-2 text-muted-foreground">{l.details}</span>}
                                </div>
                                <span className="text-muted-foreground">{l.admin_name ?? 'System'} · {l.created_at}</span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </PlatformLayout>
    );
}
