import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerForm, type CustomerFormData, type CustomerGroupOption, type ShopOption } from '../../components/Customers/CustomerForm';

interface Props {
    nextCode: string;
    hasWalkInCustomer: boolean;
    shops: ShopOption[];
    customerGroups?: CustomerGroupOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customers', href: '/grocery/customers' },
    { title: 'New Customer', href: '/grocery/customers/create' },
];

export default function CustomerCreate({ nextCode, hasWalkInCustomer, shops = [], customerGroups = [] }: Props) {
    const { data, setData, post, processing, errors } = useForm<CustomerFormData>({
        identity_type: 'individual',
        customer_type: 'retail',
        customer_group_id: '',
        is_walk_in: false,
        name: '',
        name_bn: '',
        legal_organization_name: '',
        primary_phone: '',
        alternative_phone: '',
        email: '',
        website: '',
        primary_contact_person: '',
        registration_shop_id: '',
        preferred_shop_id: '',
        preferred_language: 'en',
        pricing_preference: 'retail',
        national_id: '',
        date_of_birth: '',
        gender: '',
        address_line: '',
        district: '',
        area: '',
        postal_code: '',
        tax_id: '',
        allow_credit: false,
        credit_eligibility_requested: false,
        credit_limit: '',
        credit_period_days: '',
        status: 'active',
        notes: '',
        image: null,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/customers', { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Customer" />
            <CustomerForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                customerCode={nextCode}
                shops={shops}
                customerGroups={customerGroups}
                hasOtherWalkIn={hasWalkInCustomer}
                cancelHref="/grocery/customers"
                submitLabel="Save Customer"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
