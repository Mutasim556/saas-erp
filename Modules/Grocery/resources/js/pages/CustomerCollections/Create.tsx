import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerCollectionForm, type CustomerCollectionFormData } from '../../components/CustomerCollections/CustomerCollectionForm';

interface Props {
    nextReference: string;
    customers: any[];
    shops: any[];
    paymentMethods: any[];
    financialAccounts: any[];
    obligations: any[];
    advances: any[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customer Due Collection', href: '/grocery/customer-collections' },
    { title: 'New Collection', href: '/grocery/customer-collections/create' },
];

export default function CustomerCollectionCreate({
    nextReference,
    customers = [],
    shops = [],
    paymentMethods = [],
    financialAccounts = [],
    obligations = [],
    advances = [],
}: Props) {
    const { data, setData, post, transform, processing, errors } = useForm<CustomerCollectionFormData>({
        customer_id: customers[0]?.id ? String(customers[0].id) : '',
        shop_id: shops[0]?.id ? String(shops[0].id) : '',
        collection_type: 'due_collection',
        collection_date: new Date().toISOString().slice(0, 10),
        applied_advance_amount: '0',
        notes: '',
        tenders: [
            {
                payment_method_id: paymentMethods[0]?.id ? String(paymentMethods[0].id) : '',
                financial_account_id: financialAccounts[0]?.id ? String(financialAccounts[0].id) : '',
                amount: '',
                reference: '',
            },
        ],
        allocations: [],
    });

    const submitWithPost = (shouldPost: boolean) => {
        transform((formData) => ({
            ...formData,
            post_now: shouldPost,
        }));
        post('/grocery/customer-collections');
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        submitWithPost(false);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Customer Collection" />
            <CustomerCollectionForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                referenceNumber={nextReference}
                customers={customers}
                shops={shops}
                paymentMethods={paymentMethods}
                financialAccounts={financialAccounts}
                obligations={obligations}
                advances={advances}
                cancelHref="/grocery/customer-collections"
                submitLabel="Save Draft"
                onSubmit={submit}
                onPost={() => submitWithPost(true)}
            />
        </AppLayout>
    );
}
