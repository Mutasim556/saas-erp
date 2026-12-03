import { Head, useForm } from '@inertiajs/react';
import {
    StockTransferForm,
    type StockTransferFormData,
    type TransferVariantOption,
    type TransferWarehouseOption,
} from '../../components/Inventory/StockTransferForm';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    nextNumber: string;
    shops: { id: number; name: string }[];
    warehouses: TransferWarehouseOption[];
    variants: TransferVariantOption[];
    preselectedVariantId?: string;
    preselectedSourceWarehouseId?: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Stock Transfers', href: '/grocery/stock-transfers' },
    { title: 'New Transfer', href: '/grocery/stock-transfers/create' },
];

export default function StockTransferCreate({
    nextNumber,
    warehouses,
    variants,
    preselectedVariantId,
    preselectedSourceWarehouseId,
}: Props) {
    const hasPreselectedSource = Boolean(
        preselectedSourceWarehouseId && warehouses.some((w) => String(w.id) === preselectedSourceWarehouseId),
    );
    const initialSourceWh = hasPreselectedSource
        ? (preselectedSourceWarehouseId as string)
        : (warehouses[0]?.id ? String(warehouses[0].id) : '');
    const initialSourceShop = warehouses.find((w) => String(w.id) === initialSourceWh)?.shop_id;
    const initialDestWh = warehouses.find((w) => String(w.id) !== initialSourceWh)?.id;
    const initialDestShop = warehouses.find((w) => w.id === initialDestWh)?.shop_id;

    const { data, setData, post, transform, processing, errors } = useForm<StockTransferFormData>({
        source_shop_id: initialSourceShop ? String(initialSourceShop) : '',
        source_warehouse_id: initialSourceWh,
        destination_shop_id: initialDestShop ? String(initialDestShop) : '',
        destination_warehouse_id: initialDestWh ? String(initialDestWh) : '',
        requested_date: new Date().toISOString().slice(0, 10),
        expected_arrival_date: '',
        transfer_reason: '',
        notes: '',
        items: [
            {
                variant_id: preselectedVariantId || '',
                sales_unit_id: '',
                conversion_numerator: '1',
                conversion_denominator: '1',
                requested_quantity: preselectedVariantId ? '1' : '1',
                batch_id: '',
                notes: '',
            },
        ],
    });

    const handleSaveDraft = (e: React.FormEvent) => {
        e.preventDefault();
        transform((d) => ({ ...d, submit_now: false }));
        post('/grocery/stock-transfers');
    };

    const handleSubmitForApproval = () => {
        transform((d) => ({ ...d, submit_now: true }));
        post('/grocery/stock-transfers');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Stock Transfer" />
            <StockTransferForm
                title="New Stock Transfer Request"
                subtitle="Create a non-posting transfer request with live source availability, unit conversions, and provisional carrying value."
                referenceNumber={nextNumber}
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                warehouses={warehouses}
                variants={variants}
                cancelHref="/grocery/stock-transfers"
                submitLabel="Save Draft"
                onSaveDraft={handleSaveDraft}
                onSubmitForApproval={handleSubmitForApproval}
            />
        </AppLayout>
    );
}
