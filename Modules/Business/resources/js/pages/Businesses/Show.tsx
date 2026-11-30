import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';

interface BusinessDetail {
    id: number;
    name: string;
    name_bn: string | null;
    slug: string;
    email: string | null;
    phone: string | null;
    logo_url: string | null;
    address: string | null;
    division: string | null;
    district: string | null;
    postal_code: string | null;
    currency: string;
    timezone: string;
    locale: string;
    trade_license_no: string | null;
    bin_number: string | null;
    tin_number: string | null;
    status: string;
    role: string | null;
    can_edit: boolean;
}

export default function BusinessesShow({ business }: { business: BusinessDetail }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'My Businesses', href: '/businesses' },
        { title: business.name, href: `/businesses/${business.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={business.name} />

            <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{business.name}</h1>
                        {business.name_bn && <p className="text-sm text-muted-foreground">{business.name_bn}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                        <Badge variant="secondary">{business.status}</Badge>
                        {business.can_edit && (
                            <Button asChild size="sm">
                                <Link href={route('business.edit', business.id)}>Edit Business</Link>
                            </Button>
                        )}
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Business Profile</CardTitle>
                        <CardDescription>Contact, regional preferences, and registration details.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">Slug</dt>
                                <dd className="font-medium">{business.slug}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Currency / Timezone</dt>
                                <dd className="font-medium">
                                    {business.currency} &middot; {business.timezone}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Phone</dt>
                                <dd className="font-medium">{business.phone || '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Email</dt>
                                <dd className="font-medium">{business.email || '—'}</dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-xs text-muted-foreground">Address</dt>
                                <dd className="font-medium">{business.address || '—'}</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
