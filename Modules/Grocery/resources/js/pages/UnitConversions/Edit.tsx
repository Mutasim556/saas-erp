import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { UnitConversionForm, type UnitConversionFormData } from '../../components/Units/UnitConversionForm';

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

    const { data, setData, put, processing, errors } = useForm<UnitConversionFormData>({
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
            <UnitConversionForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                isEdit
                readOnlyPair={{
                    fromLabel: conversion.from_unit?.short_name ?? 'Source',
                    toLabel: conversion.to_unit?.short_name ?? 'Target',
                }}
                cancelHref="/grocery/unit-conversions"
                submitLabel="Save Changes"
                onSubmit={handleSubmit}
            />
        </AppLayout>
    );
}
