import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { ServerPagination } from '@/components/ServerPagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useDateTime } from '@/hooks/use-date-time';
import { History, Search } from 'lucide-react';

export default function AuditLogsIndex({ filters, logs }: { filters: any; logs: any }) {
    const { formatDateTime } = useDateTime();
    const [search, setSearch] = useState(filters?.search ?? '');
    const rows = logs?.rows ?? [];
    const pagination = logs?.pagination;

    const applySearch = () => {
        router.get('/grocery/audit-logs', { ...filters, search, page: 1 }, { preserveState: true });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Audit Logs', href: '/grocery/audit-logs' }]}>
            <Head title="Business Audit Trail" />
            <div className="space-y-4 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                        <History className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Business Audit Trail</h1>
                        <p className="text-xs text-muted-foreground sm:text-sm">Review recorded business changes and transaction accountability.</p>
                    </div>
                </div>

                <div className="flex gap-2 rounded-xl border bg-card p-3">
                    <div className="relative flex-1 max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search actor, module, action, ref..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && applySearch()}
                            className="h-9 pl-8"
                        />
                    </div>
                    <Button variant="outline" size="sm" onClick={applySearch}>Search</Button>
                </div>

                <div className="rounded-xl border bg-card overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Event ID</th>
                                <th className="px-4 py-3">Date & Time</th>
                                <th className="px-4 py-3">Actor</th>
                                <th className="px-4 py-3">Module</th>
                                <th className="px-4 py-3">Action</th>
                                <th className="px-4 py-3">Document Ref</th>
                                <th className="px-4 py-3">Result</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {rows.length === 0 ? (
                                <tr><td colSpan={7} className="px-4 py-10 text-center text-xs text-muted-foreground">No audit events recorded yet.</td></tr>
                            ) : (
                                rows.map((r: any) => (
                                    <tr key={r.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-2.5 font-mono text-xs">{r.event_ref}</td>
                                        <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                                        <td className="px-4 py-2.5 font-medium">{r.actor_name}</td>
                                        <td className="px-4 py-2.5">{r.module}</td>
                                        <td className="px-4 py-2.5">{r.action}</td>
                                        <td className="px-4 py-2.5">{r.document_ref}</td>
                                        <td className="px-4 py-2.5"><Badge variant="outline">{r.result}</Badge></td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    {pagination && (
                        <div className="border-t p-3">
                            <ServerPagination
                                meta={pagination}
                                onPageChange={(page: number) => router.get('/grocery/audit-logs', { ...filters, page }, { preserveState: true })}
                                onPerPageChange={(per_page: number) => router.get('/grocery/audit-logs', { ...filters, per_page, page: 1 }, { preserveState: true })}
                            />
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
