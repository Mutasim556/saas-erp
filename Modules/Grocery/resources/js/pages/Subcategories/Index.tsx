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
    ChevronDown,
    ChevronRight,
    Download,
    Eye,
    FolderTree,
    Layers,
    LayoutGrid,
    List,
    MoreHorizontal,
    PauseCircle,
    Pencil,
    Plus,
    Search,
} from 'lucide-react';
import { FormEventHandler, useMemo, useState } from 'react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';

interface SubcategoryItem {
    id: number;
    parent_id: number;
    parent_name: string | null;
    parent_status: string | null;
    name: string;
    name_bn: string | null;
    code: string;
    slug: string;
    icon: string;
    color: string;
    sort_order: number;
    status: string;
    is_effectively_active: boolean;
}

interface RootCategorySummary {
    id: number;
    name: string;
    name_bn: string | null;
    icon: string | null;
    color: string | null;
    status: string;
}

interface SubcategoriesIndexProps {
    subcategories: {
        data: SubcategoryItem[];
    };
    rootCategories: RootCategorySummary[];
    filters: {
        search: string;
        status: string;
        parent_id: string;
    };
    stats: {
        total: number;
        active: number;
        inactive: number;
        parents: number;
    };
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Subcategories', href: '/grocery/subcategories' },
];

