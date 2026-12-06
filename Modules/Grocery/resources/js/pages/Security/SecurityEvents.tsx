import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useDateTime } from '@/hooks/use-date-time';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';

interface EventRow {
    ref: string;
    identifier: string;
    result: string;
    severity: string;
    ip_address: string;
    created_at: string;
}

export default function SecurityEvents({ events }: { events: EventRow[] }) {
    const { t } = useLocalization();
    const { formatDateTime } = useDateTime();

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Security Protection', href: '/grocery/security/protection' },
                { title: t('protection.events_title'), href: '/grocery/security/security-events' },
            ]}
        >
            <Head title={t('protection.events_title')} />
            <div className="mx-auto w-full max-w-[1400px] space-y-6 p-3 sm:p-4 lg:p-6">
                <div>
                    <Button variant="ghost" size="sm" asChild className="-ml-2">
                        <Link href="/grocery/security/protection">
                            <ArrowLeft className="mr-1 h-4 w-4" />
                            Security Protection
                        </Link>
                    </Button>
                    <div className="mt-2 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-700 text-white">
                            <ShieldAlert className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">{t('protection.events_title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Recorded authentication, revocation, and access-denial events.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="rounded-[14px] border bg-card p-5">
                    {events.length === 0 ? (
                        <p className="py-10 text-center text-sm text-muted-foreground">No security events recorded yet.</p>
                    ) : (
                        <div className="divide-y text-sm">
                            {events.map((e) => (
                                <div key={e.ref} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                    <div>
                                        <div className="font-mono text-xs font-semibold">{e.ref}</div>
                                        <div className="text-xs text-muted-foreground">
                                            {e.identifier} · {e.ip_address} · {formatDateTime(e.created_at)}
                                        </div>
                                    </div>
                                    <Badge variant={e.severity === 'warning' ? 'destructive' : 'secondary'} className="capitalize">
                                        {e.result}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
