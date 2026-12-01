import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { CustomerGroupForm, type CustomerGroupFormData } from '../../components/CustomerGroups/CustomerGroupForm';

interface Props {
    group: any;
    approvedIcons: string[];
    approvedColors: string[];
}

export default function CustomerGroupEdit({ group, approvedIcons, approvedColors }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customer Groups', href: '/grocery/customer-groups' },
        { title: group.group_code, href: `/grocery/customer-groups/${group.id}` },
        { title: 'Edit', href: `/grocery/customer-groups/${group.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm<CustomerGroupFormData>({
        name: group.name ?? '',
        name_bn: group.name_bn ?? '',
        description: group.description ?? '',
        icon: group.icon ?? 'users',
        color: group.color ?? 'emerald',
        pricing_preference: group.pricing_preference ?? 'inherit',
        credit_preference: group.credit_preference ?? 'none',
        is_default: Boolean(group.is_default),
        display_order: String(group.display_order ?? 0),
        status: group.status ?? 'active',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/customer-groups/${group.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${group.group_code}`} />
            <CustomerGroupForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                groupCode={group.group_code}
                approvedIcons={approvedIcons}
                approvedColors={approvedColors}
                isEdit
                cancelHref={`/grocery/customer-groups/${group.id}`}
                submitLabel="Save Changes"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
