import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { AdminRow } from './types';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    administrator: AdminRow | null;
}

export default function EditAdministratorModal({ open, onOpenChange, administrator }: Props) {
    const [activeTab, setActiveTab] = useState<'profile' | 'preferences'>('profile');
    const form = useForm({
        name: '',
        phone: '',
        designation: '',
        preferred_language: 'en',
    });

    useEffect(() => {
        if (open && administrator) {
            form.setData({
                name: administrator.name,
                phone: administrator.phone ?? '',
                designation: administrator.designation ?? '',
                preferred_language: administrator.preferred_language ?? 'en',
            });
            form.clearErrors();
        }
    }, [open, administrator?.id]);

    if (!administrator) {
        return null;
    }

    const hasChanges =
        form.data.name !== administrator.name ||
        form.data.phone !== (administrator.phone ?? '') ||
        form.data.designation !== (administrator.designation ?? '') ||
        form.data.preferred_language !== (administrator.preferred_language ?? 'en');

    const handleSave = () => {
        form.put(`/admin/administrators/${administrator.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90dvh] w-[min(92vw,900px)] max-w-none flex-col overflow-hidden p-0">
                <DialogHeader className="shrink-0 bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] px-6 py-5 text-white">
                    <DialogTitle className="text-xl font-semibold text-white">
                        Edit Administrator — {administrator.name}
                    </DialogTitle>
                    <p className="text-xs text-indigo-100">
                        {administrator.reference} · Sensitive role, suspension, and password changes use dedicated workflows.
                    </p>
                </DialogHeader>

                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                    <div className="space-y-4">
                        <div className="inline-flex rounded-lg border bg-muted/40 p-1">
                            <button
                                type="button"
                                onClick={() => setActiveTab('profile')}
                                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                    activeTab === 'profile' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                                }`}
                            >
                                Personal Profile
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('preferences')}
                                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                    activeTab === 'preferences' ? 'bg-background shadow-sm' : 'text-muted-foreground'
                                }`}
                            >
                                Preferences & Config
                            </button>
                        </div>

                        {activeTab === 'profile' && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Administrator Reference</Label>
                                    <Input disabled value={administrator.reference} className="h-11 font-mono" />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Full Name *</Label>
                                    <Input
                                        value={form.data.name}
                                        onChange={(e) => form.setData('name', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Phone Number</Label>
                                    <Input
                                        value={form.data.phone}
                                        onChange={(e) => form.setData('phone', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Designation</Label>
                                    <Input
                                        value={form.data.designation}
                                        onChange={(e) => form.setData('designation', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                            </div>
                        )}

                        {activeTab === 'preferences' && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Preferred Language</Label>
                                    <select
                                        value={form.data.preferred_language}
                                        onChange={(e) => form.setData('preferred_language', e.target.value)}
                                        className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                    >
                                        <option value="en">English (en)</option>
                                        <option value="bn">Bangla (bn)</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Assigned Role (Read-only)</Label>
                                    <Input disabled value={administrator.role_label} className="h-11" />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex shrink-0 items-center justify-between border-t bg-background px-6 py-4">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={!hasChanges}
                            onClick={() =>
                                form.setData({
                                    name: administrator.name,
                                    phone: administrator.phone ?? '',
                                    designation: administrator.designation ?? '',
                                    preferred_language: administrator.preferred_language ?? 'en',
                                })
                            }
                        >
                            Reset Unsaved Changes
                        </Button>
                        <Button type="button" disabled={!hasChanges || form.processing} onClick={handleSave}>
                            {form.processing ? 'Saving...' : 'Save Changes'}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
