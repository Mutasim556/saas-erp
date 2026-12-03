import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import {
    ArrowLeft,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Copy,
    Download,
    Edit3,
    Eye,
    FileCheck2,
    FolderPlus,
    FolderTree,
    GitBranch,
    Landmark,
    List,
    MoreHorizontal,
    Plus,
    Power,
    Receipt,
    ShieldCheck,
    Sparkles,
    Trash2,
    Truck,
    Users,
    Wallet,
    Warehouse,
    Zap,
} from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatBdt } from '../../components/pos/PosTypes';

interface CategoryRow {
    id: number;
    parent_id: number | null;
    name: string;
    name_bn?: string | null;
    code: string;
    classification: string;
    icon?: string | null;
    color?: string | null;
    description?: string | null;
    requires_approval: boolean;
    requires_attachment: boolean;
    is_system: boolean;
    is_active: boolean;
    sort_order: number;
    children_count: number;
    expenses_count: number;
    posted_total: number;
    parent?: { id: number; name: string } | null;
}

interface Props {
    categories: CategoryRow[];
    parentOptions: Array<{ id: number; name: string; code: string }>;
    kpis: {
        totalCategories: number;
        activeCategories: number;
        subcategoriesCount: number;
        approvalRequiredCount: number;
        inactiveCategories: number;
        postedTotal: number;
    };
    filters: {
        search: string;
        classification: string;
        status: string;
        requires_approval: string;
        requires_attachment: string;
        parent_id: string;
    };
}

const CLASSIFICATION_LABELS: Record<string, string> = {
    operating: 'Operating',
    administrative: 'Administrative',
    selling_distribution: 'Selling & Distribution',
    warehouse: 'Warehouse Operations',
    employee: 'Employee Related',
    financial: 'Financial Charges',
    other: 'Other',
};

