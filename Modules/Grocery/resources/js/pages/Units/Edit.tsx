import { Head, useForm } from '@inertiajs/react';
import { Scale } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { UnitForm, type UnitFormData, type UnitTypeOption } from '../../components/Units/UnitForm';

interface UnitRecord {
    id: number;
    name: string;
    name_bn: string | null;
    short_name: string;
    short_name_bn: string | null;
    code: string;
    unit_type: string;
    allow_decimal: boolean;
    decimal_precision: number;
    is_base_unit: boolean;
    description: string | null;
    color: string | null;
    status: string;
    sort_order: number;
}

interface Props {
    unit: UnitRecord;
    unitTypes: UnitTypeOption[];
}

export default function EditUnit({ unit, unitTypes }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Units', href: '/grocery/units' },
        { title: unit.name, href: `/grocery/units/${unit.id}` },
        { title: 'Edit', href: `/grocery/units/${unit.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm<UnitFormData>({
        name: unit.name,
        name_bn: unit.name_bn ?? '',
        short_name: unit.short_name,
        short_name_bn: unit.short_name_bn ?? '',
        code: unit.code,
        unit_type: unit.unit_type,
        allow_decimal: unit.allow_decimal,
        decimal_precision: unit.decimal_precision,
        is_base_unit: unit.is_base_unit,
        description: unit.description ?? '',
        color: unit.color ?? 'emerald',
        status: unit.status,
        sort_order: unit.sort_order ?? 0,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/units/${unit.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${unit.name}`} />

            <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Scale className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            Edit Unit: {unit.name}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Update measurement unit details, decimal precision, and base unit settings.
                        </p>
                    </div>
                </div>

                <UnitForm
                    data={data}
                    setData={setData}
                    errors={errors}
                    processing={processing}
                    unitTypes={unitTypes}
                    onSubmit={handleSubmit}
                    submitLabel="Save Changes"
                    cancelHref="/grocery/units"
                />
            </div>
        </AppLayout>
    );
}
