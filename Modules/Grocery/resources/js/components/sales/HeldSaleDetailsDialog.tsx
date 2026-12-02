import axios from 'axios';
import { History, Package, PauseCircle, Play, Printer, RotateCcw, Save, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatBdt } from '../pos/PosTypes';
import { DocumentPrintDialog } from '../printing/DocumentPrintDialog';

interface HeldSaleDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    heldSaleId: number | null;
    onMutated: () => void;
}

export function HeldSaleDetailsDialog({ open, onOpenChange, heldSaleId, onMutated }: HeldSaleDetailsDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [held, setHeld] = useState<any>(null);
    const [tab, setTab] = useState<'overview' | 'products' | 'history'>('overview');
    const [noteInput, setNoteInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [printOpen, setPrintOpen] = useState(false);

    const load = async () => {
        if (!heldSaleId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`/grocery/pos/held-sales/${heldSaleId}`);
            setHeld(res.data.held_sale);
            setNoteInput(res.data.held_sale?.hold_note ?? '');
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to load held sale details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open && heldSaleId) {
            setTab('overview');
            void load();
        }
    }, [open, heldSaleId]);

    const handleSaveNotes = async () => {
        if (!held) return;
        setBusy(true);
        try {
            await axios.patch(`/grocery/pos/held-sales/${held.id}/notes`, { hold_note: noteInput });
            await load();
            onMutated();
        } finally {
            setBusy(false);
        }
    };

    const handleCancel = async () => {
        if (!held) return;
        setBusy(true);
        try {
            await axios.post(`/grocery/pos/held-sales/${held.id}/cancel`, { reason: 'Cancelled from Held Sales' });
            await load();
            onMutated();
        } finally {
            setBusy(false);
        }
    };

    const handleRecover = async () => {
        if (!held) return;
        setBusy(true);
        try {
            await axios.post(`/grocery/pos/held-sales/${held.id}/recover`);
            await load();
            onMutated();
        } finally {
            setBusy(false);
        }
    };

    const items = held?.cart_snapshot_json?.items ?? [];

    return (
        <>
            <FinancialWorkspaceDialog
                open={open}
                onOpenChange={onOpenChange}
                isLoading={loading}
                error={error}
                onRetry={load}
                maxWidthClassName="sm:w-[95vw] sm:max-w-[1050px] [&>button:last-child]:rounded-md [&>button:last-child]:p-1 [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-white/20"
                headerClassName="border-b border-amber-500/20 bg-gradient-to-r from-amber-600 via-indigo-600 to-blue-600 text-white [&_p]:!text-white/90"
                icon={<PauseCircle className="h-5 w-5 text-white" />}
                title={held ? held.hold_number : 'Held Sale Details'}
                subtitle={held ? `${held.customer_name ?? 'Walk-in'} · ${held.shop?.name ?? 'Main Shop'} · ${String(held.held_at ?? '').slice(0, 16).replace('T', ' ')}` : undefined}
                headerActions={
                    held && (
                        <Badge className="border-white/30 bg-white/15 text-white capitalize">
                            {String(held.status).replace(/_/g, ' ')}
                        </Badge>
                    )
                }
                footer={
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            {held && ['held', 'in_progress'].includes(held.status) && (
                                <>
                                    <Button type="button" size="sm" asChild className="bg-emerald-600 text-white hover:bg-emerald-700">
                                        <a href={`/grocery/pos?held_sale_id=${held.id}`}>
                                            <Play className="mr-1.5 h-3.5 w-3.5" /> Resume in POS
                                        </a>
                                    </Button>
                                    <Button type="button" size="sm" variant="destructive" onClick={handleCancel} disabled={busy}>
                                        <XCircle className="mr-1.5 h-3.5 w-3.5" /> Cancel Hold
                                    </Button>
                                </>
                            )}
                            {held?.status === 'expired' && (
                                <Button type="button" size="sm" variant="outline" onClick={handleRecover} disabled={busy}>
                                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Recover Expired
                                </Button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {held && (
                                <Button type="button" size="sm" variant="outline" onClick={() => setPrintOpen(true)}>
                                    <Printer className="mr-1.5 h-3.5 w-3.5" /> Preview / Print
                                </Button>
                            )}
                            <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
                                Close
                            </Button>
                        </div>
                    </div>
                }
            >
                {held && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <MetricCard label="Held Total" value={formatBdt(held.estimated_total)} icon={PauseCircle} variant="amber" className="min-h-[80px] p-3" />
                            <MetricCard label="Items" value={String(held.items_count)} icon={Package} variant="indigo" className="min-h-[80px] p-3" />
                            <MetricCard label="Pricing Mode" value={String(held.pricing_mode).toUpperCase()} icon={History} variant="blue" className="min-h-[80px] p-3" />
                            <MetricCard label="Version" value={`v${held.version ?? 1}`} icon={RotateCcw} variant="violet" className="min-h-[80px] p-3" />
                        </div>

                        <div className="flex gap-1.5 border-b pb-2">
                            <Button type="button" size="sm" variant={tab === 'overview' ? 'default' : 'ghost'} onClick={() => setTab('overview')}>
                                Overview
                            </Button>
                            <Button type="button" size="sm" variant={tab === 'products' ? 'default' : 'ghost'} onClick={() => setTab('products')}>
                                Products ({items.length})
                            </Button>
                            <Button type="button" size="sm" variant={tab === 'history' ? 'default' : 'ghost'} onClick={() => setTab('history')}>
                                Activity History
                            </Button>
                        </div>

                        {tab === 'overview' && (
                            <div className="space-y-3 text-xs">
                                <div className="grid gap-3 rounded-xl border bg-card p-3.5 sm:grid-cols-2">
                                    <div className="space-y-1">
                                        <div><span className="text-muted-foreground">Customer:</span> <strong>{held.customer_name}</strong></div>
                                        <div><span className="text-muted-foreground">Phone:</span> <span className="font-mono">{held.customer_phone || '—'}</span></div>
                                        <div><span className="text-muted-foreground">Original Cashier:</span> {held.original_cashier?.name ?? held.held_by?.name ?? '—'}</div>
                                    </div>
                                    <div className="space-y-1">
                                        <div><span className="text-muted-foreground">Shop / Warehouse:</span> {held.shop?.name ?? '—'} · {held.warehouse?.name ?? '—'}</div>
                                        <div><span className="text-muted-foreground">Held At:</span> {String(held.held_at ?? '').slice(0, 19).replace('T', ' ')}</div>
                                        {held.sale_invoice && (
                                            <div><span className="text-muted-foreground">Final Invoice:</span> <strong className="font-mono text-emerald-700">{held.sale_invoice.invoice_number}</strong></div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 rounded-xl border bg-card p-3">
                                    <Input
                                        value={noteInput}
                                        onChange={(e) => setNoteInput(e.target.value)}
                                        placeholder="Edit hold note..."
                                        className="h-8 text-xs"
                                    />
                                    <Button type="button" size="sm" variant="outline" onClick={handleSaveNotes} disabled={busy}>
                                        <Save className="mr-1.5 h-3.5 w-3.5" /> Save Note
                                    </Button>
                                </div>
                            </div>
                        )}

                        {tab === 'products' && (
                            <div className="overflow-x-auto rounded-xl border text-xs">
                                <table className="w-full text-left">
                                    <thead className="border-b bg-muted/40">
                                        <tr>
                                            <th className="px-3 py-2">Product</th>
                                            <th className="px-3 py-2 text-right">Qty</th>
                                            <th className="px-3 py-2 text-right">Unit Price</th>
                                            <th className="px-3 py-2 text-right">Est. Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {items.map((it: any, idx: number) => (
                                            <tr key={idx}>
                                                <td className="px-3 py-2 font-medium">{it.product_name ?? it.name ?? `Item #${idx + 1}`}</td>
                                                <td className="px-3 py-2 text-right font-mono">{it.quantity} {it.unit_name ?? ''}</td>
                                                <td className="px-3 py-2 text-right font-mono">{formatBdt(it.unit_price ?? 0)}</td>
                                                <td className="px-3 py-2 text-right font-mono font-bold">{formatBdt(Number(it.quantity || 0) * Number(it.unit_price || 0))}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {tab === 'history' && (
                            <div className="space-y-1.5 text-xs">
                                {(held.audit_logs ?? []).map((log: any) => (
                                    <div key={log.id} className="flex items-center justify-between rounded-lg border px-3 py-2">
                                        <div>
                                            <span className="font-semibold capitalize">{String(log.event).replace(/_/g, ' ')}</span>
                                            {log.notes && <span className="ml-2 text-muted-foreground">· {log.notes}</span>}
                                        </div>
                                        <span className="text-muted-foreground">{log.actor?.name ?? 'System'} · {String(log.created_at).slice(0, 19).replace('T', ' ')}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </FinancialWorkspaceDialog>

            <DocumentPrintDialog
                open={printOpen}
                onOpenChange={setPrintOpen}
                documentType="held_sale"
                documentId={held?.id ?? null}
            />
        </>
    );
}
