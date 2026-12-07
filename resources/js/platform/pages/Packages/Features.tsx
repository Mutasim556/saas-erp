import { Badge } from '@/components/ui/badge';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head } from '@inertiajs/react';
import { Layers } from 'lucide-react';

export default function FeatureCatalog({ admin, availableModules, featureCatalog }: any) {
    return (
        <PlatformLayout admin={admin} title="Feature Catalog">
            <Head title="Feature Catalog" />
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <Layers className="h-6 w-6 text-indigo-400" />
                    <div>
                        <h1 className="text-2xl font-bold">Feature Entitlement Catalog</h1>
                        <p className="text-xs text-muted-foreground">Authoritative capability registry for tenant packages.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {featureCatalog.map((group: any) => (
                        <div key={group.group} className="rounded-2xl border bg-card p-5 space-y-3">
                            <div className="font-semibold text-sm">{group.label}</div>
                            <div className="space-y-2">
                                {group.features.map((f: any) => (
                                    <div key={f.key} className="flex items-center justify-between text-xs border-b pb-2 last:border-0">
                                        <div>
                                            <div className="font-medium">{f.label}</div>
                                            <div className="font-mono text-[11px] text-muted-foreground">{f.key}</div>
                                        </div>
                                        <Badge variant="secondary">{f.module}</Badge>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </PlatformLayout>
    );
}
