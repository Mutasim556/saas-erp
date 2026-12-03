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

type SubcategoryCreateForm = CategoryFormData & {
    parent_id: string;
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Subcategories', href: '/grocery/subcategories' },
    { title: 'Add Subcategory', href: '/grocery/subcategories/create' },
];

export default function SubcategoriesCreate({
    parents,
    defaultParentId,
}: {
    parents: ParentOption[];
    defaultParentId: string;
}) {
    const { data, setData, post, processing, errors } = useForm<SubcategoryCreateForm>({
        parent_id: defaultParentId || (parents[0]?.id ? String(parents[0].id) : ''),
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
        post(route('grocery.subcategories.store'));
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title="Add Subcategory" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Add Subcategory</h1>
                    <p className="text-sm text-muted-foreground">Create a level-2 subcategory under an active root category.</p>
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
                            <option value="">Select parent category...</option>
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
                    setData={(k, v) => setData(k, v as SubcategoryCreateForm[typeof k])}
                    errors={errors}
                    processing={processing}
                    submitLabel="Create Subcategory"
                    cancelHref={route('grocery.subcategories.index')}
                    onSubmit={submit}
                />
            </div>
        </GroceryLayout>
    );
}
