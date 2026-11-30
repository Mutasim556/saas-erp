import { Head, useForm } from '@inertiajs/react';
import { Scale } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { UnitForm, type UnitFormData, type UnitTypeOption } from '../../components/Units/UnitForm';

interface Props {
    unitTypes: UnitTypeOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Units', href: '/grocery/units' },
    { title: 'Create Unit', href: '/grocery/units/create' },
];

export default function CreateUnit({ unitTypes }: Props) {
    const { data, setData, post, processing, errors } = useForm<UnitFormData>({
        name: '',
        name_bn: '',
        short_name: '',
        short_name_bn: '',
        code: '',
        unit_type: 'weight',
        allow_decimal: true,
        decimal_precision: 3,
        is_base_unit: false,
        description: '',
        color: 'emerald',
        status: 'active',
        sort_order: 0,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/units');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Measurement Unit" />

            <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Scale className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            Create Measurement Unit
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Add a new unit for loose, packaged, weight, volume, or count-based products.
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
                    submitLabel="Create Unit"
                    cancelHref="/grocery/units"
                />
            </div>
        </AppLayout>
    );
}
