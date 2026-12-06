import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, ShieldCheck } from 'lucide-react';

export default function DashboardReportingHealth({ health }: { health: any }) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Reporting Health', href: '/grocery/dashboard/reporting-health' }]}>
            <Head title="Reporting Health & Reconciliation" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">Reporting Health & Reconciliation</h1>
                        <p className="text-xs text-muted-foreground">Cross-module reporting completeness and reconciliation status.</p>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2">
                    <MetricCard title="Report Families Evaluated" value={String(health.families_evaluated ?? 0)} subtitle="Phase 09 modules" icon={ShieldCheck} variant="blue" />
                    <MetricCard title="Reconciled Families" value={String(health.reconciled_families ?? 0)} subtitle="Authoritative sources verified" icon={CheckCircle2} variant="emerald" />
                </MetricCardGrid>

                <div className="rounded-xl border bg-card overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Report Family</th>
                                <th className="px-4 py-3">Authoritative Source</th>
                                <th className="px-4 py-3 text-right">Records</th>
                                <th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {(health.rows ?? []).map((r: any, i: number) => (
                                <tr key={i} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5 font-medium">{r.family}</td>
                                    <td className="px-4 py-2.5 font-mono text-xs">{r.source}</td>
                                    <td className="px-4 py-2.5 text-right tabular-nums">{r.records}</td>
                                    <td className="px-4 py-2.5"><Badge>{r.status}</Badge></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
