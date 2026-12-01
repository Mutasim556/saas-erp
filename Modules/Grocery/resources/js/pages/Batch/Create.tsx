import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { BatchForm, type BatchFormData, type BatchVariantOption } from '../../components/Inventory/BatchForm';

interface Props {
    variants: BatchVariantOption[];
    nextBatchCode: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Batch Management', href: '/grocery/batches' },
    { title: 'Register Batch', href: '/grocery/batches/create' },
];

export default function BatchCreate({ variants, nextBatchCode }: Props) {
    const { data, setData, post, processing, errors } = useForm<BatchFormData>({
        variant_id: variants[0]?.id ? String(variants[0].id) : '',
        manufacturer_batch_number: '',
        manufacturing_date: '',
        expiry_date: '',
        notes: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/batches');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Register Batch" />
            <BatchForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                variants={variants}
                batchCode={nextBatchCode}
                cancelHref="/grocery/batches"
                submitLabel="Register Batch"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
