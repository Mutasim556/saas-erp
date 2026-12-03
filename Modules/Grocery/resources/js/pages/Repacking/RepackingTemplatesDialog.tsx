import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { router } from '@inertiajs/react';
import { CheckCircle2, Layers, PauseCircle, Play, Plus, Trash2, TrendingUp } from 'lucide-react';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

interface RepackingTemplatesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdated?: () => void;
}

export default function RepackingTemplatesDialog({
    open,
    onOpenChange,
    onUpdated,
}: RepackingTemplatesDialogProps) {
    const [templates, setTemplates] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [saving, setSaving] = useState(false);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [error, setError] = useState('');

    // Create form state
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [nameBn, setNameBn] = useState('');
    const [sourceProductId, setSourceProductId] = useState('');
    const [finishedProductId, setFinishedProductId] = useState('');
    const [packageSize, setPackageSize] = useState('');
    const [expectedOutputQty, setExpectedOutputQty] = useState('');

    const fetchTemplates = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/grocery/repacking/templates');
            setTemplates(res.data.templates || []);
            setProducts(res.data.products || []);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            fetchTemplates();
        } else {
            setCreating(false);
            setError('');
        }
    }, [open]);

    const productOptions = useMemo(
        () =>
            products.map((p) => ({
                value: String(p.id),
                label: `${p.name} (${p.code || ''})${p.name_bn ? ` — ${p.name_bn}` : ''}`,
            })),
        [products]
    );

    const kpis = useMemo(() => {
        const total = templates.length;
        const active = templates.filter((t) => t.is_active).length;
        const inactive = total - active;
        const used = templates.filter((t) => Number(t.usage_count || 0) > 0).length;
        return { total, active, inactive, used };
    }, [templates]);

    const filteredTemplates = useMemo(() => {
        return templates.filter((t) => {
            if (statusFilter === 'active' && !t.is_active) return false;
            if (statusFilter === 'inactive' && t.is_active) return false;
            if (search.trim()) {
                const q = search.toLowerCase();
                return (
                    (t.code || '').toLowerCase().includes(q) ||
                    (t.name || '').toLowerCase().includes(q) ||
                    (t.name_bn || '').toLowerCase().includes(q) ||
                    (t.source_product?.name || '').toLowerCase().includes(q) ||
                    (t.finished_product?.name || '').toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [templates, search, statusFilter]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSaving(true);
        try {
            await axios.post('/grocery/repacking/templates', {
                code,
                name,
                name_bn: nameBn || null,
                source_product_id: Number(sourceProductId),
                finished_product_id: Number(finishedProductId),
                package_size: Number(packageSize),
                expected_output_qty: Number(expectedOutputQty),
            });
            setCode('');
            setName('');
            setNameBn('');
            setSourceProductId('');
            setFinishedProductId('');
            setPackageSize('');
            setExpectedOutputQty('');
            setCreating(false);
            await fetchTemplates();
            onUpdated?.();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to save template.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        await axios.delete(`/grocery/repacking/templates/${id}`);
        await fetchTemplates();
        onUpdated?.();
    };

    const handleUseTemplate = (id: number) => {
        onOpenChange(false);
        router.get(`/grocery/repacking/create?template_id=${id}`);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
            <DialogContent className="max-w-5xl max-h-[90dvh] flex flex-col p-0 overflow-hidden">
                <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 pr-12 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="rounded-lg bg-white/15 p-2">
                                <Layers className="h-5 w-5" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-bold text-white">
                                    Repacking Templates ({kpis.total})
                                </DialogTitle>
                                <DialogDescription className="text-xs text-indigo-100">
                                    Reusable bulk-to-retail conversion configurations without hardcoded inventory costs.
                                </DialogDescription>
                            </div>
                        </div>
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setCreating((v) => !v)}
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            {creating ? 'Back to List' : 'Create Template'}
                        </Button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {creating ? (
                        <form onSubmit={handleCreate} className="space-y-4 rounded-lg border p-4">
                            <div className="text-sm font-semibold">New Repacking Template</div>
                            {error && (
                                <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>
                            )}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div>
                                    <Label className="text-xs">Template Code *</Label>
                                    <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="TPL-RICE-1KG" required />
                                </div>
                                <div>
                                    <Label className="text-xs">Template Name *</Label>
                                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Bulk Rice to 1kg" required />
                                </div>
                                <div>
                                    <Label className="text-xs">Bangla Name</Label>
                                    <Input value={nameBn} onChange={(e) => setNameBn(e.target.value)} placeholder="বাংলা নাম" />
                                </div>
                                <div>
                                    <Label className="text-xs">Source Product *</Label>
                                    <SearchableSelect
                                        options={productOptions}
                                        value={sourceProductId}
                                        onValueChange={(v) => setSourceProductId(v || '')}
                                        placeholder="Select source..."
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">Finished Product *</Label>
                                    <SearchableSelect
                                        options={productOptions}
                                        value={finishedProductId}
                                        onValueChange={(v) => setFinishedProductId(v || '')}
                                        placeholder="Select finished..."
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <Label className="text-xs">Pkg Size *</Label>
                                        <Input type="number" step="0.001" min="0.001" value={packageSize} onChange={(e) => setPackageSize(e.target.value)} placeholder="1.000" required />
                                    </div>
                                    <div>
                                        <Label className="text-xs">Expected Qty *</Label>
                                        <Input type="number" step="0.001" min="0.001" value={expectedOutputQty} onChange={(e) => setExpectedOutputQty(e.target.value)} placeholder="50" required />
                                    </div>
                                </div>
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button type="button" variant="outline" size="sm" onClick={() => setCreating(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" size="sm" disabled={saving || !sourceProductId || !finishedProductId}>
                                    {saving ? 'Saving...' : 'Save Template'}
                                </Button>
                            </div>
                        </form>
                    ) : (
                        <>
                            <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-4">
                                <MetricCard
                                    title="Total Templates"
                                    description="All configured templates"
                                    value={kpis.total}
                                    color="indigo"
                                    icon={Layers}
                                />
                                <MetricCard
                                    title="Active Templates"
                                    description="Available for new orders"
                                    value={kpis.active}
                                    color="emerald"
                                    icon={CheckCircle2}
                                />
                                <MetricCard
                                    title="Inactive Templates"
                                    description="Disabled configurations"
                                    value={kpis.inactive}
                                    color="slate"
                                    icon={PauseCircle}
                                />
                                <MetricCard
                                    title="Templates Used"
                                    description="Linked to repacking orders"
                                    value={kpis.used}
                                    color="blue"
                                    icon={TrendingUp}
                                />
                            </MetricCardGrid>

                            <div className="flex flex-wrap items-center gap-2">
                                <Input
                                    className="max-w-xs"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search code, name, product..."
                                />
                                <Button size="sm" variant={statusFilter === 'all' ? 'default' : 'outline'} onClick={() => setStatusFilter('all')}>
                                    All
                                </Button>
                                <Button size="sm" variant={statusFilter === 'active' ? 'default' : 'outline'} onClick={() => setStatusFilter('active')}>
                                    Active
                                </Button>
                                <Button size="sm" variant={statusFilter === 'inactive' ? 'default' : 'outline'} onClick={() => setStatusFilter('inactive')}>
                                    Inactive
                                </Button>
                            </div>

                            <div className="rounded-lg border overflow-x-auto">
                                {loading ? (
                                    <div className="p-8 text-center text-sm text-muted-foreground">Loading templates...</div>
                                ) : filteredTemplates.length === 0 ? (
                                    <div className="p-8 text-center space-y-2">
                                        <div className="font-semibold">Create Your First Repacking Template</div>
                                        <p className="text-xs text-muted-foreground">
                                            Save frequently used bulk-to-retail configurations and reuse them when creating repacking orders.
                                        </p>
                                        <Button size="sm" onClick={() => setCreating(true)}>
                                            <Plus className="mr-1.5 h-3.5 w-3.5" />
                                            Create Template
                                        </Button>
                                    </div>
                                ) : (
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                            <tr>
                                                <th className="px-3 py-2 text-left">Code</th>
                                                <th className="px-3 py-2 text-left">Name</th>
                                                <th className="px-3 py-2 text-left">Source</th>
                                                <th className="px-3 py-2 text-left">Finished</th>
                                                <th className="px-3 py-2 text-right">Pkg Size</th>
                                                <th className="px-3 py-2 text-right">Uses</th>
                                                <th className="px-3 py-2 text-left">Status</th>
                                                <th className="px-3 py-2 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {filteredTemplates.map((t) => (
                                                <tr key={t.id}>
                                                    <td className="px-3 py-2 font-mono text-xs">{t.code}</td>
                                                    <td className="px-3 py-2 font-medium">{t.name}</td>
                                                    <td className="px-3 py-2 text-xs">{t.source_product?.name || '—'}</td>
                                                    <td className="px-3 py-2 text-xs">{t.finished_product?.name || '—'}</td>
                                                    <td className="px-3 py-2 text-right">{Number(t.package_size).toFixed(3)}</td>
                                                    <td className="px-3 py-2 text-right">{t.usage_count ?? 0}</td>
                                                    <td className="px-3 py-2">
                                                        <Badge variant={t.is_active ? 'default' : 'secondary'} className="text-xs">
                                                            {t.is_active ? 'Active' : 'Inactive'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-3 py-2 text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="h-7 px-2 text-xs"
                                                                onClick={() => handleUseTemplate(t.id)}
                                                            >
                                                                <Play className="mr-1 h-3 w-3" />
                                                                Use
                                                            </Button>
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-7 w-7 text-destructive"
                                                                disabled={Number(t.usage_count || 0) > 0}
                                                                onClick={() => handleDelete(t.id)}
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </>
                    )}
                </div>

                <div className="flex justify-end border-t bg-muted/20 px-6 py-3">
                    <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
