import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { CategoryForm, type CategoryFormData } from '../../components/CategoryForm';
import GroceryLayout from '../../layouts/GroceryLayout';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Categories', href: '/grocery/categories' },
    { title: 'Add Category', href: '/grocery/categories/create' },
];

export default function CategoriesCreate() {
    const { data, setData, post, processing, errors } = useForm<CategoryFormData>({
        name: '',
        name_bn: '',
        code: '',
        description: '',
        icon: 'Package',
        color: 'emerald',
        sort_order: 0,
        status: 'active',
        image: null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('grocery.categories.store'));
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title="Add Category" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Add Category</h1>
                    <p className="text-sm text-muted-foreground">Create a new root-level grocery product category.</p>
                </div>

                <CategoryForm
                    data={data}
                    setData={setData}
                    errors={errors}
                    processing={processing}
                    submitLabel="Create Category"
                    cancelHref={route('grocery.categories.index')}
                    onSubmit={submit}
                />
            </div>
        </GroceryLayout>
    );
}
