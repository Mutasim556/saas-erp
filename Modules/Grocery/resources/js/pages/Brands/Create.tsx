import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { BrandForm, type BrandFormData } from '../../components/BrandForm';
import GroceryLayout from '../../layouts/GroceryLayout';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Brands', href: '/grocery/brands' },
    { title: 'Add Brand', href: '/grocery/brands/create' },
];

export default function BrandsCreate() {
    const { data, setData, post, processing, errors } = useForm<BrandFormData>({
        name: '',
        name_bn: '',
        code: '',
        manufacturer: '',
        country_code: '',
        website: '',
        color: 'emerald',
        description: '',
        sort_order: 0,
        logo: null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('grocery.brands.store'));
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title="Add Brand" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Add Brand</h1>
                    <p className="text-sm text-muted-foreground">Create a new product brand for your business.</p>
                </div>

                <BrandForm
                    data={data}
                    setData={setData}
                    errors={errors}
                    processing={processing}
                    submitLabel="Create Brand"
                    cancelHref={route('grocery.brands.index')}
                    onSubmit={submit}
                />
            </div>
        </GroceryLayout>
    );
}
