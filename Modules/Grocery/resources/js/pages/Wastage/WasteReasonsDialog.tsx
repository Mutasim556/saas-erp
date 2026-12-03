import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, Trash2 } from 'lucide-react';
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

interface WasteReason {
    id: number;
    code: string;
    name: string;
    name_bn?: string | null;
    category: string;
    is_system: boolean;
    is_active: boolean;
}

interface WasteReasonsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdated?: () => void;
}

const CATEGORY_OPTIONS = [
    { value: 'operational', label: 'Operational' },
    { value: 'spoilage', label: 'Spoilage' },
    { value: 'shrinkage', label: 'Shrinkage' },
    { value: 'handling', label: 'Handling / Spillage' },
    { value: 'moisture', label: 'Moisture / Weight Loss' },
    { value: 'other', label: 'Other' },
];

export default function WasteReasonsDialog({ open, onOpenChange, onUpdated }: WasteReasonsDialogProps) {
    const [reasons, setReasons] = useState<WasteReason[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [nameBn, setNameBn] = useState('');
    const [category, setCategory] = useState('operational');
    const [error, setError] = useState('');

    const fetchReasons = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/grocery/wastage/reasons');
            setReasons(res.data.reasons || []);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            fetchReasons();
        }
    }, [open]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSaving(true);
        try {
            await axios.post('/grocery/wastage/reasons', {
                code,
                name,
                name_bn: nameBn || null,
                category,
            });
            setCode('');
            setName('');
            setNameBn('');
            await fetchReasons();
            onUpdated?.();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to create waste reason.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        try {
            await axios.delete(`/grocery/wastage/reasons/${id}`);
            await fetchReasons();
            onUpdated?.();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Cannot delete this reason.');
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Manage Waste Reasons</DialogTitle>
                    <DialogDescription>
                        Configure operational waste, spoilage, and shrinkage reason codes.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-4">
                    <div>
                        <Label className="text-xs">Code *</Label>
                        <Input
                            value={code}
                            onChange={(e) => setCode(e.target.value.toUpperCase())}
                            placeholder="TRIM_LOSS"
                            required
                        />
                    </div>
                    <div>
                        <Label className="text-xs">Name (English) *</Label>
                        <Input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Trim Loss"
                            required
                        />
                    </div>
                    <div>
                        <Label className="text-xs">Name (Bangla)</Label>
                        <Input
                            value={nameBn}
                            onChange={(e) => setNameBn(e.target.value)}
                            placeholder="বাংলা নাম"
                        />
                    </div>
                    <div>
                        <Label className="text-xs">Category *</Label>
                        <SearchableSelect
                            options={CATEGORY_OPTIONS}
                            value={category}
                            onValueChange={(v) => setCategory(v || 'operational')}
                            placeholder="Category"
                        />
                    </div>
                    <div className="sm:col-span-4 flex items-center justify-between">
                        {error ? <span className="text-xs text-destructive">{error}</span> : <span />}
                        <Button type="submit" size="sm" disabled={saving}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" />
                            {saving ? 'Adding...' : 'Add Reason'}
                        </Button>
                    </div>
                </form>

                <div className="max-h-72 overflow-y-auto rounded-lg border">
                    {loading ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">Loading reasons...</div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2 text-left">Code</th>
                                    <th className="px-3 py-2 text-left">Name</th>
                                    <th className="px-3 py-2 text-left">Category</th>
                                    <th className="px-3 py-2 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {reasons.map((r) => (
                                    <tr key={r.id}>
                                        <td className="px-3 py-2 font-mono text-xs">{r.code}</td>
                                        <td className="px-3 py-2">
                                            <div className="font-medium">{r.name}</div>
                                            {r.name_bn && <div className="text-xs text-muted-foreground">{r.name_bn}</div>}
                                        </td>
                                        <td className="px-3 py-2 capitalize text-xs">{r.category}</td>
                                        <td className="px-3 py-2 text-right">
                                            {r.is_system ? (
                                                <span className="text-xs text-muted-foreground">System</span>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7 text-destructive"
                                                    onClick={() => handleDelete(r.id)}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
