import InputError from '@/components/input-error';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { CategoryForm, type CategoryFormData } from '../../components/CategoryForm';
import GroceryLayout from '../../layouts/GroceryLayout';

interface ParentOption {
    id: number;
    name: string;
    name_bn: string | null;
}

interface SubcategoryEditProps {
    subcategory: {
        id: number;
        parent_id: number;
        name: string;
        name_bn: string | null;
        code: string;
        description: string | null;
        icon: string;
        color: string;
        sort_order: number;
    };
    parents: ParentOption[];
}

type SubcategoryEditForm = CategoryFormData & {
    parent_id: string;
};

export default function SubcategoriesEdit({ subcategory, parents }: SubcategoryEditProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Subcategories', href: '/grocery/subcategories' },
        { title: subcategory.name, href: `/grocery/subcategories/${subcategory.id}` },
        { title: 'Edit', href: `/grocery/subcategories/${subcategory.id}/edit` },
    ];

    const { data, setData, post, processing, errors } = useForm<SubcategoryEditForm>({
        parent_id: String(subcategory.parent_id),
        name: subcategory.name,
        name_bn: subcategory.name_bn ?? '',
        code: subcategory.code,
        description: subcategory.description ?? '',
        icon: subcategory.icon,
        color: subcategory.color,
        sort_order: subcategory.sort_order,
        image: null,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('grocery.subcategories.update', subcategory.id));
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${subcategory.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Edit Subcategory</h1>
                    <p className="text-sm text-muted-foreground">Update subcategory details or reassign its parent category.</p>
                </div>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Parent Category *</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Label htmlFor="parent_id" className="sr-only">
                            Parent Category
                        </Label>
                        <select
                            id="parent_id"
                            required
                            value={data.parent_id}
                            onChange={(e) => setData('parent_id', e.target.value)}
                            className="flex h-9 w-full max-w-md rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                        >
                            {parents.map((p) => (
                                <option key={p.id} value={String(p.id)}>
                                    {p.name} {p.name_bn ? `(${p.name_bn})` : ''}
                                </option>
                            ))}
                        </select>
                        <InputError message={errors.parent_id} />
                    </CardContent>
                </Card>

                <CategoryForm
                    data={data}
                    setData={(k, v) => setData(k, v as SubcategoryEditForm[typeof k])}
                    errors={errors}
                    processing={processing}
                    submitLabel="Save Changes"
                    cancelHref={route('grocery.subcategories.show', subcategory.id)}
                    isEdit
                    onSubmit={submit}
                />
            </div>
        </GroceryLayout>
    );
}
