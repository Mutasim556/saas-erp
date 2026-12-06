import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useDateTime } from '@/hooks/use-date-time';
import { useLocalization } from '@/hooks/use-localization';
import { Activity, UsersRound, ShoppingCart, ShoppingBag, Warehouse, Wallet, History } from 'lucide-react';

export default function EmployeeActivity({ dashboard }: { dashboard: any }) {
    const { formatDateTime } = useDateTime();
    const { t } = useLocalization();
    const kpis = dashboard?.kpis ?? {};
    const events = dashboard?.recent_events ?? [];

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Employee Activity', href: '/grocery/employees/activity' }]}>
            <Head title={t('activity.title')} />
            <div className="space-y-5 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <Activity className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('activity.title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                {t('activity.subtitle')}
                            </p>
                        </div>
                    </div>
                    <Link href="/grocery/audit-logs">
                        <Button variant="outline" size="sm">
                            <History className="mr-1.5 h-3.5 w-3.5" />
                            Audit Logs
                        </Button>
                    </Link>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard title="Active Employees" value={String(kpis.employees_with_activity ?? 0)} subtitle="With recorded events" icon={UsersRound} variant="indigo" />
                    <MetricCard title="Recorded Events" value={String(kpis.recorded_events ?? 0)} subtitle="Audit trail entries" icon={Activity} variant="blue" />
                    <MetricCard title="Posted Sales" value={String(kpis.posted_sales ?? 0)} subtitle="Sales invoices" icon={ShoppingCart} variant="emerald" />
                    <MetricCard title="Posted Purchases" value={String(kpis.posted_purchases ?? 0)} subtitle="Purchase invoices" icon={ShoppingBag} variant="violet" />
                    <MetricCard title="Inventory Ops" value={String(kpis.inventory_ops ?? 0)} subtitle="Stock movements" icon={Warehouse} variant="amber" />
                    <MetricCard title="Financial Ops" value={String(kpis.financial_ops ?? 0)} subtitle="Expense entries" icon={Wallet} variant="teal" />
                </MetricCardGrid>

                <div className="rounded-xl border bg-card p-4">
                    <h2 className="mb-3 text-base font-semibold">Recent Employee Activity</h2>
                    {events.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-muted-foreground">
                            <Activity className="mb-2 h-8 w-8 opacity-40" />
                            <div className="font-semibold text-foreground">No Recorded Activity Yet</div>
                            <p className="mt-1">Employee transactions and recorded administrative changes will appear here.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-[13px]">
                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2">Event ID</th>
                                        <th className="px-3 py-2">Date & Time</th>
                                        <th className="px-3 py-2">Actor</th>
                                        <th className="px-3 py-2">Module</th>
                                        <th className="px-3 py-2">Action</th>
                                        <th className="px-3 py-2">Result</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {events.map((e: any) => (
                                        <tr key={e.id} className="hover:bg-muted/30">
                                            <td className="px-3 py-2 font-mono text-xs">{e.event_ref}</td>
                                            <td className="px-3 py-2 whitespace-nowrap">{formatDateTime(e.created_at)}</td>
                                            <td className="px-3 py-2 font-medium">{e.actor_name}</td>
                                            <td className="px-3 py-2">{e.module}</td>
                                            <td className="px-3 py-2">{e.action}</td>
                                            <td className="px-3 py-2"><Badge variant="outline">{e.result}</Badge></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
