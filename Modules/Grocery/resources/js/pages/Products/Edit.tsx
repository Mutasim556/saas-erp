import { Head, useForm } from '@inertiajs/react';
import { Package } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { ProductForm, type ProductFormData } from '../../components/Products/ProductForm';
import type { UnitOption } from '../../components/Products/ProductConfigurationPreview';
import type { ProductTypeValue } from '../../components/Products/ProductTypeSelector';

interface Props {
    product: {
        id: number;
        name: string;
        name_bn: string | null;
        code: string;
        category_id: number;
        subcategory_id: number | null;
        brand_id: number | null;
        product_type: ProductTypeValue;
        base_unit_id: number;
        net_content_quantity: string | null;
        net_content_unit_id: number | null;
        track_batches: boolean;
        track_expiry: boolean;
        image: string | null;
        description: string | null;
        status: string;
        product_units: Array<{
            unit_id: number;
            numerator: string;
            denominator: string;
            is_purchase_unit: boolean;
            is_sales_unit: boolean;
            is_default_purchase_unit: boolean;
            is_default_sales_unit: boolean;
        }>;
    };
    categories: Array<{ id: number; name: string; name_bn?: string | null }>;
    subcategories: Array<{ id: number; parent_id: number; name: string; name_bn?: string | null }>;
    brands: Array<{ id: number; name: string }>;
    units: UnitOption[];
}

export default function EditProduct({ product, categories, subcategories, brands, units }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Products', href: '/grocery/products' },
        { title: product.name, href: `/grocery/products/${product.id}` },
        { title: 'Edit', href: `/grocery/products/${product.id}/edit` },
    ];

    const { data, setData, post, processing, errors } = useForm<ProductFormData & { _method: string }>({
        _method: 'PUT',
        name: product.name,
        name_bn: product.name_bn ?? '',
        code: product.code,
        category_id: String(product.category_id),
        subcategory_id: product.subcategory_id ? String(product.subcategory_id) : '',
        brand_id: product.brand_id ? String(product.brand_id) : '',
        product_type: product.product_type,
        base_unit_id: String(product.base_unit_id),
        net_content_quantity: product.net_content_quantity ?? '',
        net_content_unit_id: product.net_content_unit_id ? String(product.net_content_unit_id) : '',
        track_batches: product.track_batches,
        track_expiry: product.track_expiry,
        image: null,
        remove_image: false,
        description: product.description ?? '',
        status: product.status,
        product_units: (product.product_units ?? []).map((pu) => ({
            unit_id: String(pu.unit_id),
            numerator: pu.numerator,
            denominator: pu.denominator,
            is_purchase_unit: pu.is_purchase_unit,
            is_sales_unit: pu.is_sales_unit,
            is_default_purchase_unit: pu.is_default_purchase_unit,
            is_default_sales_unit: pu.is_default_sales_unit,
        })),
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/grocery/products/${product.id}`, { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${product.name}`} />

            <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
                        <Package className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Edit Product: {product.name}</h1>
                        <p className="text-sm text-muted-foreground">
                            Update product details, unit configurations, and tracking preferences.
                        </p>
                    </div>
                </div>

                <ProductForm
                    data={data}
                    setData={(k, v) => setData(k as keyof ProductFormData, v)}
                    errors={errors as Record<string, string>}
                    processing={processing}
                    categories={categories}
                    subcategories={subcategories}
                    brands={brands}
                    units={units}
                    existingImageUrl={product.image ? `/storage/${product.image}` : null}
                    onSubmit={handleSubmit}
                    submitLabel="Save Changes"
                    cancelHref="/grocery/products"
                />
            </div>
        </AppLayout>
    );
}
