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

interface WarehousesCreateProps {
    shops: Array<{ id: number; name: string; code: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Warehouses', href: '/businesses/warehouses' },
    { title: 'Create Warehouse', href: '/businesses/warehouses/create' },
];

export default function WarehousesCreate({ shops }: WarehousesCreateProps) {
    const { data, setData, post, processing, errors } = useForm({
        shop_id: shops[0]?.id ? String(shops[0].id) : '',
        name: '',
        name_bn: '',
        code: '',
        type: 'sales_floor',
        phone: '',
        email: '',
        address: '',
        description: '',
        is_sellable: true,
        is_default: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('business.warehouses.store'));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Warehouse" />

            <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
                <form onSubmit={submit}>
                    <Card>
                        <CardHeader>
                            <CardTitle>Create Warehouse</CardTitle>
                            <CardDescription>Add a shop-linked or independent stock location.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="shop_id">Location Ownership</Label>
                                <select
                                    id="shop_id"
                                    value={data.shop_id}
                                    onChange={(e) => setData('shop_id', e.target.value)}
                                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                                >
                                    <option value="">Independent Business Warehouse</option>
                                    {shops.map((s) => (
                                        <option key={s.id} value={String(s.id)}>
                                            Shop: {s.name} ({s.code})
                                        </option>
                                    ))}
                                </select>
                                <InputError message={errors.shop_id} />
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Warehouse Name *</Label>
                                    <Input
                                        id="name"
                                        required
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="e.g. Main Sales Floor"
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="code">Warehouse Code (optional)</Label>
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
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="type">Warehouse Type *</Label>
                                    <select
                                        id="type"
                                        value={data.type}
                                        onChange={(e) => setData('type', e.target.value)}
                                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                                    >
                                        <option value="sales_floor">Sales Floor</option>
                                        <option value="backroom">Backroom</option>
                                        <option value="central_warehouse">Central Warehouse</option>
                                        <option value="godown">Godown</option>
                                        <option value="cold_storage">Cold Storage</option>
                                        <option value="distribution_center">Distribution Center</option>
                                        <option value="quarantine">Quarantine (Non-sellable)</option>
                                        <option value="damaged_stock">Damaged Stock (Non-sellable)</option>
                                        <option value="other">Other</option>
                                    </select>
                                    <InputError message={errors.type} />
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
                                <Label htmlFor="address">Address</Label>
                                <Input id="address" value={data.address} onChange={(e) => setData('address', e.target.value)} />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={route('business.warehouses.index')}>Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={processing} className="gap-2">
                                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                                    Create Warehouse
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </form>
            </div>
        </AppLayout>
    );
}
