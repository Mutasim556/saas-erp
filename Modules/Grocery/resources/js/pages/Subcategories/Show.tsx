import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';

interface SubcategoryDetail {
    id: number;
    parent_id: number;
    parent_name: string | null;
    parent_status: string | null;
    name: string;
    name_bn: string | null;
    code: string;
    slug: string;
    description: string | null;
    icon: string;
    color: string;
    sort_order: number;
    status: string;
    is_effectively_active: boolean;
    can_edit: boolean;
}

export default function SubcategoriesShow({ subcategory }: { subcategory: SubcategoryDetail }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Subcategories', href: '/grocery/subcategories' },
        { title: subcategory.name, href: `/grocery/subcategories/${subcategory.id}` },
    ];

    const Icon = getCategoryIcon(subcategory.icon);
    const color = getCategoryColor(subcategory.color);

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title={subcategory.name} />

            <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${color.iconClass}`}>
                            <Icon className="size-6" aria-hidden="true" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{subcategory.name}</h1>
                            <p className="text-sm text-muted-foreground">Parent: {subcategory.parent_name}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={subcategory.is_effectively_active ? 'secondary' : 'outline'}>
                            {subcategory.status}
                        </Badge>
                        {subcategory.can_edit && (
                            <>
                                <Button asChild size="sm">
                                    <Link href={route('grocery.subcategories.edit', subcategory.id)}>Edit</Link>
                                </Button>
                                {subcategory.status === 'active' ? (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('grocery.subcategories.status', subcategory.id), {
                                                status: 'inactive',
                                            })
                                        }
                                    >
                                        Deactivate
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            router.patch(route('grocery.subcategories.status', subcategory.id), {
                                                status: 'active',
                                            })
                                        }
                                    >
                                        Activate
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                </div>

                {!subcategory.is_effectively_active && subcategory.status === 'active' && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                        This subcategory is currently unavailable because its parent category ({subcategory.parent_name}) is{' '}
                        {subcategory.parent_status}.
                    </div>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle>Subcategory Details</CardTitle>
                        <CardDescription>Hierarchy, code, and display metadata.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">Code</dt>
                                <dd className="font-medium">{subcategory.code}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Slug</dt>
                                <dd className="font-medium">{subcategory.slug}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Sort Order</dt>
                                <dd className="font-medium">{subcategory.sort_order}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">Description</dt>
                                <dd className="font-medium">{subcategory.description || '—'}</dd>
                            </div>
                        </dl>
                    </CardContent>
                </Card>
            </div>
        </GroceryLayout>
    );
}
