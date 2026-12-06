import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Lock } from 'lucide-react';

interface DomainRow {
    domain: string;
    roles: string;
    rule: string;
    status: string;
}

export default function DataProtection({ domains }: { domains: DomainRow[] }) {
    const { t } = useLocalization();

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Security Protection', href: '/grocery/security/protection' },
                { title: t('protection.data_title'), href: '/grocery/security/data-protection' },
            ]}
        >
            <Head title={t('protection.data_title')} />
            <div className="mx-auto w-full max-w-[1200px] space-y-6 p-3 sm:p-4 lg:p-6">
                <div>
                    <Button variant="ghost" size="sm" asChild className="-ml-2">
                        <Link href="/grocery/security/protection">
                            <ArrowLeft className="mr-1 h-4 w-4" />
                            Security Protection
                        </Link>
                    </Button>
                    <div className="mt-2 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
                            <Lock className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">{t('protection.data_title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Review access to confidential business, financial and customer information.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="divide-y rounded-[14px] border bg-card p-5">
                    {domains.map((d) => (
                        <div key={d.domain} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                            <div>
                                <div className="text-sm font-semibold">{d.domain}</div>
                                <div className="text-xs text-muted-foreground">Authorized Roles: {d.roles}</div>
                                <div className="text-xs text-muted-foreground">{d.rule}</div>
                            </div>
                            <Badge>{d.status}</Badge>
                        </div>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
