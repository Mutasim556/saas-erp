import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { BrandForm, type BrandFormData } from '../../components/BrandForm';
import GroceryLayout from '../../layouts/GroceryLayout';

interface BrandEditProps {
    brand: {
        id: number;
        name: string;
        name_bn: string | null;
        code: string;
        manufacturer: string | null;
        country_code: string | null;
        website: string | null;
        color: string;
        description: string | null;
        sort_order: number;
    };
}

export default function BrandsEdit({ brand }: BrandEditProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Brands', href: '/grocery/brands' },
        { title: brand.name, href: `/grocery/brands/${brand.id}` },
        { title: 'Edit', href: `/grocery/brands/${brand.id}/edit` },
    ];

    const { data, setData, post, processing, errors } = useForm<BrandFormData>({
        name: brand.name,
        name_bn: brand.name_bn ?? '',
        code: brand.code,
        manufacturer: brand.manufacturer ?? '',
        country_code: brand.country_code ?? '',
        website: brand.website ?? '',
        color: brand.color,
        description: brand.description ?? '',
        sort_order: brand.sort_order,
        logo: null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('grocery.brands.update', brand.id));
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${brand.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Edit Brand</h1>
                    <p className="text-sm text-muted-foreground">Update brand details and appearance.</p>
                </div>

                <BrandForm
                    data={data}
                    setData={setData}
                    errors={errors}
                    processing={processing}
                    submitLabel="Save Changes"
                    cancelHref={route('grocery.brands.show', brand.id)}
                    isEdit
                    onSubmit={submit}
                />
            </div>
        </GroceryLayout>
    );
}
