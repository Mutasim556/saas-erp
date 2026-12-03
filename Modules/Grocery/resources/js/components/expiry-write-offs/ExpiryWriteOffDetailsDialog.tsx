import axios from 'axios';
import { CalendarClock, CheckCircle2, Package, Trash2, Undo2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatBdt } from '../pos/PosTypes';

interface ExpiryWriteOffDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    writeOffId: number | null;
    onMutated: () => void;
}

export function ExpiryWriteOffDetailsDialog({ open, onOpenChange, writeOffId, onMutated }: ExpiryWriteOffDetailsDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [wo, setWo] = useState<any>(null);
    const [tab, setTab] = useState<'overview' | 'products' | 'history'>('overview');
    const [busy, setBusy] = useState(false);

    const load = async () => {
        if (!writeOffId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`/grocery/expiry-write-offs/${writeOffId}`);
            setWo(res.data.write_off);
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to load expiry write-off details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open && writeOffId) {
            setTab('overview');
            void load();
        }
    }, [open, writeOffId]);

    const runAction = async (url: string, payload: Record<string, any> = {}) => {
        setBusy(true);
        try {
            await axios.post(url, payload);
            await load();
            onMutated();
        } finally {
            setBusy(false);
        }
    };

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            isLoading={loading}
            error={error}
            onRetry={load}
            maxWidthClassName="sm:w-[95vw] sm:max-w-[1120px] [&>button:last-child]:rounded-md [&>button:last-child]:p-1 [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-white/20"
            headerClassName="border-b border-rose-500/20 bg-gradient-to-r from-rose-600 via-amber-600 to-indigo-600 text-white [&_p]:!text-white/90"
            icon={<CalendarClock className="h-5 w-5 text-white" />}
            title={wo ? wo.write_off_number : 'Expiry Write-off Details'}
            subtitle={wo ? `${wo.warehouse?.name ?? 'Warehouse'} · ${String(wo.request_date ?? '').slice(0, 10)}` : undefined}
            headerActions={
                wo && (
                    <div className="hidden sm:flex items-center gap-1.5">
                        <Badge className="border-white/30 bg-white/15 text-white capitalize">{wo.approval_status}</Badge>
                        <Badge className="border-white/30 bg-white/15 text-white capitalize">{wo.disposal_status.replace(/_/g, ' ')}</Badge>
                    </div>
                )
            }
            footer={
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        {wo?.approval_status === 'draft' && (
                            <>
                                <Button type="button" size="sm" onClick={() => void runAction(`/grocery/expiry-write-offs/${wo.id}/approve`)} disabled={busy} className="bg-emerald-600 text-white hover:bg-emerald-700">
                                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Approve
                                </Button>
                                <Button type="button" size="sm" variant="destructive" onClick={() => void runAction(`/grocery/expiry-write-offs/${wo.id}/reject`)} disabled={busy}>
                                    <XCircle className="mr-1.5 h-3.5 w-3.5" /> Reject
                                </Button>
                            </>
                        )}
                    </div>
                    <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                </div>
            }
        >
            {wo && (
                <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <MetricCard title="Product Lines" value={String((wo.lines ?? []).length)} description="Expired lines" icon={Package} color="indigo" className="min-h-[80px] p-3" />
                        <MetricCard title="Provisional Value" value={formatBdt(wo.total_provisional_value)} description="Known value" icon={CalendarClock} color="amber" className="min-h-[80px] p-3" />
                        <MetricCard title="Posted Loss" value={formatBdt(wo.total_posted_loss)} description="Written-off loss" icon={Trash2} color="rose" className="min-h-[80px] p-3" />
                        <MetricCard title="Disposal" value={String(wo.disposal_status).replace(/_/g, ' ')} description="Current status" icon={CheckCircle2} color="blue" className="min-h-[80px] p-3" />
                    </div>

                    <div className="flex gap-1.5 border-b pb-2">
                        <Button type="button" size="sm" variant={tab === 'overview' ? 'default' : 'ghost'} onClick={() => setTab('overview')}>Overview</Button>
                        <Button type="button" size="sm" variant={tab === 'products' ? 'default' : 'ghost'} onClick={() => setTab('products')}>Products & Batches</Button>
                        <Button type="button" size="sm" variant={tab === 'history' ? 'default' : 'ghost'} onClick={() => setTab('history')}>Activity History</Button>
                    </div>

                    {tab === 'overview' && (
                        <div className="grid gap-3 rounded-xl border bg-card p-3.5 sm:grid-cols-2">
                            <div className="space-y-1">
                                <div><span className="text-muted-foreground">Warehouse:</span> <strong>{wo.warehouse?.name}</strong></div>
                                <div><span className="text-muted-foreground">Requested By:</span> {wo.requested_by?.name ?? '—'}</div>
                                <div><span className="text-muted-foreground">Approved By:</span> {wo.approved_by?.name ?? '—'}</div>
                            </div>
                            <div className="space-y-1">
                                <div><span className="text-muted-foreground">Disposal Method:</span> {wo.disposal_method || '—'}</div>
                                <div><span className="text-muted-foreground">Disposal Location:</span> {wo.disposal_location || '—'}</div>
                                <div><span className="text-muted-foreground">Notes:</span> {wo.notes || '—'}</div>
                            </div>
                        </div>
                    )}

                    {tab === 'products' && (
                        <div className="space-y-2">
                            {(wo.lines ?? []).map((l: any) => {
                                const unresolved = Math.max(0, Number(l.base_quantity) - Number(l.supplier_returned_quantity) - Number(l.written_off_quantity));
                                return (
                                    <div key={l.id} className="rounded-xl border bg-card p-3 space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <div className="font-semibold">{l.product?.name} <span className="font-mono text-muted-foreground">({l.variant?.sku})</span></div>
                                                <div className="text-[11px] text-muted-foreground">
                                                    Requested: {Number(l.base_quantity).toFixed(3)} · Supplier Ret: {Number(l.supplier_returned_quantity).toFixed(3)} · Written Off: {Number(l.written_off_quantity).toFixed(3)} · <strong>Unresolved: {unresolved.toFixed(3)}</strong>
                                                </div>
                                            </div>
                                            <span className="font-mono font-bold text-rose-700 dark:text-rose-400">Loss: {formatBdt(l.posted_loss)}</span>
                                        </div>
                                        {unresolved > 0 && wo.approval_status === 'approved' && (
                                            <div className="flex flex-wrap gap-1.5 border-t pt-2">
                                                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" disabled={busy} onClick={() => void runAction(`/grocery/expiry-write-offs/${wo.id}/return-supplier`, { line_id: l.id, quantity: unresolved })}>
                                                    <Undo2 className="mr-1 h-3 w-3 text-violet-600" /> Return to Supplier
                                                </Button>
                                                <Button type="button" size="sm" variant="destructive" className="h-7 text-[11px]" disabled={busy} onClick={() => void runAction(`/grocery/expiry-write-offs/${wo.id}/post`, { line_id: l.id, quantity: unresolved })}>
                                                    <Trash2 className="mr-1 h-3 w-3" /> Post Write-off ({unresolved})
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {tab === 'history' && (
                        <div className="space-y-1.5">
                            {(wo.audit_logs ?? []).map((log: any) => (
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
    );
}
