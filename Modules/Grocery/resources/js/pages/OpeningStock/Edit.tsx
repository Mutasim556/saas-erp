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
    document: {
        id: number;
        reference_number: string;
        warehouse_id: number;
        opening_date: string;
        notes: string | null;
        items: {
            variant_id: number;
            variant_unit_id: number | null;
            quantity: string;
            opening_unit_cost: string | null;
            notes: string | null;
        }[];
    };
    warehouses: OpeningStockWarehouseOption[];
    variants: OpeningStockVariantOption[];
}

export default function OpeningStockEdit({ document, warehouses, variants }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Opening Stock', href: '/grocery/opening-stock' },
        { title: document.reference_number, href: `/grocery/opening-stock/${document.id}` },
        { title: 'Edit', href: `/grocery/opening-stock/${document.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm<OpeningStockFormData>({
        warehouse_id: String(document.warehouse_id),
        opening_date: document.opening_date.slice(0, 10),
        notes: document.notes ?? '',
        items: document.items.map((item) => ({
            variant_id: String(item.variant_id),
            variant_unit_id: item.variant_unit_id ? String(item.variant_unit_id) : '',
            quantity: item.quantity,
            opening_unit_cost: item.opening_unit_cost ?? '',
            notes: item.notes ?? '',
        })),
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/opening-stock/${document.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${document.reference_number}`} />
            <OpeningStockForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                warehouses={warehouses}
                variants={variants}
                referenceNumber={document.reference_number}
                isEdit
                cancelHref={`/grocery/opening-stock/${document.id}`}
                submitLabel="Save Changes"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
