import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { SupplierForm, type SupplierFormData, type SupplierTypeOption } from '../../components/Suppliers/SupplierForm';

interface Props {
    supplierTypes: SupplierTypeOption[];
    nextCode: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Suppliers', href: '/grocery/suppliers' },
    { title: 'New Supplier', href: '/grocery/suppliers/create' },
];

export default function SupplierCreate({ supplierTypes = [], nextCode }: Props) {
    const { data, setData, post, processing, errors } = useForm<SupplierFormData>({
        name: '',
        name_bn: '',
        supplier_type_id: supplierTypes[0]?.id ? String(supplierTypes[0].id) : '',
        legal_business_name: '',
        primary_phone: '',
        alternative_phone: '',
        email: '',
        website: '',
        trade_license_number: '',
        bin_number: '',
        tin_number: '',
        payment_terms_type: 'cash',
        credit_period_days: '15',
        credit_limit: '0',
        default_lead_time_days: '2',
        is_preferred: false,
        status: 'active',
        primary_contact_name: '',
        address_line: '',
        district: '',
        area: '',
        notes: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/suppliers');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Supplier" />
            <SupplierForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                supplierTypes={supplierTypes}
                supplierCode={nextCode}
                cancelHref="/grocery/suppliers"
                submitLabel="Save Supplier"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