const COLOR_MAP: Record<string, { bg: string; text: string; swatch: string }> = {
    indigo: { bg: 'bg-indigo-100 dark:bg-indigo-950', text: 'text-indigo-600 dark:text-indigo-400', swatch: 'bg-indigo-600' },
    blue: { bg: 'bg-sky-100 dark:bg-sky-950', text: 'text-sky-600 dark:text-sky-400', swatch: 'bg-sky-600' },
    emerald: { bg: 'bg-emerald-100 dark:bg-emerald-950', text: 'text-emerald-600 dark:text-emerald-400', swatch: 'bg-emerald-600' },
    amber: { bg: 'bg-amber-100 dark:bg-amber-950', text: 'text-amber-600 dark:text-amber-400', swatch: 'bg-amber-600' },
    rose: { bg: 'bg-rose-100 dark:bg-rose-950', text: 'text-rose-600 dark:text-rose-400', swatch: 'bg-rose-600' },
    violet: { bg: 'bg-violet-100 dark:bg-violet-950', text: 'text-violet-600 dark:text-violet-400', swatch: 'bg-violet-600' },
    slate: { bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-600 dark:text-slate-300', swatch: 'bg-slate-600' },
};

const ICON_MAP: Record<string, typeof FolderTree> = {
    FolderTree,
    Landmark,
    Sparkles,
    Zap,
    Users,
    Truck,
    Warehouse,
    Receipt,
    Wallet,
};

export default function ExpenseCategories({ categories, parentOptions, kpis, filters }: Props) {
    const [viewMode, setViewMode] = useState<'list' | 'hierarchy'>('list');
    const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
    const [selectedRowId, setSelectedRowId] = useState<number | null>(null);

    // Filter state
    const [search, setSearch] = useState(filters.search);
    const [classification, setClassification] = useState(filters.classification);
    const [status, setStatus] = useState(filters.status);
    const [requiresApproval, setRequiresApproval] = useState(filters.requires_approval);

    // Create/Edit modal state
    const [formOpen, setFormOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
    const [name, setName] = useState('');
    const [nameBn, setNameBn] = useState('');
    const [code, setCode] = useState('');
    const [parentId, setParentId] = useState<string>('');
    const [formClassification, setFormClassification] = useState('operating');
    const [description, setDescription] = useState('');
    const [formReqApproval, setFormReqApproval] = useState(false);
    const [formReqAttachment, setFormReqAttachment] = useState(false);
    const [formColor, setFormColor] = useState('indigo');
    const [formIcon, setFormIcon] = useState('FolderTree');
    const [formActive, setFormActive] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Details & Delete modals
    const [detailsCategory, setDetailsCategory] = useState<CategoryRow | null>(null);
    const [deleteCategory, setDeleteCategory] = useState<CategoryRow | null>(null);

    const applyFilters = (overrides?: Partial<typeof filters>) => {
        router.get(
            '/grocery/expenses/categories',
            {
                search: overrides?.search ?? search,
                classification: overrides?.classification ?? classification,
                status: overrides?.status ?? status,
                requires_approval: overrides?.requires_approval ?? requiresApproval,
            },
            { preserveState: true, replace: true }
        );
    };

    const clearFilters = () => {
        setSearch('');
        setClassification('all');
        setStatus('all');
        setRequiresApproval('all');
        router.get('/grocery/expenses/categories', {}, { preserveState: true, replace: true });
    };

    const openCreateModal = (presetParentId?: number) => {
        setEditingCategory(null);
        setName('');
        setNameBn('');
        setCode('');
        setParentId(presetParentId ? String(presetParentId) : '');
        setFormClassification('operating');
        setDescription('');
        setFormReqApproval(false);
        setFormReqAttachment(false);
        setFormColor('indigo');
        setFormIcon('FolderTree');
        setFormActive(true);
        setFormOpen(true);
    };

    const openEditModal = (cat: CategoryRow) => {
        setSelectedRowId(cat.id);
        setEditingCategory(cat);
        setName(cat.name);
        setNameBn(cat.name_bn || '');
        setCode(cat.code);
        setParentId(cat.parent_id ? String(cat.parent_id) : '');
        setFormClassification(cat.classification || 'operating');
        setDescription(cat.description || '');
        setFormReqApproval(Boolean(cat.requires_approval));
        setFormReqAttachment(Boolean(cat.requires_attachment));
        setFormColor(cat.color || 'indigo');
        setFormIcon(cat.icon || 'FolderTree');
        setFormActive(Boolean(cat.is_active));
        setFormOpen(true);
    };

    const handleDuplicate = (cat: CategoryRow) => {
        setSelectedRowId(cat.id);
        setEditingCategory(null);
        setName(`${cat.name} (Copy)`);
        setNameBn(cat.name_bn || '');
        setCode(`${cat.code}-COPY`);
        setParentId(cat.parent_id ? String(cat.parent_id) : '');
        setFormClassification(cat.classification || 'operating');
        setDescription(cat.description || '');
        setFormReqApproval(Boolean(cat.requires_approval));
        setFormReqAttachment(Boolean(cat.requires_attachment));
        setFormColor(cat.color || 'indigo');
        setFormIcon(cat.icon || 'FolderTree');
        setFormActive(true);
        setFormOpen(true);
    };

    const handleSubmitForm = () => {
        if (!name.trim()) return;
        setSubmitting(true);
        const payload = {
            name: name.trim(),
            name_bn: nameBn.trim() || null,
            code: code.trim() || null,
            parent_id: parentId ? Number(parentId) : null,
            classification: formClassification,
            description: description.trim() || null,
            requires_approval: formReqApproval,
            requires_attachment: formReqAttachment,
            color: formColor,
            icon: formIcon,
            is_active: formActive,
        };

        if (editingCategory) {
            router.put(`/grocery/expenses/categories/${editingCategory.id}`, payload, {
                onSuccess: () => setFormOpen(false),
                onFinish: () => setSubmitting(false),
            });
        } else {
            router.post('/grocery/expenses/categories', payload, {
                onSuccess: () => setFormOpen(false),
                onFinish: () => setSubmitting(false),
            });
        }
    };

    const handleConfirmDelete = () => {
        if (!deleteCategory) return;
        router.delete(`/grocery/expenses/categories/${deleteCategory.id}`, {
            onSuccess: () => setDeleteCategory(null),
        });
    };

    const rootCategories = useMemo(
        () => categories.filter((c) => !c.parent_id),
        [categories]
    );

    const childrenByParent = useMemo(() => {
        const map: Record<number, CategoryRow[]> = {};
        categories.forEach((c) => {
            if (c.parent_id) {
                if (!map[c.parent_id]) map[c.parent_id] = [];
                map[c.parent_id].push(c);
            }
        });
        return map;
    }, [categories]);

    const columns: ColumnDef<CategoryRow>[] = [
        {
            accessorKey: 'name',
            header: 'Category',
            cell: ({ row }) => {
                const cat = row.original;
                const colorStyle = COLOR_MAP[cat.color || 'indigo'] || COLOR_MAP.indigo;
                const IconComp = ICON_MAP[cat.icon || 'FolderTree'] || FolderTree;
                return (
                    <div className="flex items-center gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colorStyle.bg} ${colorStyle.text}`}>
                            <IconComp className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="font-medium text-foreground">{cat.name}</div>
                            {cat.name_bn && (
                                <div className="text-xs text-muted-foreground">{cat.name_bn}</div>
                            )}
                            {cat.parent && (
                                <div className="text-[11px] text-muted-foreground">
                                    Parent: {cat.parent.name}
                                </div>
                            )}
                        </div>
                    </div>
                );
            },
        },
        {
            accessorKey: 'code',
            header: 'Code',
            cell: ({ row }) => (
                <span className="font-mono text-xs text-muted-foreground">{row.original.code}</span>
            ),
        },
        {
            accessorKey: 'classification',
            header: 'Type',
            cell: ({ row }) => {
                const label = CLASSIFICATION_LABELS[row.original.classification] || row.original.classification || 'Other';
                return <Badge variant="secondary">{label}</Badge>;
            },
        },
        {
            accessorKey: 'expenses_count',
            header: 'Expenses',
            cell: ({ row }) => (
                <div className="text-xs">
                    <span className="font-medium">{row.original.expenses_count}</span>
                    {row.original.children_count > 0 && (
                        <span className="ml-1.5 text-muted-foreground">
                            · {row.original.children_count} sub
                        </span>
                    )}
                </div>
            ),
        },
        {
            accessorKey: 'posted_total',
            header: 'Posted Total',
            cell: ({ row }) => (
                <span className="font-medium">{formatBdt(Number(row.original.posted_total || 0))}</span>
            ),
        },
        {
            accessorKey: 'requires_approval',
            header: 'Policies',
            cell: ({ row }) => (
                <div className="flex flex-wrap gap-1">
                    {row.original.requires_approval && (
                        <Badge variant="outline" className="text-[11px]">Approval</Badge>
                    )}
                    {row.original.requires_attachment && (
                        <Badge variant="outline" className="text-[11px]">Docs</Badge>
                    )}
                    {!row.original.requires_approval && !row.original.requires_attachment && (
                        <span className="text-xs text-muted-foreground">Standard</span>
                    )}
                </div>
            ),
        },
        {
            accessorKey: 'is_active',
            header: 'Status',
            cell: ({ row }) => (
                <Badge variant={row.original.is_active ? 'default' : 'secondary'}>
                    {row.original.is_active ? 'Active' : 'Inactive'}
                </Badge>
            ),
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row }) => {
                const cat = row.original;
                return (
                    <div className="flex items-center gap-1">
                        <Button
                            size="icon"
                            variant="ghost"
                            title="Details"
                            onClick={() => {
                                setSelectedRowId(cat.id);
                                setDetailsCategory(cat);
                            }}
                        >
                            <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                            size="icon"
                            variant="ghost"
                            title="Edit"
                            onClick={() => openEditModal(cat)}
                        >
                            <Edit3 className="h-4 w-4" />
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button size="icon" variant="ghost">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {!cat.parent_id && (
                                    <DropdownMenuItem onClick={() => openCreateModal(cat.id)}>
                                        <FolderPlus className="mr-2 h-4 w-4" />
                                        Add Subcategory
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                    onClick={() => router.get('/grocery/expenses', { category_id: cat.id })}
                                >
                                    <Receipt className="mr-2 h-4 w-4" />
                                    View Expenses
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDuplicate(cat)}>
                                    <Copy className="mr-2 h-4 w-4" />
                                    Duplicate
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => router.post(`/grocery/expenses/categories/${cat.id}/toggle-status`)}
                                >
                                    <Power className="mr-2 h-4 w-4" />
                                    {cat.is_active ? 'Deactivate' : 'Activate'}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    className="text-rose-600"
                                    disabled={cat.expenses_count > 0 || cat.children_count > 0}
                                    onClick={() => setDeleteCategory(cat)}
                                >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                );
            },
        },
    ];

    const PreviewIcon = ICON_MAP[formIcon] || FolderTree;
    const previewColor = COLOR_MAP[formColor] || COLOR_MAP.indigo;

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Expenses', href: '/grocery/expenses' },
                { title: 'Categories', href: '/grocery/expenses/categories' },
            ]}
        >
            <Head title="Expense Categories" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Page Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                            <FolderTree className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Expense Categories</h1>
                            <p className="text-sm text-muted-foreground">
                                Manage expense classifications, hierarchy, and approval policies.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/expenses">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Back to Expenses
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <a href="/grocery/expenses/categories?export=csv">
                                <Download className="mr-2 h-4 w-4" />
                                Export
                            </a>
                        </Button>
                        <Button variant="outline" onClick={() => openCreateModal(parentOptions[0]?.id)}>
                            <GitBranch className="mr-2 h-4 w-4" />
                            New Subcategory
                        </Button>
                        <Button onClick={() => openCreateModal()}>
                            <Plus className="mr-2 h-4 w-4" />
                            New Category
                        </Button>
                    </div>
                </div>

                {/* 6 Colorful KPI Cards */}
                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard
                        title="Total Categories"
                        value={String(kpis.totalCategories)}
                        description="All configured categories"
                        icon={FolderTree}
                        color="indigo"
                        onClick={clearFilters}
                    />
                    <MetricCard
                        title="Active Categories"
                        value={String(kpis.activeCategories)}
                        description="Available for recording"
                        icon={CheckCircle2}
                        color="emerald"
                        onClick={() => {
                            setStatus('active');
                            applyFilters({ status: 'active' });
                        }}
                    />
                    <MetricCard
                        title="Subcategories"
                        value={String(kpis.subcategoriesCount)}
                        description="Detailed classifications"
                        icon={GitBranch}
                        color="blue"
                    />
                    <MetricCard
                        title="Approval Required"
                        value={String(kpis.approvalRequiredCount)}
                        description="Requiring authorization"
                        icon={ShieldCheck}
                        color="amber"
                        onClick={() => {
                            setRequiresApproval('yes');
                            applyFilters({ requires_approval: 'yes' });
                        }}
                    />
                    <MetricCard
                        title="Inactive Categories"
                        value={String(kpis.inactiveCategories)}
                        description="Unavailable for new entries"
                        icon={Power}
                        color="slate"
                        onClick={() => {
                            setStatus('inactive');
                            applyFilters({ status: 'inactive' });
                        }}
                    />
                    <MetricCard
                        title="Posted Total"
                        value={formatBdt(kpis.postedTotal)}
                        description="Recognized expenses"
                        icon={Wallet}
                        color="violet"
                    />
                </MetricCardGrid>

                {/* View Switcher & Filters */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-lg border bg-muted/40 p-1">
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                                viewMode === 'list' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                            }`}
                        >
                            <List className="h-4 w-4" />
                            List View
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('hierarchy')}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                                viewMode === 'hierarchy' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                            }`}
                        >
                            <FolderTree className="h-4 w-4" />
                            Hierarchy
                        </button>
                    </div>
                </div>

                <Card>
                    <CardContent className="pt-6">
                        <div className="grid gap-3 md:grid-cols-12">
                            <div className="md:col-span-4">
                                <Input
                                    placeholder="Search name, বাংলা, code..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <div className="md:col-span-3">
                                <SearchableSelect
                                    value={classification}
                                    onValueChange={setClassification}
                                    options={[
                                        { value: 'all', label: 'All Classifications' },
                                        ...Object.entries(CLASSIFICATION_LABELS).map(([k, v]) => ({
                                            value: k,
                                            label: v,
                                        })),
                                    ]}
                                    placeholder="All Types"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <SearchableSelect
                                    value={status}
                                    onValueChange={setStatus}
                                    options={[
                                        { value: 'all', label: 'All Statuses' },
                                        { value: 'active', label: 'Active' },
                                        { value: 'inactive', label: 'Inactive' },
                                    ]}
                                    placeholder="All Statuses"
                                />
                            </div>
                            <div className="flex items-center gap-2 md:col-span-3">
                                <Button onClick={() => applyFilters()}>Apply Filters</Button>
                                <Button variant="outline" onClick={clearFilters}>Clear</Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* List View vs Hierarchy View */}
                {viewMode === 'list' ? (
                    <DataTable
                        columns={columns}
                        data={categories}
                        getRowId={(row) => String(row.id)}
                        activeRowId={selectedRowId ? String(selectedRowId) : undefined}
                    />
                ) : (
                    <Card>
                        <CardContent className="divide-y pt-4">
                            {rootCategories.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">
                                    No categories match the current filters.
                                </p>
                            ) : (
                                rootCategories.map((parent) => {
                                    const children = childrenByParent[parent.id] || [];
                                    const isExpanded = expandedIds[parent.id] ?? true;
                                    const colorStyle = COLOR_MAP[parent.color || 'indigo'] || COLOR_MAP.indigo;
                                    return (
                                        <div key={parent.id} className="py-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedIds((prev) => ({
                                                                ...prev,
                                                                [parent.id]: !isExpanded,
                                                            }))
                                                        }
                                                        className="rounded p-1 hover:bg-muted"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown className="h-4 w-4" />
                                                        ) : (
                                                            <ChevronRight className="h-4 w-4" />
                                                        )}
                                                    </button>
                                                    <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${colorStyle.bg} ${colorStyle.text}`}>
                                                        <FolderTree className="h-4 w-4" />
                                                    </div>
                                                    <div>
                                                        <div className="font-medium">
                                                            {parent.name}
                                                            {parent.name_bn ? ` (${parent.name_bn})` : ''}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {parent.code} · {CLASSIFICATION_LABELS[parent.classification] || parent.classification}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <Button size="sm" variant="outline" onClick={() => openCreateModal(parent.id)}>
                                                        + Subcategory
                                                    </Button>
                                                    <Button size="sm" variant="ghost" onClick={() => openEditModal(parent)}>
                                                        Edit
                                                    </Button>
                                                </div>
                                            </div>
                                            {isExpanded && children.length > 0 && (
                                                <div className="mt-2 ml-10 space-y-1.5 border-l pl-4">
                                                    {children.map((child) => (
                                                        <div
                                                            key={child.id}
                                                            className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted/50"
                                                        >
                                                            <div className="text-sm">
                                                                <span className="font-medium">{child.name}</span>
                                                                <span className="ml-2 font-mono text-xs text-muted-foreground">
                                                                    {child.code}
                                                                </span>
                                                            </div>
                                                            <Button size="sm" variant="ghost" onClick={() => openEditModal(child)}>
                                                                Edit
                                                            </Button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* Create / Edit Category Modal */}
            <Dialog open={formOpen} onOpenChange={setFormOpen}>
                <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto p-0">
                    <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-4 text-white">
                        <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-white">
                            <FolderPlus className="h-5 w-5" />
                            {editingCategory ? `Edit Category — ${editingCategory.name}` : 'New Expense Category'}
                        </DialogTitle>
                        <p className="mt-0.5 text-xs text-indigo-100">
                            Configure classification, hierarchy, and expense policies
                        </p>
                    </div>

                    <div className="space-y-6 p-6">
                        {/* 1. Category Information */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-semibold">1. Category Information</h3>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Category Name *</Label>
                                    <Input
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="e.g. Transportation & Delivery"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Bangla Name</Label>
                                    <Input
                                        value={nameBn}
                                        onChange={(e) => setNameBn(e.target.value)}
                                        placeholder="e.g. পরিবহন ও ডেলিভারি"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Category Code</Label>
                                    <Input
                                        value={code}
                                        onChange={(e) => setCode(e.target.value)}
                                        placeholder="Auto-generated if blank"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Parent Category</Label>
                                    <SearchableSelect
                                        value={parentId}
                                        onValueChange={setParentId}
                                        options={[
                                            { value: '', label: 'None — Main Category' },
                                            ...parentOptions
                                                .filter((p) => p.id !== editingCategory?.id)
                                                .map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` })),
                                        ]}
                                        placeholder="None — Main Category"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Description</Label>
                                <Input
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Describe the purpose of this category..."
                                />
                            </div>
                        </div>

                        {/* 2. Financial Classification */}
                        <div className="space-y-3 border-t pt-4">
                            <h3 className="text-sm font-semibold">2. Financial Classification</h3>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Expense Classification *</Label>
                                    <SearchableSelect
                                        value={formClassification}
                                        onValueChange={setFormClassification}
                                        options={Object.entries(CLASSIFICATION_LABELS).map(([k, v]) => ({
                                            value: k,
                                            label: v,
                                        }))}
                                        placeholder="Select classification"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Supported Financial Treatment</Label>
                                    <Input value="Operating Expense Recognition" disabled />
                                </div>
                            </div>
                        </div>

                        {/* 3. Approval & Documentation */}
                        <div className="space-y-3 border-t pt-4">
                            <h3 className="text-sm font-semibold">3. Approval & Documentation</h3>
                            <div className="divide-y rounded-xl border">
                                <label className="flex cursor-pointer items-center gap-3 p-3">
                                    <input
                                        type="checkbox"
                                        checked={formReqApproval}
                                        onChange={(e) => setFormReqApproval(e.target.checked)}
                                        className="h-4 w-4 rounded"
                                    />
                                    <span className="text-sm">Require expense approval before posting</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-3 p-3">
                                    <input
                                        type="checkbox"
                                        checked={formReqAttachment}
                                        onChange={(e) => setFormReqAttachment(e.target.checked)}
                                        className="h-4 w-4 rounded"
                                    />
                                    <span className="text-sm">Require supporting receipt or bill</span>
                                </label>
                            </div>
                        </div>

                        {/* 4. Appearance & Status */}
                        <div className="space-y-3 border-t pt-4">
                            <h3 className="text-sm font-semibold">4. Appearance & Status</h3>
                            <div className="flex flex-wrap gap-2">
                                {Object.entries(COLOR_MAP).map(([key, val]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setFormColor(key)}
                                        className={`h-8 w-8 rounded-lg ${val.swatch} ${
                                            formColor === key ? 'ring-2 ring-offset-2 ring-foreground' : ''
                                        }`}
                                        title={key}
                                    />
                                ))}
                            </div>

                            <div className="flex items-center justify-between rounded-xl border bg-muted/30 p-3">
                                <div className="flex items-center gap-3">
                                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${previewColor.bg} ${previewColor.text}`}>
                                        <PreviewIcon className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <div className="font-medium">{name || 'Category Preview'}</div>
                                        <div className="text-xs text-muted-foreground">Live category appearance preview</div>
                                    </div>
                                </div>
                                <Badge variant={formActive ? 'default' : 'secondary'}>
                                    {formActive ? 'Active' : 'Inactive'}
                                </Badge>
                            </div>

                            <label className="flex cursor-pointer items-center gap-2 pt-1">
                                <input
                                    type="checkbox"
                                    checked={formActive}
                                    onChange={(e) => setFormActive(e.target.checked)}
                                    className="h-4 w-4 rounded"
                                />
                                <span className="text-sm">Active — available for new expenses</span>
                            </label>
                        </div>
                    </div>

                    <DialogFooter className="border-t px-6 py-4">
                        <Button variant="outline" onClick={() => setFormOpen(false)}>
                            Cancel
                        </Button>
                        <Button disabled={submitting || !name.trim()} onClick={handleSubmitForm}>
                            {editingCategory ? 'Save Changes' : 'Create Category'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Category Details Modal */}
            <Dialog open={!!detailsCategory} onOpenChange={(open) => !open && setDetailsCategory(null)}>
                <DialogContent className="max-w-2xl p-0">
                    <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 text-white">
                        <DialogTitle className="text-lg font-semibold text-white">
                            {detailsCategory?.name}
                        </DialogTitle>
                        <p className="text-xs text-indigo-100">
                            {detailsCategory?.code} · {CLASSIFICATION_LABELS[detailsCategory?.classification || ''] || detailsCategory?.classification}
                        </p>
                    </div>
                    {detailsCategory && (
                        <div className="space-y-4 p-6">
                            <div className="grid grid-cols-3 gap-3">
                                <div className="rounded-xl border p-3">
                                    <div className="text-xs text-muted-foreground">Linked Expenses</div>
                                    <div className="mt-1 text-xl font-bold">{detailsCategory.expenses_count}</div>
                                </div>
                                <div className="rounded-xl border p-3">
                                    <div className="text-xs text-muted-foreground">Posted Total</div>
                                    <div className="mt-1 text-xl font-bold">
                                        {formatBdt(Number(detailsCategory.posted_total || 0))}
                                    </div>
                                </div>
                                <div className="rounded-xl border p-3">
                                    <div className="text-xs text-muted-foreground">Subcategories</div>
                                    <div className="mt-1 text-xl font-bold">{detailsCategory.children_count}</div>
                                </div>
                            </div>
                            <div className="space-y-1 text-sm">
                                <div>
                                    <span className="text-muted-foreground">Bangla Name:</span>{' '}
                                    {detailsCategory.name_bn || '—'}
                                </div>
                                <div>
                                    <span className="text-muted-foreground">Approval Required:</span>{' '}
                                    {detailsCategory.requires_approval ? 'Yes' : 'No'}
                                </div>
                                <div>
                                    <span className="text-muted-foreground">Supporting Docs Required:</span>{' '}
                                    {detailsCategory.requires_attachment ? 'Yes' : 'No'}
                                </div>
                                <div>
                                    <span className="text-muted-foreground">Description:</span>{' '}
                                    {detailsCategory.description || '—'}
                                </div>
                            </div>
                        </div>
                    )}
                    <DialogFooter className="border-t px-6 py-4">
                        <Button variant="outline" onClick={() => setDetailsCategory(null)}>
                            Close
                        </Button>
                        {detailsCategory && (
                            <Button
                                onClick={() => {
                                    const cat = detailsCategory;
                                    setDetailsCategory(null);
                                    openEditModal(cat);
                                }}
                            >
                                Edit Category
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Modal */}
            <Dialog open={!!deleteCategory} onOpenChange={(open) => !open && setDeleteCategory(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete Expense Category</DialogTitle>
                    </DialogHeader>
                    <p className="text-sm text-muted-foreground">
                        Are you sure you want to permanently delete{' '}
                        <span className="font-semibold text-foreground">{deleteCategory?.name}</span>? This action cannot be undone.
                    </p>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteCategory(null)}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete}>
                            Delete Category
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </GroceryLayout>
    );
}
