import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Layers, Package, Save, ShieldCheck } from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import type { UnitOption } from '../../components/Products/ProductConfigurationPreview';
import { ProductForm, type ProductFormData } from '../../components/Products/ProductForm';

interface Props {
    categories: Array<{ id: number; name: string; name_bn?: string | null }>;
    subcategories: Array<{ id: number; parent_id: number; name: string; name_bn?: string | null }>;
    brands: Array<{ id: number; name: string }>;
    units: UnitOption[];
    taxProfiles?: Array<{ id: number; code: string; name: string; classification: string; price_inclusion_mode: string }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Products', href: '/grocery/products' },
    { title: 'Create Product', href: '/grocery/products/create' },
];

export default function CreateProduct({ categories, subcategories, brands, units, taxProfiles = [] }: Props) {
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
        tax_profile_id: '',
        tax_inclusion_override: 'inherit',
        product_units: [],
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/products', { forceFormData: true });
    };

    const selectedCategory = categories.find((c) => String(c.id) === data.category_id);
    const selectedBrand = brands.find((b) => String(b.id) === data.brand_id);
    const selectedBaseUnit = units.find((u) => String(u.id) === data.base_unit_id);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Product" />

            <div className="erp-animate-in space-y-6 p-4 sm:p-6">
                <PageHeader
                    title="Create Product"
                    description="Configure a loose or packaged grocery product with its base unit and packaging conversions."
                    icon={Package}
                    accent="emerald"
                    meta={
                        <Badge variant="outline" className="font-mono text-xs uppercase">
                            {data.code || 'AUTO-SKU'}
                        </Badge>
                    }
                    actions={
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/products">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Cancel
                            </Link>
                        </Button>
                    }
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <ProductForm
                            data={data}
                            setData={setData}
                            errors={errors as Record<string, string>}
                            processing={processing}
                            categories={categories}
                            subcategories={subcategories}
                            brands={brands}
                            units={units}
                            taxProfiles={taxProfiles}
                            onSubmit={handleSubmit}
                            submitLabel="Save Product"
                            cancelHref="/grocery/products"
                        />
                    </div>

                    <aside className="space-y-5 lg:col-span-4">
                        <div className="lg:sticky lg:top-6 space-y-5">
                            <ErpSectionCard
                                title="Live Catalog Preview"
                                description="Real-time summary of product classification and tracking rules."
                                icon={Layers}
                                accent="indigo"
                            >
                                <div className="space-y-4 text-sm">
                                    <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-base font-semibold text-foreground">
                                                    {data.name || 'Untitled Product'}
                                                </p>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {data.name_bn || 'বাংলা নাম যুক্ত করা হয়নি'}
                                                </p>
                                            </div>
                                            <Badge
                                                className={
                                                    data.status === 'active'
                                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                        : 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
                                                }
                                            >
                                                {data.status}
                                            </Badge>
                                        </div>

                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            <Badge variant="outline" className="capitalize">
                                                {data.product_type}
                                            </Badge>
                                            {selectedBaseUnit && (
                                                <Badge variant="secondary">
                                                    Base: {selectedBaseUnit.short_name}
                                                </Badge>
                                            )}
                                            {selectedCategory && (
                                                <Badge variant="outline">{selectedCategory.name}</Badge>
                                            )}
                                            {selectedBrand && (
                                                <Badge variant="outline">{selectedBrand.name}</Badge>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-2.5 text-xs">
                                        <div className="flex items-center justify-between border-b border-border/50 pb-2">
                                            <span className="text-muted-foreground">Packaging Conversions</span>
                                            <span className="font-semibold text-foreground">
                                                {data.product_units.length} configured
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between border-b border-border/50 pb-2">
                                            <span className="text-muted-foreground">Batch Tracking</span>
                                            <Badge variant={data.track_batches ? 'default' : 'secondary'} className="text-[11px]">
                                                {data.track_batches ? 'Enabled' : 'Disabled'}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center justify-between pb-1">
                                            <span className="text-muted-foreground">Expiry Tracking</span>
                                            <Badge variant={data.track_expiry ? 'default' : 'secondary'} className="text-[11px]">
                                                {data.track_expiry ? 'Enabled' : 'Disabled'}
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                                        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                                        <span>
                                            Business-level master product. Shop-specific pricing and warehouse stock remain isolated per location.
                                        </span>
                                    </div>
                                </div>
                            </ErpSectionCard>
                        </div>
                    </aside>
                </div>
            </div>
        </AppLayout>
    );
}
