import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import {
    OpeningStockForm,
    type OpeningStockFormData,
    type OpeningStockVariantOption,
    type OpeningStockWarehouseOption,
} from '../../components/Inventory/OpeningStockForm';

interface Props {
    warehouses: OpeningStockWarehouseOption[];
    variants: OpeningStockVariantOption[];
    nextReference: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Opening Stock', href: '/grocery/opening-stock' },
    { title: 'New Opening Stock', href: '/grocery/opening-stock/create' },
];

export default function OpeningStockCreate({ warehouses, variants, nextReference }: Props) {
    const { data, setData, post, processing, errors } = useForm<OpeningStockFormData>({
        warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
        opening_date: new Date().toISOString().slice(0, 10),
        notes: '',
        items: [
            {
                variant_id: variants[0]?.id ? String(variants[0].id) : '',
                variant_unit_id: '',
                quantity: '1',
                opening_unit_cost: '',
                notes: '',
            },
        ],
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/opening-stock');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Opening Stock" />
            <OpeningStockForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                warehouses={warehouses}
                variants={variants}
                referenceNumber={nextReference}
                cancelHref="/grocery/opening-stock"
                submitLabel="Save Draft"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
