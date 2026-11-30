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

interface WarehouseEditProps {
    warehouse: {
        id: number;
        name: string;
        name_bn: string | null;
        code: string;
        type: string;
        phone: string | null;
        email: string | null;
        address: string | null;
        description: string | null;
    };
}

export default function WarehousesEdit({ warehouse }: WarehouseEditProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Warehouses', href: '/businesses/warehouses' },
        { title: warehouse.name, href: `/businesses/warehouses/${warehouse.id}` },
        { title: 'Edit', href: `/businesses/warehouses/${warehouse.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm({
        name: warehouse.name,
        name_bn: warehouse.name_bn ?? '',
        code: warehouse.code,
        type: warehouse.type,
        phone: warehouse.phone ?? '',
        email: warehouse.email ?? '',
        address: warehouse.address ?? '',
        description: warehouse.description ?? '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put(route('business.warehouses.update', warehouse.id));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${warehouse.name}`} />

            <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
                <form onSubmit={submit}>
                    <Card>
                        <CardHeader>
                            <CardTitle>Edit Warehouse</CardTitle>
                            <CardDescription>Update warehouse profile and contact details.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Warehouse Name *</Label>
                                    <Input id="name" required value={data.name} onChange={(e) => setData('name', e.target.value)} />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="code">Warehouse Code *</Label>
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
                            <div className="flex justify-end gap-2 pt-2">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={route('business.warehouses.show', warehouse.id)}>Cancel</Link>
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
