import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    conversion: {
        id: number;
        numerator: string;
        denominator: string;
        description: string | null;
        status: string;
        from_unit?: { name: string; short_name: string };
        to_unit?: { name: string; short_name: string };
    };
}

export default function EditUnitConversion({ conversion }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Unit Conversions', href: '/grocery/unit-conversions' },
        { title: 'Edit', href: `/grocery/unit-conversions/${conversion.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm({
        numerator: conversion.numerator,
        denominator: conversion.denominator,
        description: conversion.description ?? '',
        status: conversion.status,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/unit-conversions/${conversion.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Edit Unit Conversion" />

            <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
                <h1 className="text-xl font-semibold sm:text-2xl">
                    Edit Conversion: {conversion.from_unit?.short_name} → {conversion.to_unit?.short_name}
                </h1>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Exact Ratio</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label>Numerator *</Label>
                                <Input
                                    value={data.numerator}
                                    onChange={(e) => setData('numerator', e.target.value)}
                                    required
                                />
                                {errors.numerator && <p className="text-xs text-destructive">{errors.numerator}</p>}
                            </div>
                            <div className="space-y-2">
                                <Label>Denominator</Label>
                                <Input
                                    value={data.denominator}
                                    onChange={(e) => setData('denominator', e.target.value)}
                                />
                                {errors.denominator && <p className="text-xs text-destructive">{errors.denominator}</p>}
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex justify-end gap-3">
                        <Button type="button" variant="outline" asChild>
                            <Link href="/grocery/unit-conversions">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Cancel
                            </Link>
                        </Button>
                        <Button type="submit" disabled={processing}>
                            <Save className="mr-2 h-4 w-4" />
                            Save Changes
                        </Button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
