import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { BatchForm, type BatchFormData } from '../../components/Inventory/BatchForm';

interface Props {
    batch: {
        id: number;
        batch_code: string;
        manufacturer_batch_number: string | null;
        manufacturing_date: string | null;
        expiry_date: string | null;
        notes: string | null;
        variant?: { sku: string; name: string; product?: { name: string } | null } | null;
    };
}

export default function BatchEdit({ batch }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Batch Management', href: '/grocery/batches' },
        { title: batch.batch_code, href: `/grocery/batches/${batch.id}` },
        { title: 'Edit', href: `/grocery/batches/${batch.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm<BatchFormData>({
        manufacturer_batch_number: batch.manufacturer_batch_number ?? '',
        manufacturing_date: batch.manufacturing_date ? batch.manufacturing_date.slice(0, 10) : '',
        expiry_date: batch.expiry_date ? batch.expiry_date.slice(0, 10) : '',
        notes: batch.notes ?? '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/batches/${batch.id}`);
    };

    const variantLabel = `${batch.variant?.product?.name ?? ''} — ${batch.variant?.name ?? ''} (${batch.variant?.sku ?? ''})`;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${batch.batch_code}`} />
            <BatchForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                batchCode={batch.batch_code}
                readOnlyVariantLabel={variantLabel}
                isEdit
                cancelHref={`/grocery/batches/${batch.id}`}
                submitLabel="Save Changes"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
