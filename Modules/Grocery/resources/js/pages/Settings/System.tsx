import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Server } from 'lucide-react';

interface Props {
    systemInfo: {
        app_name: string;
        laravel_version: string;
        php_version: string;
        timezone: string;
        supported_languages: string[];
        enabled_modules: string[];
        business_name: string;
        currency: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Business Settings', href: '/grocery/settings' },
    { title: 'System Information', href: '/grocery/settings/system' },
];

export default function SystemInformation({ systemInfo }: Props) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="System Information" />
            <div className="mx-auto w-full max-w-[1200px] space-y-6 p-3 sm:p-4 lg:p-6">
                <div>
                    <Button variant="ghost" size="sm" asChild className="-ml-2">
                        <Link href="/grocery/settings">
                            <ArrowLeft className="mr-1 h-4 w-4" />
                            All Settings
                        </Link>
                    </Button>
                    <div className="mt-2 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-600/15 text-slate-700 dark:text-slate-300">
                            <Server className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">System Information</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Read-only environment, module, and regional runtime details.
                            </p>
                        </div>
                    </div>
                </div>

                <Card className="rounded-[14px]">
                    <CardHeader>
                        <CardTitle className="text-base">Runtime & Business Environment</CardTitle>
                        <CardDescription>Sensitive credentials and private keys are never exposed.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {[
                            ['Application', systemInfo.app_name],
                            ['Business', systemInfo.business_name],
                            ['Laravel Version', systemInfo.laravel_version],
                            ['PHP Version', systemInfo.php_version],
                            ['Timezone', systemInfo.timezone],
                            ['Currency', systemInfo.currency],
                            ['Supported Languages', systemInfo.supported_languages.join(', ')],
                            ['Enabled Modules', systemInfo.enabled_modules.join(', ')],
                        ].map(([label, val]) => (
                            <div key={label} className="rounded-xl border bg-muted/30 p-3.5">
                                <div className="text-xs text-muted-foreground">{label}</div>
                                <div className="mt-1 text-sm font-semibold">{val}</div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
