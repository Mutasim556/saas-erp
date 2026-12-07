import { Badge } from '@/components/ui/badge';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';

export default function VulnerabilityFindings({ admin, findings }: any) {
    return (
        <PlatformLayout admin={admin} title="Vulnerability Findings">
            <Head title="Vulnerability Findings" />
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <ShieldCheck className="h-6 w-6 text-indigo-400" />
                    <div>
                        <h1 className="text-2xl font-bold">Vulnerability Findings</h1>
                        <p className="text-xs text-muted-foreground">
                            Verified dependency and configuration advisories (separate from attack attempts).
                        </p>
                    </div>
                </div>

                <div className="rounded-2xl border bg-card p-5">
                    {findings.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-10 text-center text-xs text-muted-foreground">
                            No open vulnerability findings recorded.
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {findings.map((f: any) => (
                                <div key={f.id} className="flex items-center justify-between rounded-xl border p-3.5 text-xs">
                                    <div>
                                        <div className="font-semibold">{f.component} ({f.finding_reference})</div>
                                        <div className="text-muted-foreground">{f.advisory_id || 'Configuration finding'}</div>
                                    </div>
                                    <Badge variant="secondary" className="capitalize">{f.status}</Badge>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </PlatformLayout>
    );
}
