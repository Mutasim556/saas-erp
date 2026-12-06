import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { ServerPagination } from '@/components/ServerPagination';
import { Badge } from '@/components/ui/badge';
import { useDateTime } from '@/hooks/use-date-time';
import { useLocalization } from '@/hooks/use-localization';
import { ShieldAlert } from 'lucide-react';

export default function LoginHistory({ filters, history }: { filters: any; history: any }) {
    const { formatDateTime } = useDateTime();
    const { t } = useLocalization();
    const rows = history?.rows ?? [];
    const pagination = history?.pagination;

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Login History', href: '/grocery/security/login-history' }]}>
            <Head title={t('login_history.title')} />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">{t('login_history.title')}</h1>
                        <p className="text-xs text-muted-foreground">{t('login_history.subtitle')}</p>
                    </div>
                </div>

                <div className="rounded-xl border bg-card overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Event Ref</th>
                                <th className="px-4 py-3">Identifier</th>
                                <th className="px-4 py-3">Timestamp</th>
                                <th className="px-4 py-3">IP Address</th>
                                <th className="px-4 py-3">Result</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {rows.length === 0 ? (
                                <tr><td colSpan={5} className="px-4 py-10 text-center text-xs text-muted-foreground">No login events recorded.</td></tr>
                            ) : (
                                rows.map((r: any) => (
                                    <tr key={r.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-2.5 font-mono text-xs">{r.event_ref}</td>
                                        <td className="px-4 py-2.5 font-medium">{r.identifier}</td>
                                        <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                                        <td className="px-4 py-2.5 font-mono text-xs">{r.ip_address}</td>
                                        <td className="px-4 py-2.5"><Badge variant={r.result === 'success' ? 'default' : 'destructive'}>{r.result}</Badge></td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    {pagination && (
                        <div className="border-t p-3">
                            <ServerPagination
                                meta={pagination}
                                onPageChange={(page: number) => router.get('/grocery/security/login-history', { ...filters, page }, { preserveState: true })}
                                onPerPageChange={(per_page: number) => router.get('/grocery/security/login-history', { ...filters, per_page, page: 1 }, { preserveState: true })}
                            />
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
