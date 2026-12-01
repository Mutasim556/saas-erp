import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerOpeningBalanceForm, type OpeningBalanceFormData } from '../../components/CustomerOpeningBalances/CustomerOpeningBalanceForm';

interface Props {
    openingBalance: any;
    customers: any[];
    shops: any[];
}

export default function CustomerOpeningBalanceEdit({ openingBalance, customers, shops }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customer Opening Balances', href: '/grocery/customer-opening-balances' },
        { title: openingBalance.reference_number, href: `/grocery/customer-opening-balances/${openingBalance.id}` },
        { title: 'Edit', href: `/grocery/customer-opening-balances/${openingBalance.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm<OpeningBalanceFormData>({
        customer_id: String(openingBalance.customer_id),
        shop_id: openingBalance.shop_id ? String(openingBalance.shop_id) : '',
        opening_type: openingBalance.opening_type ?? 'receivable',
        amount: openingBalance.amount != null ? String(openingBalance.amount) : '',
        opening_date: openingBalance.opening_date ?? '',
        due_date: openingBalance.due_date ?? '',
        source_reference: openingBalance.source_reference ?? '',
        notes: openingBalance.notes ?? '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/customer-opening-balances/${openingBalance.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${openingBalance.reference_number}`} />
            <CustomerOpeningBalanceForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                referenceNumber={openingBalance.reference_number}
                customers={customers}
                shops={shops}
                isEdit
                cancelHref={`/grocery/customer-opening-balances/${openingBalance.id}`}
                submitLabel="Save Changes"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
