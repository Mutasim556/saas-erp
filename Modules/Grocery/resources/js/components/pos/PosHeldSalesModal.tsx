import axios from 'axios';
import { ExternalLink, PauseCircle, Pencil, Play, Save, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatBdt } from './PosTypes';

interface PosHeldSalesModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onResume: (heldSale: any) => boolean | Promise<boolean>;
    onCountChange?: (count: number) => void;
}

export function PosHeldSalesModal({ open, onOpenChange, onResume, onCountChange }: PosHeldSalesModalProps) {
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [myOnly, setMyOnly] = useState(false);
    const [items, setItems] = useState<any[]>([]);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editNote, setEditNote] = useState('');

    const load = async (q = search, mine = myOnly) => {
        setLoading(true);
        try {
            const res = await axios.get('/grocery/pos/held-sales', {
                params: { search: q || undefined, my_only: mine ? 1 : undefined },
            });
            const list = res.data.held_sales ?? [];
            setItems(list);
            if (!q && !mine) {
                onCountChange?.(list.length);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            void load();
        }
    }, [open]);

    const handleResume = async (held: any) => {
        if (busyId !== null) return;
        setBusyId(held.id);
        setError(null);
        try {
            const res = await axios.post(`/grocery/pos/held-sales/${held.id}/resume`);
            const restored = await onResume(res.data.held_sale);
            if (!restored) {
                setError('Held sale has no restorable items in its snapshot.');
                return;
            }
            onOpenChange(false);
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Unable to resume held sale.');
        } finally {
            setBusyId(null);
        }
    };

    const handleSaveNote = async (held: any) => {
        setBusyId(held.id);
        try {
            await axios.patch(`/grocery/pos/held-sales/${held.id}/notes`, { hold_note: editNote });
            setEditingId(null);
            await load();
        } finally {
            setBusyId(null);
        }
    };

    const handleCancel = async (held: any) => {
        setBusyId(held.id);
        try {
            await axios.post(`/grocery/pos/held-sales/${held.id}/cancel`, { reason: 'Cancelled from POS' });
            await load();
        } finally {
            setBusyId(null);
        }
    };

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            isLoading={loading}
            maxWidthClassName="sm:w-[95vw] sm:max-w-[820px] [&>button:last-child]:rounded-md [&>button:last-child]:p-1 [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-white/20"
            headerClassName="border-b border-amber-500/20 bg-gradient-to-r from-amber-600 via-indigo-600 to-blue-600 text-white [&_p]:!text-white/90"
            icon={<PauseCircle className="h-5 w-5 text-white" />}
            title={`Held Sales (${items.length})`}
            subtitle="Resume a parked cart into POS or cancel unneeded holds"
            footer={
                <div className="flex w-full items-center justify-between text-xs">
                    <Button type="button" size="sm" variant="outline" asChild>
                        <a href="/grocery/held-sales">
                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Manage All Held Sales
                        </a>
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                </div>
            }
        >
            <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && void load(search, myOnly)}
                            placeholder="Search hold ref, customer name, phone..."
                            className="h-8 pl-8 text-xs"
                        />
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        variant={myOnly ? 'default' : 'outline'}
                        className="h-8 text-xs"
                        onClick={() => {
                            const next = !myOnly;
                            setMyOnly(next);
                            void load(search, next);
                        }}
                    >
                        My Holds
                    </Button>
                    <Button type="button" size="sm" variant="secondary" className="h-8 text-xs" onClick={() => void load(search, myOnly)}>
                        Search
                    </Button>
                </div>

                {items.length === 0 ? (
                    <div className="rounded-xl border p-6 text-center text-muted-foreground">No active held sales found.</div>
                ) : (
                    <div className="space-y-2">
                        {items.map((h) => (
                            <div
                                key={h.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    if (!busyId && editingId !== h.id) {
                                        void handleResume(h);
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === ' ') && !busyId && editingId !== h.id) {
                                        e.preventDefault();
                                        void handleResume(h);
                                    }
                                }}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 cursor-pointer transition-colors hover:border-emerald-500/50 hover:bg-emerald-500/5"
                            >
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">{h.hold_number}</span>
                                        <Badge variant="outline" className="capitalize text-[10px]">{String(h.status).replace(/_/g, ' ')}</Badge>
                                        <span className="font-medium">{h.customer_name ?? 'Walk-in'}</span>
                                        {h.customer_phone && <span className="font-mono text-muted-foreground">({h.customer_phone})</span>}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                        {h.items_count} item(s) · <strong className="font-mono text-foreground">{formatBdt(h.estimated_total)}</strong> · {h.held_by?.name ?? 'Cashier'} · {String(h.held_at ?? '').slice(0, 16).replace('T', ' ')}
                                        {h.hold_note ? ` · "${h.hold_note}"` : ''}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    {editingId === h.id ? (
                                        <div className="flex items-center gap-1">
                                            <Input
                                                value={editNote}
                                                onChange={(e) => setEditNote(e.target.value)}
                                                placeholder="Hold note..."
                                                className="h-8 w-36 text-xs"
                                            />
                                            <Button type="button" size="sm" variant="outline" className="h-8" disabled={busyId === h.id} onClick={() => void handleSaveNote(h)}>
                                                <Save className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button type="button" size="sm" variant="ghost" className="h-8" onClick={() => setEditingId(null)}>
                                                <X className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-8"
                                            title="Quick Edit Note"
                                            onClick={() => {
                                                setEditingId(h.id);
                                                setEditNote(h.hold_note ?? '');
                                            }}
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="h-8 bg-emerald-600 text-white hover:bg-emerald-700"
                                        disabled={busyId === h.id}
                                        onClick={() => void handleResume(h)}
                                    >
                                        <Play className="mr-1 h-3.5 w-3.5" /> Load
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 text-rose-600"
                                        disabled={busyId === h.id}
                                        onClick={() => void handleCancel(h)}
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </FinancialWorkspaceDialog>
    );
}