export default function SubcategoriesIndex({
    subcategories,
    rootCategories,
    filters,
    stats,
    canCreate,
}: SubcategoriesIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [parentId, setParentId] = useState(filters.parent_id);
    const [viewMode, setViewMode] = useState<'tree' | 'grid' | 'table'>('tree');
    const [expandedParents, setExpandedParents] = useState<Record<number, boolean>>(() =>
        Object.fromEntries(rootCategories.map((r) => [r.id, true])),
    );

    const applyFilters: FormEventHandler = (e) => {
        e.preventDefault();
        router.get(
            route('grocery.subcategories.index'),
            { search, status, parent_id: parentId },
            { preserveState: true, replace: true },
        );
    };

    const groupedByParent = useMemo(() => {
        const map = new Map<number, SubcategoryItem[]>();
        for (const sub of subcategories.data) {
            const list = map.get(sub.parent_id) ?? [];
            list.push(sub);
            map.set(sub.parent_id, list);
        }
        return map;
    }, [subcategories.data]);

    const toggleAll = (open: boolean) => {
        setExpandedParents(Object.fromEntries(rootCategories.map((r) => [r.id, open])));
    };

    return (
        <GroceryLayout breadcrumbs={breadcrumbs}>
            <Head title="Subcategories" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Product Subcategories</h1>
                        <p className="text-sm text-muted-foreground">Two-level category hierarchy for your grocery catalog.</p>
                    </div>
                    {canCreate && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                className="gap-1.5"
                                onClick={() => router.post(route('grocery.subcategories.import-templates'))}
                            >
                                <Download className="size-4" aria-hidden="true" />
                                <span>Import BD Subcategories</span>
                            </Button>
                            <Button asChild size="sm" className="gap-1.5">
                                <Link href={route('grocery.subcategories.create')}>
                                    <Plus className="size-4" aria-hidden="true" />
                                    <span>Add Subcategory</span>
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Subcategories" value={stats.total} icon={Layers} color="indigo" />
                    <StatCard title="Active" value={stats.active} icon={CheckCircle2} color="emerald" />
                    <StatCard title="Inactive" value={stats.inactive} icon={PauseCircle} color="amber" />
                    <StatCard title="Parent Categories" value={stats.parents} icon={FolderTree} color="blue" />
                </div>

                {/* Filter & Action Bar */}
                <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <form onSubmit={applyFilters} className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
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
                            value={parentId}
                            onChange={(e) => setParentId(e.target.value)}
                            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                            aria-label="Filter by parent category"
                        >
                            <option value="">All Parents</option>
                            {rootCategories.map((p) => (
                                <option key={p.id} value={String(p.id)}>
                                    {p.name}
                                </option>
                            ))}
                        </select>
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

                    <div className="flex items-center gap-1 self-end sm:self-auto">
                        {viewMode === 'tree' && (
                            <>
                                <Button type="button" size="sm" variant="ghost" onClick={() => toggleAll(true)}>
                                    Expand All
                                </Button>
                                <Button type="button" size="sm" variant="ghost" onClick={() => toggleAll(false)}>
                                    Collapse All
                                </Button>
                            </>
                        )}
                        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
                            <Button
                                type="button"
                                size="icon"
                                className="size-8"
                                variant={viewMode === 'tree' ? 'secondary' : 'ghost'}
                                onClick={() => setViewMode('tree')}
                                aria-label="Tree view"
                            >
                                <FolderTree className="size-4" />
                            </Button>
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
                </div>

                {/* Content */}
                {subcategories.data.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Layers className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                            <p className="text-sm font-medium">No subcategories found</p>
                            <p className="mt-1 text-xs text-muted-foreground">Create a subcategory under an active root category.</p>
                        </CardContent>
                    </Card>
                ) : viewMode === 'tree' ? (
                    <div className="space-y-3">
                        {rootCategories
                            .filter((r) => groupedByParent.has(r.id))
                            .map((parent) => {
                                const children = groupedByParent.get(parent.id) ?? [];
                                const isOpen = expandedParents[parent.id] ?? true;
                                const ParentIcon = getCategoryIcon(parent.icon);
                                const parentColor = getCategoryColor(parent.color);

                                return (
                                    <Card key={parent.id} className="overflow-hidden">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setExpandedParents((prev) => ({ ...prev, [parent.id]: !isOpen }))
                                            }
                                            className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-muted/30"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`flex size-9 items-center justify-center rounded-lg ${parentColor.iconClass}`}>
                                                    <ParentIcon className="size-4" aria-hidden="true" />
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-foreground">{parent.name}</div>
                                                    {parent.name_bn && (
                                                        <div className="text-xs text-muted-foreground">{parent.name_bn}</div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Badge variant="secondary">{children.length}</Badge>
                                                {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                                            </div>
                                        </button>

                                        {isOpen && (
                                            <div className="divide-y divide-border border-t border-border">
                                                {children.map((sub) => {
                                                    const SubIcon = getCategoryIcon(sub.icon);
                                                    const subColor = getCategoryColor(sub.color);
                                                    return (
                                                        <div key={sub.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 pl-10 transition-colors hover:bg-muted/20">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <div className={`flex size-8 shrink-0 items-center justify-center rounded-md ${subColor.iconClass}`}>
                                                                    <SubIcon className="size-4" aria-hidden="true" />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="truncate text-sm font-medium">{sub.name}</div>
                                                                    <div className="text-xs text-muted-foreground">{sub.code}</div>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-3">
                                                                <StatusSwitch
                                                                    status={sub.status}
                                                                    href={route('grocery.subcategories.status', sub.id)}
                                                                    disabled={!canCreate}
                                                                    label={`Toggle ${sub.name} status`}
                                                                />
                                                                {canCreate && (
                                                                    <Button size="sm" variant="outline" asChild className="h-8 gap-1">
                                                                        <Link href={route('grocery.subcategories.edit', sub.id)}>
                                                                            <Pencil className="size-3" />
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
                                                                            <Link href={route('grocery.subcategories.show', sub.id)} className="flex items-center gap-2">
                                                                                <Eye className="size-3.5" />
                                                                                View Details
                                                                            </Link>
                                                                        </DropdownMenuItem>
                                                                        {canCreate && sub.status !== 'archived' && (
                                                                            <>
                                                                                <DropdownMenuSeparator />
                                                                                <DropdownMenuItem
                                                                                    onClick={() =>
                                                                                        router.patch(
                                                                                            route('grocery.subcategories.status', sub.id),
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
                                        )}
                                    </Card>
                                );
                            })}
                    </div>
                ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {subcategories.data.map((sub) => {
                            const Icon = getCategoryIcon(sub.icon);
                            const color = getCategoryColor(sub.color);
                            return (
                                <div
                                    key={sub.id}
                                    className="flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${color.iconClass}`}>
                                                <Icon className="size-4" aria-hidden="true" />
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="truncate text-sm font-semibold">{sub.name}</h3>
                                                {sub.name_bn && (
                                                    <p className="truncate text-xs text-muted-foreground">{sub.name_bn}</p>
                                                )}
                                            </div>
                                        </div>
                                        <StatusSwitch
                                            status={sub.status}
                                            href={route('grocery.subcategories.status', sub.id)}
                                            disabled={!canCreate}
                                            label={`Toggle ${sub.name} status`}
                                        />
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <Badge variant="secondary" className="text-[11px] font-normal">
                                            {sub.parent_name}
                                        </Badge>
                                        <Badge variant="outline" className="text-[11px] font-normal">
                                            {sub.code}
                                        </Badge>
                                    </div>

                                    <div className="flex items-center justify-end gap-1.5 border-t border-border/60 pt-2.5">
                                        <Button size="sm" variant="ghost" asChild className="h-7 px-2 text-xs">
                                            <Link href={route('grocery.subcategories.show', sub.id)}>View</Link>
                                        </Button>
                                        {canCreate && (
                                            <Button size="sm" variant="outline" asChild className="h-7 px-2 text-xs">
                                                <Link href={route('grocery.subcategories.edit', sub.id)}>Edit</Link>
                                            </Button>
                                        )}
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
                                        <th className="px-4 py-3 font-medium">Subcategory</th>
                                        <th className="px-4 py-3 font-medium">Parent Category</th>
                                        <th className="px-4 py-3 font-medium">Code</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {subcategories.data.map((sub) => {
                                        const Icon = getCategoryIcon(sub.icon);
                                        const color = getCategoryColor(sub.color);
                                        return (
                                            <tr key={sub.id} className="transition-colors hover:bg-muted/30">
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${color.iconClass}`}>
                                                            <Icon className="size-4" aria-hidden="true" />
                                                        </div>
                                                        <div>
                                                            <div className="font-medium">{sub.name}</div>
                                                            {sub.name_bn && (
                                                                <div className="text-xs text-muted-foreground">{sub.name_bn}</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge variant="secondary" className="text-xs font-normal">{sub.parent_name}</Badge>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge variant="outline" className="text-xs font-normal">{sub.code}</Badge>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <StatusSwitch
                                                        status={sub.status}
                                                        href={route('grocery.subcategories.status', sub.id)}
                                                        disabled={!canCreate}
                                                        label={`Toggle ${sub.name} status`}
                                                    />
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button size="sm" variant="ghost" asChild>
                                                            <Link href={route('grocery.subcategories.show', sub.id)}>View</Link>
                                                        </Button>
                                                        {canCreate && (
                                                            <Button size="sm" variant="outline" asChild>
                                                                <Link href={route('grocery.subcategories.edit', sub.id)}>Edit</Link>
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
