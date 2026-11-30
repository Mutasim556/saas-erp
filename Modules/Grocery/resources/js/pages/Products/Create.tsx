import { Head, useForm } from '@inertiajs/react';
import { Package } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { ProductForm, type ProductFormData } from '../../components/Products/ProductForm';
import type { UnitOption } from '../../components/Products/ProductConfigurationPreview';

interface Props {
    categories: Array<{ id: number; name: string; name_bn?: string | null }>;
    subcategories: Array<{ id: number; parent_id: number; name: string; name_bn?: string | null }>;
    brands: Array<{ id: number; name: string }>;
    units: UnitOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Products', href: '/grocery/products' },
    { title: 'Create Product', href: '/grocery/products/create' },
];

export default function CreateProduct({ categories, subcategories, brands, units }: Props) {
    const { data, setData, post, processing, errors } = useForm<ProductFormData>({
        name: '',
        name_bn: '',
        code: '',
        category_id: '',
        subcategory_id: '',
        brand_id: '',
        product_type: 'loose',
        base_unit_id: '',
        net_content_quantity: '',
        net_content_unit_id: '',
        track_batches: false,
        track_expiry: false,
        image: null,
        remove_image: false,
        description: '',
        status: 'active',
        product_units: [],
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/products', { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Product" />

            <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                        <Package className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Create Product</h1>
                        <p className="text-sm text-muted-foreground">
                            Configure a loose or packaged grocery product with its base unit and packaging conversions.
                        </p>
                    </div>
                </div>

                <ProductForm
                    data={data}
                    setData={setData}
                    errors={errors as Record<string, string>}
                    processing={processing}
                    categories={categories}
                    subcategories={subcategories}
                    brands={brands}
                    units={units}
                    onSubmit={handleSubmit}
                    submitLabel="Save Product"
                    cancelHref="/grocery/products"
                />
            </div>
        </AppLayout>
    );
}
