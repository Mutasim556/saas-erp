import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerGroupForm, type CustomerGroupFormData } from '../../components/CustomerGroups/CustomerGroupForm';

interface Props {
    nextCode: string;
    approvedIcons: string[];
    approvedColors: string[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Customer Groups', href: '/grocery/customer-groups' },
    { title: 'New Group', href: '/grocery/customer-groups/create' },
];

export default function CustomerGroupCreate({ nextCode, approvedIcons, approvedColors }: Props) {
    const { data, setData, post, processing, errors } = useForm<CustomerGroupFormData>({
        name: '',
        name_bn: '',
        description: '',
        icon: 'users',
        color: 'emerald',
        pricing_preference: 'retail',
        credit_preference: 'none',
        is_default: false,
        display_order: '0',
        status: 'active',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/customer-groups');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Customer Group" />
            <CustomerGroupForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                groupCode={nextCode}
                approvedIcons={approvedIcons}
                approvedColors={approvedColors}
                cancelHref="/grocery/customer-groups"
                submitLabel="Save Group"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
