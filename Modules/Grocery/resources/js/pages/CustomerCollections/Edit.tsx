import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerCollectionForm, type CustomerCollectionFormData } from '../../components/CustomerCollections/CustomerCollectionForm';

interface Props {
    collection: any;
    customers: any[];
    shops: any[];
    paymentMethods: any[];
    financialAccounts: any[];
    obligations: any[];
    advances: any[];
}

export default function CustomerCollectionEdit({
    collection,
    customers = [],
    shops = [],
    paymentMethods = [],
    financialAccounts = [],
    obligations = [],
    advances = [],
}: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customer Due Collection', href: '/grocery/customer-collections' },
        { title: collection.reference_number, href: `/grocery/customer-collections/${collection.id}` },
        { title: 'Edit', href: `/grocery/customer-collections/${collection.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm<CustomerCollectionFormData>({
        customer_id: String(collection.customer_id),
        shop_id: collection.shop_id ? String(collection.shop_id) : '',
        collection_type: collection.collection_type ?? 'due_collection',
        collection_date: collection.collection_date ?? '',
        applied_advance_amount: String(collection.applied_advance_amount ?? 0),
        notes: collection.notes ?? '',
        tenders: (collection.tenders ?? []).map((t: any) => ({
            payment_method_id: String(t.payment_method_id),
            financial_account_id: String(t.financial_account_id),
            amount: String(t.amount),
            reference: t.reference ?? '',
        })),
        allocations: (collection.allocations ?? []).map((a: any) => ({
            obligation_id: Number(a.obligation_id),
            allocated_amount: String(a.allocated_amount),
        })),
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/customer-collections/${collection.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${collection.reference_number}`} />
            <CustomerCollectionForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                referenceNumber={collection.reference_number}
                customers={customers}
                shops={shops}
                paymentMethods={paymentMethods}
                financialAccounts={financialAccounts}
                obligations={obligations}
                advances={advances}
                isEdit
                cancelHref={`/grocery/customer-collections/${collection.id}`}
                submitLabel="Save Changes"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
