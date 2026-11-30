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

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Shops', href: '/businesses/shops' },
    { title: 'Create Shop', href: '/businesses/shops/create' },
];

export default function ShopsCreate() {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        name_bn: '',
        code: '',
        type: 'retail',
        phone: '',
        email: '',
        address: '',
        division: '',
        district: '',
        upazila: '',
        postal_code: '',
        opened_at: '',
        is_primary: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('business.shops.store'));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Shop" />

            <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
                <form onSubmit={submit}>
                    <Card>
                        <CardHeader>
                            <CardTitle>Create Shop</CardTitle>
                            <CardDescription>Add a new retail or wholesale shop to your business.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Shop Name *</Label>
                                    <Input
                                        id="name"
                                        required
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="e.g. Mirpur Branch"
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="code">Shop Code (optional)</Label>
                                    <Input
                                        id="code"
                                        value={data.code}
                                        onChange={(e) => setData('code', e.target.value)}
                                        placeholder="Auto-generated if blank"
                                    />
                                    <InputError message={errors.code} />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="name_bn">Bangla Name (optional)</Label>
                                    <Input
                                        id="name_bn"
                                        value={data.name_bn}
                                        onChange={(e) => setData('name_bn', e.target.value)}
                                    />
                                    <InputError message={errors.name_bn} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="type">Shop Type *</Label>
                                    <select
                                        id="type"
                                        value={data.type}
                                        onChange={(e) => setData('type', e.target.value)}
                                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                                    >
                                        <option value="retail">Retail</option>
                                        <option value="wholesale">Wholesale</option>
                                        <option value="both">Both</option>
                                    </select>
                                    <InputError message={errors.type} />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="phone">Phone</Label>
                                    <Input
                                        id="phone"
                                        value={data.phone}
                                        onChange={(e) => setData('phone', e.target.value)}
                                        placeholder="01XXXXXXXXX"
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
                                <Label htmlFor="address">Address</Label>
                                <Input
                                    id="address"
                                    value={data.address}
                                    onChange={(e) => setData('address', e.target.value)}
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={route('business.shops.index')}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing} className="gap-2">
                                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                                    Create Shop
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </form>
            </div>
        </AppLayout>
    );
}
