import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { TrendingUp } from 'lucide-react';

function fmtBdt(val: number): string {
    return '৳' + val.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function DashboardComparison({ comparison }: { comparison: any }) {
    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Business Comparison', href: '/grocery/dashboard/comparison' }]}>
            <Head title="Business Performance Comparison" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <TrendingUp className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">Business Performance Comparison</h1>
                        <p className="text-xs text-muted-foreground">
                            {comparison.current_period} vs {comparison.previous_period}
                        </p>
                    </div>
                </div>

                <div className="rounded-xl border bg-card overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Metric</th>
                                <th className="px-4 py-3 text-right">Current Period</th>
                                <th className="px-4 py-3 text-right">Previous Period</th>
                                <th className="px-4 py-3 text-right">Difference</th>
                                <th className="px-4 py-3 text-right">Change %</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {(comparison.metrics ?? []).map((m: any, i: number) => (
                                <tr key={i} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5 font-medium">{m.label}</td>
                                    <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(m.current)}</td>
                                    <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(m.previous)}</td>
                                    <td className="px-4 py-2.5 text-right tabular-nums">{fmtBdt(m.diff)}</td>
                                    <td className="px-4 py-2.5 text-right tabular-nums">{m.pct !== null ? `${m.pct}%` : 'N/A'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
