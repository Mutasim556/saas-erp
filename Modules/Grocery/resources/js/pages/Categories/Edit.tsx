import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { CategoryForm, type CategoryFormData } from '../../components/CategoryForm';
import GroceryLayout from '../../layouts/GroceryLayout';

interface CategoryEditProps {
    category: {
        id: number;
        name: string;
        name_bn: string | null;
        code: string;
        description: string | null;
        icon: string;
        color: string;
        sort_order: number;
    };
}

export default function CategoriesEdit({ category }: CategoryEditProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Categories', href: '/grocery/categories' },
        { title: category.name, href: `/grocery/categories/${category.id}` },
        { title: 'Edit', href: `/grocery/categories/${category.id}/edit` },
    ];

    const { data, setData, post, processing, errors } = useForm<CategoryFormData>({
        name: category.name,
        name_bn: category.name_bn ?? '',
        code: category.code,
        description: category.description ?? '',
        icon: category.icon,
        color: category.color,
        sort_order: category.sort_order,
        image: null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('grocery.categories.update', category.id));
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${category.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Edit Category</h1>
                    <p className="text-sm text-muted-foreground">Update category details, icon, and color accent.</p>
                </div>

                <CategoryForm
                    data={data}
                    setData={setData}
                    errors={errors}
                    processing={processing}
                    submitLabel="Save Changes"
                    cancelHref={route('grocery.categories.show', category.id)}
                    isEdit
                    onSubmit={submit}
                />
            </div>
        </GroceryLayout>
    );
}
