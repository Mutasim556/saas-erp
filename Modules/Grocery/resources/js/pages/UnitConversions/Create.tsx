import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import {
    UnitConversionForm,
    type UnitConversionFormData,
    type UnitConversionOption,
} from '../../components/Units/UnitConversionForm';

interface Props {
    units: UnitConversionOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Unit Conversions', href: '/grocery/unit-conversions' },
    { title: 'Create', href: '/grocery/unit-conversions/create' },
];

export default function CreateUnitConversion({ units }: Props) {
    const { data, setData, post, processing, errors } = useForm<UnitConversionFormData>({
        from_unit_id: '',
        to_unit_id: '',
        numerator: '1',
        denominator: '1',
        description: '',
        status: 'active',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/unit-conversions');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Unit Conversion" />
            <UnitConversionForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                units={units}
                cancelHref="/grocery/unit-conversions"
                submitLabel="Create Conversion"
                onSubmit={handleSubmit}
            />
        </AppLayout>
    );
}
