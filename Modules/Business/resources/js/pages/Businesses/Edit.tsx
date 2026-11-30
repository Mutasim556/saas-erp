import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

interface BusinessEditProps {
    business: {
        id: number;
        name: string;
        name_bn: string | null;
        email: string | null;
        phone: string | null;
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
    };
}

export default function BusinessesEdit({ business }: BusinessEditProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'My Businesses', href: '/businesses' },
        { title: business.name, href: `/businesses/${business.id}` },
        { title: 'Edit', href: `/businesses/${business.id}/edit` },
    ];

    const { data, setData, post, processing, errors } = useForm({
        name: business.name,
        name_bn: business.name_bn ?? '',
        email: business.email ?? '',
        phone: business.phone ?? '',
        address: business.address ?? '',
        division: business.division ?? '',
        district: business.district ?? '',
        postal_code: business.postal_code ?? '',
        currency: business.currency,
        timezone: business.timezone,
        locale: business.locale,
        trade_license_no: business.trade_license_no ?? '',
        bin_number: business.bin_number ?? '',
        tin_number: business.tin_number ?? '',
        logo: null as File | null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('business.update', business.id));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${business.name}`} />

            <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
                <form onSubmit={submit}>
                    <Card>
                        <CardHeader>
                            <CardTitle>Edit Business</CardTitle>
                            <CardDescription>Update your business profile and contact information.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Business Name *</Label>
                                <Input
                                    id="name"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="name_bn">Bangla Name</Label>
                                <Input
                                    id="name_bn"
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                />
                                <InputError message={errors.name_bn} />
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="phone">Phone</Label>
                                    <Input
                                        id="phone"
                                        value={data.phone}
                                        onChange={(e) => setData('phone', e.target.value)}
                                    />
                                    <InputError message={errors.phone} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                    />
                                    <InputError message={errors.email} />
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="logo">Logo (PNG/JPG/WebP, max 2MB)</Label>
                                <Input
                                    id="logo"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => setData('logo', e.target.files?.[0] ?? null)}
                                />
                                <InputError message={errors.logo} />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={route('business.show', business.id)}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing} className="gap-2">
                                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                                    Save Changes
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </form>
            </div>
        </AppLayout>
    );
}
