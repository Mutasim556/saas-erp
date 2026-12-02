import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerOpeningBalanceForm, type OpeningBalanceFormData } from '../../components/CustomerOpeningBalances/CustomerOpeningBalanceForm';

interface Props {
    nextReference: string;
    customers: any[];
    shops: any[];
    preselectedCustomerId?: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customer Opening Balances', href: '/grocery/customer-opening-balances' },
    { title: 'New', href: '/grocery/customer-opening-balances/create' },
];

export default function CustomerOpeningBalanceCreate({ nextReference, customers, shops, preselectedCustomerId = '' }: Props) {
    const { data, setData, post, processing, errors } = useForm<OpeningBalanceFormData>({
        customer_id: preselectedCustomerId || (customers[0]?.id ? String(customers[0].id) : ''),
        shop_id: '',
        opening_type: 'receivable',
        amount: '',
        opening_date: new Date().toISOString().slice(0, 10),
        due_date: '',
        source_reference: '',
        notes: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/customer-opening-balances');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Customer Opening Balance" />
            <CustomerOpeningBalanceForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                referenceNumber={nextReference}
                customers={customers}
                shops={shops}
                cancelHref="/grocery/customer-opening-balances"
                submitLabel="Save Draft"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
