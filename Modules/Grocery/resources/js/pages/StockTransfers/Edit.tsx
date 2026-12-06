import { Head, useForm } from '@inertiajs/react';
import {
    StockTransferForm,
    type StockTransferFormData,
    type TransferVariantOption,
    type TransferWarehouseOption,
} from '../../components/Inventory/StockTransferForm';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface TransferItem {
    id: number;
    variant_id: number;
    sales_unit_id?: number | null;
    conversion_numerator?: string | number | null;
    conversion_denominator?: string | number | null;
    requested_quantity: string | number;
    batch_id?: number | null;
    notes?: string | null;
}

interface Transfer {
    id: number;
    transfer_number: string;
    source_shop_id: number | null;
    source_warehouse_id: number;
    destination_shop_id: number | null;
    destination_warehouse_id: number;
    requested_date: string;
    expected_arrival_date?: string | null;
    transfer_reason: string | null;
    notes: string | null;
    items: TransferItem[];
}

interface Props {
    transfer: Transfer;
    shops: { id: number; name: string }[];
    warehouses: TransferWarehouseOption[];
    variants: TransferVariantOption[];
}

export default function StockTransferEdit({ transfer, warehouses, variants }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Stock Transfers', href: '/grocery/stock-transfers' },
        { title: transfer.transfer_number, href: `/grocery/stock-transfers/${transfer.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm<StockTransferFormData>({
        source_shop_id: transfer.source_shop_id ? String(transfer.source_shop_id) : '',
        source_warehouse_id: String(transfer.source_warehouse_id),
        destination_shop_id: transfer.destination_shop_id ? String(transfer.destination_shop_id) : '',
        destination_warehouse_id: String(transfer.destination_warehouse_id),
        requested_date: transfer.requested_date?.slice(0, 10) || new Date().toISOString().slice(0, 10),
        expected_arrival_date: transfer.expected_arrival_date?.slice(0, 10) || '',
        transfer_reason: transfer.transfer_reason || '',
        notes: transfer.notes || '',
        items:
            transfer.items.length > 0
                ? transfer.items.map((item) => ({
                      variant_id: String(item.variant_id),
                      sales_unit_id: item.sales_unit_id ? String(item.sales_unit_id) : '',
                      conversion_numerator: item.conversion_numerator ? String(item.conversion_numerator) : '1',
                      conversion_denominator: item.conversion_denominator ? String(item.conversion_denominator) : '1',
                      requested_quantity: String(item.requested_quantity),
                      batch_id: item.batch_id ? String(item.batch_id) : '',
                      notes: item.notes || '',
                  }))
                : [
                      {
                          variant_id: '',
                          sales_unit_id: '',
                          conversion_numerator: '1',
                          conversion_denominator: '1',
                          requested_quantity: '1',
                          batch_id: '',
                          notes: '',
                      },
                  ],
    });

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/stock-transfers/${transfer.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${transfer.transfer_number}`} />
            <StockTransferForm
                title={`Edit ${transfer.transfer_number}`}
                subtitle="Update draft warehouse routing, unit conversions, and product quantities before submission."
                referenceNumber={transfer.transfer_number}
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                warehouses={warehouses}
                variants={variants}
                cancelHref="/grocery/stock-transfers"
                submitLabel="Update Draft"
                onSaveDraft={handleSave}
            />
        </AppLayout>
    );
}
