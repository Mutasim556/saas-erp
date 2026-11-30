import { StatCard } from '@/components/stat-card';
import { StatusSwitch } from '@/components/status-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    CheckCircle2,
    Eye,
    LayoutGrid,
    List,
    MoreHorizontal,
    Package,
    PauseCircle,
    Pencil,
    Plus,
    Search,
    Sparkles,
} from 'lucide-react';
import { FormEventHandler, useState } from 'react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';

interface CategoryItem {
    id: number;
    name: string;
    name_bn: string | null;
    code: string;
    slug: string;
    description: string | null;
    children_count: number;
    icon: string;
    color: string;
    image_url: string | null;
    sort_order: number;
    status: string;
}

interface CategoriesIndexProps {
    categories: {
        data: CategoryItem[];
    };
    filters: {
        search: string;
        status: string;
    };
    stats: {
        total: number;
        active: number;
        inactive: number;
        archived: number;
    };
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Categories', href: '/grocery/categories' },
];

export default function CategoriesIndex({ categories, filters, stats, canCreate }: CategoriesIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

    const applyFilters: FormEventHandler = (e) => {
        e.preventDefault();
        router.get(route('grocery.categories.index'), { search, status }, { preserveState: true, replace: true });
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title="Categories" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Product Categories</h1>
                        <p className="text-sm text-muted-foreground">Organize your grocery catalog across all shops.</p>
                    </div>
                    {canCreate && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                className="gap-1.5"
                                onClick={() => router.post(route('grocery.categories.import-templates'))}
                            >
                                <Sparkles className="size-4" aria-hidden="true" />
                                <span>Import BD Templates</span>
                            </Button>
                            <Button asChild size="sm" className="gap-1.5">
                                <Link href={route('grocery.categories.create')}>
                                    <Plus className="size-4" aria-hidden="true" />
                                    <span>Add Category</span>
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Categories" value={stats.total} icon={Package} color="indigo" />
                    <StatCard title="Active" value={stats.active} icon={CheckCircle2} color="emerald" />
                    <StatCard title="Inactive" value={stats.inactive} icon={PauseCircle} color="amber" />
                    <StatCard title="Archived" value={stats.archived} icon={Archive} color="rose" />
                </div>

                {/* Filter & Action Bar */}
                <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <form onSubmit={applyFilters} className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                        <div className="relative flex-1 sm:max-w-xs">
                            <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden="true" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search EN, বাংলা, or code..."
                                className="h-9 pl-9"
                            />
                        </div>
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                            aria-label="Filter by status"
                        >
                            <option value="">All Statuses</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="archived">Archived</option>
                        </select>
                        <Button type="submit" variant="secondary" size="sm">
                            Filter
                        </Button>
                    </form>

                    <div className="flex items-center gap-1 self-end rounded-lg border border-border p-0.5 sm:self-auto">
                        <Button
                            type="button"
                            size="icon"
                            className="size-8"
                            variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                            onClick={() => setViewMode('grid')}
                            aria-label="Grid view"
                        >
                            <LayoutGrid className="size-4" />
                        </Button>
                        <Button
                            type="button"
                            size="icon"
                            className="size-8"
                            variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                            onClick={() => setViewMode('table')}
                            aria-label="Table view"
                        >
                            <List className="size-4" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                {categories.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Package className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                            <p className="text-sm font-medium">No categories found</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Add a category manually or import the Bangladesh grocery templates.
                            </p>
                        </CardContent>
                    </Card>
                ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {categories.data.map((cat) => {
                            const Icon = getCategoryIcon(cat.icon);
                            const color = getCategoryColor(cat.color);
                            return (
                                <div
                                    key={cat.id}
                                    className="flex flex-col justify-between gap-4 rounded-xl border border-border/70 bg-card p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-3.5 min-w-0">
                                            <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${color.iconClass}`}>
                                                <Icon className="size-5" aria-hidden="true" />
                                            </div>
                                            <div className="min-w-0 space-y-0.5">
                                                <h3 className="truncate text-base font-semibold text-foreground">{cat.name}</h3>
                                                {cat.name_bn && (
                                                    <p className="truncate text-xs text-muted-foreground">{cat.name_bn}</p>
                                                )}
                                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                                    <Badge variant="outline" className="text-[11px] font-normal">
                                                        {cat.code}
                                                    </Badge>
                                                    <Badge variant="secondary" className="text-[11px] font-normal">
                                                        {cat.children_count} subcategories
                                                    </Badge>
                                                </div>
                                            </div>
                                        </div>

                                        <StatusSwitch
                                            status={cat.status}
                                            href={route('grocery.categories.status', cat.id)}
                                            disabled={!canCreate}
                                            label={`Toggle ${cat.name} status`}
                                        />
                                    </div>

                                    {cat.description && (
                                        <p className="line-clamp-2 text-xs text-muted-foreground">{cat.description}</p>
                                    )}

                                    <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-3">
                                        {canCreate && (
                                            <Button size="sm" variant="outline" asChild className="h-8 gap-1.5">
                                                <Link href={route('grocery.categories.edit', cat.id)}>
                                                    <Pencil className="size-3.5" aria-hidden="true" />
                                                    Edit
                                                </Link>
                                            </Button>
                                        )}
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button size="icon" variant="ghost" className="size-8" aria-label="More actions">
                                                    <MoreHorizontal className="size-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem asChild>
                                                    <Link href={route('grocery.categories.show', cat.id)} className="flex items-center gap-2">
                                                        <Eye className="size-3.5" />
                                                        View Details
                                                    </Link>
                                                </DropdownMenuItem>
                                                {canCreate && cat.status !== 'archived' && (
                                                    <>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                router.patch(
                                                                    route('grocery.categories.status', cat.id),
                                                                    { status: 'archived' },
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                            className="flex items-center gap-2 text-amber-600 dark:text-amber-400"
                                                        >
                                                            <Archive className="size-3.5" />
                                                            Archive
                                                        </DropdownMenuItem>
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <Card>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Category</th>
                                        <th className="px-4 py-3 font-medium">Code</th>
                                        <th className="px-4 py-3 font-medium">Subcategories</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {categories.data.map((cat) => {
                                        const Icon = getCategoryIcon(cat.icon);
                                        const color = getCategoryColor(cat.color);
                                        return (
                                            <tr key={cat.id} className="transition-colors hover:bg-muted/30">
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${color.iconClass}`}>
                                                            <Icon className="size-4" aria-hidden="true" />
                                                        </div>
                                                        <div>
                                                            <div className="font-medium">{cat.name}</div>
                                                            {cat.name_bn && (
                                                                <div className="text-xs text-muted-foreground">{cat.name_bn}</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge variant="outline" className="text-xs font-normal">{cat.code}</Badge>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">{cat.children_count}</td>
                                                <td className="px-4 py-3">
                                                    <StatusSwitch
                                                        status={cat.status}
                                                        href={route('grocery.categories.status', cat.id)}
                                                        disabled={!canCreate}
                                                        label={`Toggle ${cat.name} status`}
                                                    />
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button size="sm" variant="ghost" asChild>
                                                            <Link href={route('grocery.categories.show', cat.id)}>View</Link>
                                                        </Button>
                                                        {canCreate && (
                                                            <Button size="sm" variant="outline" asChild>
                                                                <Link href={route('grocery.categories.edit', cat.id)}>Edit</Link>
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}
            </div>
        </GroceryLayout>
    );
}
