import { Head, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { SupplierForm, type SupplierFormData, type SupplierTypeOption } from '../../components/Suppliers/SupplierForm';

interface Props {
    supplier: any;
    supplierTypes?: SupplierTypeOption[];
}

export default function SupplierEdit({ supplier, supplierTypes = [] }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Suppliers', href: '/grocery/suppliers' },
        { title: supplier.supplier_code, href: `/grocery/suppliers/${supplier.id}` },
        { title: 'Edit', href: `/grocery/suppliers/${supplier.id}/edit` },
    ];

    const primaryContact =
        supplier.contacts?.find((c: any) => c.is_primary) ?? supplier.contacts?.[0] ?? null;
    const primaryAddress =
        supplier.addresses?.find((a: any) => a.address_type === 'registered_office') ??
        supplier.addresses?.[0] ??
        null;

    const { data, setData, put, processing, errors } = useForm<SupplierFormData>({
        name: supplier.name ?? '',
        name_bn: supplier.name_bn ?? '',
        supplier_type_id: supplier.supplier_type_id ? String(supplier.supplier_type_id) : '',
        legal_business_name: supplier.legal_business_name ?? '',
        primary_phone: supplier.primary_phone ?? '',
        alternative_phone: supplier.alternative_phone ?? '',
        email: supplier.email ?? '',
        website: supplier.website ?? '',
        trade_license_number: supplier.trade_license_number ?? '',
        bin_number: supplier.bin_number ?? '',
        tin_number: supplier.tin_number ?? '',
        payment_terms_type: supplier.payment_terms_type ?? 'cash',
        credit_period_days: supplier.credit_period_days != null ? String(supplier.credit_period_days) : '',
        credit_limit: supplier.credit_limit != null ? String(supplier.credit_limit) : '',
        default_lead_time_days: supplier.default_lead_time_days != null ? String(supplier.default_lead_time_days) : '',
        is_preferred: Boolean(supplier.is_preferred),
        status: supplier.status ?? 'active',
        primary_contact_name: primaryContact?.name ?? '',
        address_line: primaryAddress?.address_line ?? '',
        district: primaryAddress?.district ?? '',
        area: primaryAddress?.area ?? '',
        notes: supplier.notes ?? '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/suppliers/${supplier.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${supplier.supplier_code}`} />
            <SupplierForm
                data={data}
                setData={setData}
                errors={errors as Record<string, string>}
                processing={processing}
                supplierTypes={supplierTypes}
                supplierCode={supplier.supplier_code}
                isEdit
                cancelHref={`/grocery/suppliers/${supplier.id}`}
                submitLabel="Save Changes"
                onSubmit={submit}
            />
        </AppLayout>
    );
}
