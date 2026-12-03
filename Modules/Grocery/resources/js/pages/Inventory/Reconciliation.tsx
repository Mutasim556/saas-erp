import { Head, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Layers, RefreshCw, ShieldCheck } from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface DimensionCheck {
    name: string;
    checked: number;
    discrepancies: number;
    status: string;
}

interface Props {
    report: {
        checked_at: string;
        checked_pairs: number;
        discrepancy_count: number;
        valuation_discrepancy_count?: number;
        is_consistent: boolean;
        dimensions?: DimensionCheck[];
        discrepancies: any[];
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Inventory Overview', href: '/grocery/inventory' },
    { title: 'Stock Reconciliation', href: '/grocery/inventory/reconciliation' },
];

export default function StockReconciliation({ report }: Props) {
    const valDiff = report.valuation_discrepancy_count ?? 0;
    const totalDiff = (report.discrepancy_count ?? 0) + valDiff;
    const allPassed = totalDiff === 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Reconciliation" />
            <div className="erp-animate-in flex flex-1 flex-col gap-5 p-4 md:p-6">
                <PageHeader
                    title="Stock Reconciliation"
                    description="Multidimensional read-only verification across movements, physical balances, valuation layers, and transit custody."
                    icon={ShieldCheck}
                    accent="teal"
                    actions={
                        <Button size="sm" onClick={() => router.post('/grocery/inventory/reconciliation/run')}>
                            <RefreshCw className="mr-2 h-4 w-4" /> Run Reconciliation
                        </Button>
                    }
                />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    <StatCard
                        title="Overall Status"
                        value={allPassed ? 'Reconciled' : 'Discrepancies Found'}
                        subtitle={`Checked ${new Date(report.checked_at).toLocaleTimeString('en-US', { timeZone: 'Asia/Dhaka' })}`}
                        icon={allPassed ? CheckCircle2 : AlertTriangle}
                        color={allPassed ? 'emerald' : 'amber'}
                    />
                    <StatCard title="Checked Pairs" value={report.checked_pairs} subtitle="Movement-to-balance pairs" icon={Layers} color="indigo" />
                    <StatCard title="Movement Discrepancies" value={report.discrepancy_count} subtitle="Ledger vs StockBalance" icon={AlertTriangle} color={report.discrepancy_count > 0 ? 'rose' : 'blue'} />
                    <StatCard title="Valuation Discrepancies" value={valDiff} subtitle="Physical vs Cost-Layer qty" icon={AlertTriangle} color={valDiff > 0 ? 'rose' : 'teal'} />
                </div>

                <ErpSectionCard title="Reconciliation Check Matrix" description="Each inventory integrity dimension is verified independently." icon={ShieldCheck} accent="indigo">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    <th className="p-3 text-left">Dimension</th>
                                    <th className="p-3 text-right">Checked Records</th>
                                    <th className="p-3 text-right">Discrepancies</th>
                                    <th className="p-3 text-right">Result</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(report.dimensions ?? []).map((d, i) => (
                                    <tr key={i} className="border-b last:border-0">
                                        <td className="p-3 font-medium">{d.name}</td>
                                        <td className="p-3 text-right font-mono">{d.checked}</td>
                                        <td className="p-3 text-right font-mono">{d.discrepancies}</td>
                                        <td className="p-3 text-right">
                                            {d.status === 'passed' ? (
                                                <Badge className="bg-emerald-500/15 text-emerald-700">Passed</Badge>
                                            ) : (
                                                <Badge className="bg-rose-500/15 text-rose-700">Discrepancy</Badge>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </ErpSectionCard>
            </div>
        </AppLayout>
    );
}
