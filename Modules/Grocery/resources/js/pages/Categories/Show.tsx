import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';

interface CategoryDetail {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    slug: string;
    description: string | null;
    icon: string;
    color: string;
    image_url: string | null;
    sort_order: number;
    status: string;
    created_at: string | null;
    updated_at: string | null;
    can_edit: boolean;
}

export default function CategoriesShow({ category }: { category: CategoryDetail }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Categories', href: '/grocery/categories' },
        { title: category.name, href: `/grocery/categories/${category.id}` },
    ];

    const Icon = getCategoryIcon(category.icon);
    const color = getCategoryColor(category.color);

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title={category.name} />

            <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${color.iconClass}`}>
                            <Icon className="size-6" aria-hidden="true" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{category.name}</h1>
                            {category.name_bn && <p className="text-sm text-muted-foreground">{category.name_bn}</p>}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{category.status}</Badge>
                        {category.can_edit && (
                            <>
                                <Button asChild size="sm">
                                    <Link href={route('grocery.categories.edit', category.id)}>Edit</Link>
                                </Button>
                                {category.status === 'active' ? (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('grocery.categories.status', category.id), { status: 'inactive' })
                                        }
                                    >
                                        Deactivate
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('grocery.categories.status', category.id), { status: 'active' })
                                        }
                                    >
                                        Activate
                                    </Button>
                                )}
                                {category.status !== 'archived' && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() =>
                                            router.patch(route('grocery.categories.status', category.id), { status: 'archived' })
                                        }
                                    >
                                        Archive
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Category Details</CardTitle>
                        <CardDescription>Metadata and display configuration.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">Code</dt>
                                <dd className="font-medium">{category.code}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Slug</dt>
                                <dd className="font-medium">{category.slug}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Sort Order</dt>
                                <dd className="font-medium">{category.sort_order}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Color Accent</dt>
                                <dd className="font-medium capitalize">{category.color}</dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-xs text-muted-foreground">Description</dt>
                                <dd className="font-medium">{category.description || '—'}</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </GroceryLayout>
    );
}
