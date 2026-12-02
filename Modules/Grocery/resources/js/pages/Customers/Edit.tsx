import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerForm, type CustomerFormData, type CustomerGroupOption, type ShopOption } from '../../components/Customers/CustomerForm';

interface Props {
    customer: any;
    hasOtherWalkIn: boolean;
    shops: ShopOption[];
    customerGroups?: CustomerGroupOption[];
}

export default function CustomerEdit({ customer, hasOtherWalkIn, shops = [], customerGroups = [] }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customers', href: '/grocery/customers' },
        { title: customer.customer_code, href: `/grocery/customers/${customer.id}` },
        { title: 'Edit', href: `/grocery/customers/${customer.id}/edit` },
    ];

    const { data, setData, post, processing, errors } = useForm<CustomerFormData>({
        _method: 'put',
        identity_type: customer.identity_type ?? 'individual',
        customer_type: customer.customer_type ?? 'retail',
        customer_group_id: customer.customer_group_id ? String(customer.customer_group_id) : '',
        is_walk_in: Boolean(customer.is_walk_in),
        name: customer.name ?? '',
        name_bn: customer.name_bn ?? '',
        legal_organization_name: customer.legal_organization_name ?? '',
        primary_phone: customer.primary_phone ?? '',
        alternative_phone: customer.alternative_phone ?? '',
        email: customer.email ?? '',
        website: customer.website ?? '',
        primary_contact_person: customer.primary_contact_person ?? '',
        registration_shop_id: customer.registration_shop_id ? String(customer.registration_shop_id) : '',
        preferred_shop_id: customer.preferred_shop_id ? String(customer.preferred_shop_id) : '',
        preferred_language: customer.preferred_language ?? 'en',
        pricing_preference: customer.pricing_preference ?? 'retail',
        national_id: customer.national_id ?? '',
        date_of_birth: customer.date_of_birth ?? '',
        gender: customer.gender ?? '',
        address_line: customer.address_line ?? '',
        district: customer.district ?? '',
        area: customer.area ?? '',
        postal_code: customer.postal_code ?? '',
        tax_id: customer.tax_id ?? '',
        allow_credit: Boolean(customer.allow_credit),
        credit_eligibility_requested: Boolean(customer.credit_eligibility_requested),
        credit_limit: customer.credit_limit != null ? String(customer.credit_limit) : '',
        credit_period_days: customer.credit_period_days != null ? String(customer.credit_period_days) : '',
        status: customer.status ?? 'active',
        notes: customer.notes ?? '',
        image: null,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/grocery/customers/${customer.id}`, { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${customer.customer_code}`} />
            <CustomerForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                customerCode={customer.customer_code}
                shops={shops}
                customerGroups={customerGroups}
                existingImageUrl={customer.has_image ? `/grocery/customers/${customer.id}/image` : null}
                hasOtherWalkIn={hasOtherWalkIn}
                isEdit
                cancelHref={`/grocery/customers/${customer.id}`}
                submitLabel="Save Changes"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
