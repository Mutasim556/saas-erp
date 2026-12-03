import axios from 'axios';
import { AlertTriangle, CheckCircle2, History, Package, RotateCcw, ShieldAlert, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatBdt } from '../pos/PosTypes';

interface DamagedStockDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    reportId: number | null;
    onMutated: () => void;
}

export function DamagedStockDetailsDialog({ open, onOpenChange, reportId, onMutated }: DamagedStockDetailsDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [report, setReport] = useState<any>(null);
    const [tab, setTab] = useState<'overview' | 'products' | 'history'>('overview');
    const [busy, setBusy] = useState(false);

    const load = async () => {
        if (!reportId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`/grocery/damaged-stock/${reportId}`);
            setReport(res.data.report);
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to load damage report.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open && reportId) {
            setTab('overview');
            void load();
        }
    }, [open, reportId]);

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
            headerClassName="border-b border-rose-500/20 bg-gradient-to-r from-rose-600 via-orange-600 to-amber-600 text-white [&_p]:!text-white/90"
            icon={<ShieldAlert className="h-5 w-5 text-white" />}
            title={report ? report.damage_number : 'Damage Report Details'}
            subtitle={report ? `${report.warehouse?.name ?? 'Warehouse'} · ${String(report.report_date ?? '').slice(0, 10)}` : undefined}
            headerActions={
                report && (
                    <Badge className="border-white/30 bg-white/15 text-white capitalize">
                        {String(report.document_status).replace(/_/g, ' ')}
                    </Badge>
                )
            }
            footer={
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        {report && ['draft', 'reported'].includes(report.document_status) && (
                            <Button type="button" size="sm" onClick={() => void runAction(`/grocery/damaged-stock/${report.id}/quarantine`)} disabled={busy} className="bg-orange-600 text-white hover:bg-orange-700">
                                <AlertTriangle className="mr-1.5 h-3.5 w-3.5" /> Report & Quarantine
                            </Button>
                        )}
                        {report?.document_status === 'quarantined' && (
                            <Button type="button" size="sm" variant="outline" onClick={() => void runAction(`/grocery/damaged-stock/${report.id}/approve`)} disabled={busy}>
                                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Approve Disposition
                            </Button>
                        )}
                    </div>
                    <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                </div>
            }
        >
            {report && (
                <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <MetricCard title="Product Lines" value={String((report.lines ?? []).length)} description="Damaged lines" icon={Package} color="indigo" className="min-h-[80px] p-3" />
                        <MetricCard title="Carrying Value" value={formatBdt(report.total_carrying_value)} description="Known value" icon={ShieldAlert} color="amber" className="min-h-[80px] p-3" />
                        <MetricCard title="Written-Off Loss" value={formatBdt(report.total_written_off_value)} description="Posted loss" icon={Trash2} color="rose" className="min-h-[80px] p-3" />
                        <MetricCard title="Disposition" value={String(report.disposition_status).replace(/_/g, ' ')} description="Current outcome" icon={CheckCircle2} color="blue" className="min-h-[80px] p-3" />
                    </div>

                    <div className="flex gap-1.5 border-b pb-2">
                        <Button type="button" size="sm" variant={tab === 'overview' ? 'default' : 'ghost'} onClick={() => setTab('overview')}>Overview</Button>
                        <Button type="button" size="sm" variant={tab === 'products' ? 'default' : 'ghost'} onClick={() => setTab('products')}>Products & Dispositions</Button>
                        <Button type="button" size="sm" variant={tab === 'history' ? 'default' : 'ghost'} onClick={() => setTab('history')}>Activity History</Button>
                    </div>

                    {tab === 'overview' && (
                        <div className="grid gap-3 rounded-xl border bg-card p-3.5 sm:grid-cols-2">
                            <div className="space-y-1">
                                <div><span className="text-muted-foreground">Warehouse:</span> <strong>{report.warehouse?.name}</strong></div>
                                <div><span className="text-muted-foreground">Source:</span> <span className="capitalize">{String(report.source_type).replace(/_/g, ' ')}</span></div>
                                <div><span className="text-muted-foreground">Reported By:</span> {report.reported_by?.name ?? '—'}</div>
                            </div>
                            <div className="space-y-1">
                                <div><span className="text-muted-foreground">Notes:</span> {report.notes || '—'}</div>
                                <div><span className="text-muted-foreground">Inspection Findings:</span> {report.inspection_findings || '—'}</div>
                            </div>
                        </div>
                    )}

                    {tab === 'products' && (
                        <div className="space-y-2">
                            {(report.lines ?? []).map((l: any) => {
                                const unresolved = Math.max(0, Number(l.verified_quantity ?? l.base_quantity) - Number(l.recovered_quantity) - Number(l.supplier_returned_quantity) - Number(l.written_off_quantity));
                                return (
                                    <div key={l.id} className="rounded-xl border bg-card p-3 space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <div className="font-semibold">{l.product?.name} <span className="font-mono text-muted-foreground">({l.variant?.sku})</span></div>
                                                <div className="text-[11px] text-muted-foreground">
                                                    Reported: {Number(l.base_quantity).toFixed(3)} · Recovered: {Number(l.recovered_quantity).toFixed(3)} · Supplier Ret: {Number(l.supplier_returned_quantity).toFixed(3)} · Written Off: {Number(l.written_off_quantity).toFixed(3)} · <strong>Unresolved: {unresolved.toFixed(3)}</strong>
                                                </div>
                                            </div>
                                            <Badge variant="outline" className="capitalize">{String(l.disposition).replace(/_/g, ' ')}</Badge>
                                        </div>
                                        {unresolved > 0 && ['quarantined', 'inspected', 'approved'].includes(report.document_status) && (
                                            <div className="flex flex-wrap gap-1.5 border-t pt-2">
                                                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" disabled={busy} onClick={() => void runAction(`/grocery/damaged-stock/${report.id}/recover`, { line_id: l.id, quantity: unresolved })}>
                                                    <RotateCcw className="mr-1 h-3 w-3 text-emerald-600" /> Recover All ({unresolved})
                                                </Button>
                                                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" disabled={busy} onClick={() => void runAction(`/grocery/damaged-stock/${report.id}/return-supplier`, { line_id: l.id, quantity: unresolved })}>
                                                    <Undo2 className="mr-1 h-3 w-3 text-violet-600" /> Return to Supplier
                                                </Button>
                                                <Button type="button" size="sm" variant="destructive" className="h-7 text-[11px]" disabled={busy} onClick={() => void runAction(`/grocery/damaged-stock/${report.id}/write-off`, { line_id: l.id, quantity: unresolved })}>
                                                    <Trash2 className="mr-1 h-3 w-3" /> Write Off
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
                            {(report.audit_logs ?? []).map((log: any) => (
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
