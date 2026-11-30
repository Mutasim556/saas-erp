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

interface ShopEditProps {
    shop: {
        id: number;
        name: string;
        name_bn: string | null;
        code: string;
        type: string;
        phone: string | null;
        email: string | null;
        address: string | null;
    };
}

export default function ShopsEdit({ shop }: ShopEditProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Shops', href: '/businesses/shops' },
        { title: shop.name, href: `/businesses/shops/${shop.id}` },
        { title: 'Edit', href: `/businesses/shops/${shop.id}/edit` },
    ];

    const { data, setData, post, processing, errors } = useForm({
        name: shop.name,
        name_bn: shop.name_bn ?? '',
        code: shop.code,
        type: shop.type,
        phone: shop.phone ?? '',
        email: shop.email ?? '',
        address: shop.address ?? '',
        logo: null as File | null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('business.shops.update', shop.id));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${shop.name}`} />

            <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
                <form onSubmit={submit}>
                    <Card>
                        <CardHeader>
                            <CardTitle>Edit Shop</CardTitle>
                            <CardDescription>Update shop profile and contact information.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Shop Name *</Label>
                                    <Input id="name" required value={data.name} onChange={(e) => setData('name', e.target.value)} />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="code">Shop Code *</Label>
                                    <Input id="code" required value={data.code} onChange={(e) => setData('code', e.target.value)} />
                                    <InputError message={errors.code} />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="phone">Phone</Label>
                                    <Input id="phone" value={data.phone} onChange={(e) => setData('phone', e.target.value)} />
                                    <InputError message={errors.phone} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input id="email" type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} />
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
                                    <Link href={route('business.shops.show', shop.id)}>Cancel</Link>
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
