import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, Link } from '@inertiajs/react';
import { CheckCircle2, GitCompare, XCircle } from 'lucide-react';
import type { PackageRow } from './Index';

interface Props {
    admin: any;
    packages: PackageRow[];
    featureCatalog: Array<{
        group: string;
        label: string;
        features: Array<{ key: string; label: string }>;
    }>;
}

export default function ComparePackages({ admin, packages, featureCatalog }: Props) {
    const compared = packages.slice(0, 4);

    return (
        <PlatformLayout admin={admin} title="Compare Packages">
            <Head title="Compare Packages" />
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <GitCompare className="h-6 w-6 text-indigo-400" />
                        <div>
                            <h1 className="text-2xl font-bold">Compare Packages</h1>
                            <p className="text-xs text-muted-foreground">Side-by-side feature and limit comparison.</p>
                        </div>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/admin/packages">Back to Packages</Link>
                    </Button>
                </div>

                {compared.length === 0 ? (
                    <div className="rounded-2xl border border-dashed p-12 text-center text-sm text-muted-foreground">
                        No packages available to compare yet.
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-2xl border bg-card">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">Feature / Capability</th>
                                    {compared.map((p) => (
                                        <th key={p.id} className="px-4 py-3 text-center font-semibold">
                                            <div>{p.name}</div>
                                            <div className="text-[11px] font-normal text-muted-foreground">
                                                {p.is_free ? 'Free' : `${p.currency} ${p.monthly_price}/mo`}
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {featureCatalog.flatMap((g) =>
                                    g.features.map((f) => (
                                        <tr key={f.key} className="hover:bg-muted/20">
                                            <td className="px-4 py-2.5 font-medium">{f.label}</td>
                                            {compared.map((p) => (
                                                <td key={p.id} className="px-4 py-2.5 text-center">
                                                    {p.features.includes(f.key) ? (
                                                        <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-400" />
                                                    ) : (
                                                        <XCircle className="mx-auto h-4 w-4 text-muted-foreground/40" />
                                                    )}
                                                </td>
                                            ))}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </PlatformLayout>
    );
}
