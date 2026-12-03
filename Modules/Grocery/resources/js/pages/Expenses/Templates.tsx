import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Edit3, FileStack, Play, Plus, Power, Trash2 } from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatBdt } from '../../components/pos/PosTypes';

interface TemplateRow {
    id: number;
    name: string;
    description?: string | null;
    category_id: number;
    suggested_amount?: string | number | null;
    amount_type: string;
    payee_name?: string | null;
    suggested_frequency?: string | null;
    usage_count: number;
    is_active: boolean;
    category?: { id: number; name: string; code: string } | null;
}

interface Props {
    templates: TemplateRow[];
    kpis: {
        total: number;
        active: number;
        frequentlyUsed: number;
        inactive: number;
    };
    categories: Array<{ id: number; name: string; code: string }>;
    filters: { search: string; status: string };
}

export default function ExpenseTemplates({ templates, kpis, categories, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<TemplateRow | null>(null);

    const [name, setName] = useState('');
    const [categoryId, setCategoryId] = useState(categories[0] ? String(categories[0].id) : '');
    const [suggestedAmount, setSuggestedAmount] = useState('');
    const [payeeName, setPayeeName] = useState('');
    const [frequency, setFrequency] = useState('monthly');
    const [description, setDescription] = useState('');

    const openCreate = () => {
        setEditing(null);
        setName('');
        setCategoryId(categories[0] ? String(categories[0].id) : '');
        setSuggestedAmount('');
        setPayeeName('');
        setFrequency('monthly');
        setDescription('');
        setOpen(true);
    };

    const openEdit = (t: TemplateRow) => {
        setEditing(t);
        setName(t.name);
        setCategoryId(String(t.category_id));
        setSuggestedAmount(t.suggested_amount ? String(t.suggested_amount) : '');
        setPayeeName(t.payee_name || '');
        setFrequency(t.suggested_frequency || 'monthly');
        setDescription(t.description || '');
        setOpen(true);
    };

    const handleSave = () => {
        if (!name.trim() || !categoryId) return;
        const payload = {
            name: name.trim(),
            category_id: Number(categoryId),
            suggested_amount: suggestedAmount ? Number(suggestedAmount) : null,
            payee_name: payeeName.trim() || null,
            suggested_frequency: frequency,
            description: description.trim() || null,
            is_active: true,
        };
        if (editing) {
            router.put(`/grocery/expenses/templates/${editing.id}`, payload, {
                onSuccess: () => setOpen(false),
            });
        } else {
            router.post('/grocery/expenses/templates', payload, {
                onSuccess: () => setOpen(false),
            });
        }
    };

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Expenses', href: '/grocery/expenses' },
                { title: 'Templates', href: '/grocery/expenses/templates' },
            ]}
        >
            <Head title="Expense Templates" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Expense Templates</h1>
                        <p className="text-sm text-muted-foreground">
                            Save reusable configurations for recurring and common expenses.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/expenses/daily-register">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Daily Register
                            </Link>
                        </Button>
                        <Button onClick={openCreate}>
                            <Plus className="mr-2 h-4 w-4" />
                            Create Template
                        </Button>
                    </div>
                </div>

                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-4">
                    <MetricCard
                        title="Total Templates"
                        value={String(kpis.total)}
                        description="Saved expense templates"
                        icon={FileStack}
                        color="indigo"
                    />
                    <MetricCard
                        title="Active Templates"
                        value={String(kpis.active)}
                        description="Available for quick use"
                        icon={CheckCircle2}
                        color="emerald"
                    />
                    <MetricCard
                        title="Frequently Used"
                        value={String(kpis.frequentlyUsed)}
                        description="Templates used in drafts"
                        icon={Play}
                        color="blue"
                    />
                    <MetricCard
                        title="Inactive Templates"
                        value={String(kpis.inactive)}
                        description="Archived or paused"
                        icon={Power}
                        color="slate"
                    />
                </MetricCardGrid>

                <Card>
                    <CardContent className="flex flex-wrap items-center gap-3 pt-6">
                        <Input
                            placeholder="Search templates..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="max-w-xs"
                        />
                        <Button
                            onClick={() =>
                                router.get('/grocery/expenses/templates', { search }, { preserveState: true, replace: true })
                            }
                        >
                            Search
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Saved Templates</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {templates.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">
                                No expense templates created yet. Click Create Template to add one.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th className="py-2 pr-4">Template</th>
                                            <th className="py-2 pr-4">Category</th>
                                            <th className="py-2 pr-4">Suggested Amount</th>
                                            <th className="py-2 pr-4">Frequency</th>
                                            <th className="py-2 pr-4">Status</th>
                                            <th className="py-2 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {templates.map((t) => (
                                            <tr key={t.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4">
                                                    <div className="font-medium">{t.name}</div>
                                                    <div className="text-xs text-muted-foreground">{t.payee_name || '—'}</div>
                                                </td>
                                                <td className="py-3 pr-4">{t.category?.name || '—'}</td>
                                                <td className="py-3 pr-4 font-medium">
                                                    {t.suggested_amount ? formatBdt(Number(t.suggested_amount)) : 'Variable'}
                                                </td>
                                                <td className="py-3 pr-4 capitalize">{t.suggested_frequency || '—'}</td>
                                                <td className="py-3 pr-4">
                                                    <Badge variant={t.is_active ? 'default' : 'secondary'}>
                                                        {t.is_active ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </td>
                                                <td className="py-3 text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => router.get('/grocery/expenses/create', { template_id: t.id })}
                                                        >
                                                            Use Template
                                                        </Button>
                                                        <Button size="icon" variant="ghost" onClick={() => openEdit(t)}>
                                                            <Edit3 className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            size="icon"
                                                            variant="ghost"
                                                            onClick={() => router.delete(`/grocery/expenses/templates/${t.id}`)}
                                                        >
                                                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Edit Expense Template' : 'Create Expense Template'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Template Name *</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Monthly Shop Rent" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Category *</Label>
                            <SearchableSelect
                                value={categoryId}
                                onValueChange={setCategoryId}
                                options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Suggested Amount (BDT)</Label>
                                <Input
                                    type="number"
                                    value={suggestedAmount}
                                    onChange={(e) => setSuggestedAmount(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Frequency</Label>
                                <SearchableSelect
                                    value={frequency}
                                    onValueChange={setFrequency}
                                    options={[
                                        { value: 'daily', label: 'Daily' },
                                        { value: 'weekly', label: 'Weekly' },
                                        { value: 'monthly', label: 'Monthly' },
                                        { value: 'as_needed', label: 'As Needed' },
                                    ]}
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Default Payee</Label>
                            <Input value={payeeName} onChange={(e) => setPayeeName(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Description</Label>
                            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleSave}>
                            {editing ? 'Save Changes' : 'Create Template'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </GroceryLayout>
    );
}
