import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, FileCheck2, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { formatBdt } from '../../components/pos/PosTypes';

interface WastageDetailsDialogProps {
    reportId: number | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdated: () => void;
}

export default function WastageDetailsDialog({
    reportId,
    open,
    onOpenChange,
    onUpdated,
}: WastageDetailsDialogProps) {
    const [report, setReport] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [resolveInputs, setResolveInputs] = useState<Record<number, { recover: string; dispose: string }>>({});

    const fetchDetails = async () => {
        if (!reportId) return;
        setLoading(true);
        setError('');
        try {
            const res = await axios.get(`/grocery/wastage/${reportId}`);
            setReport(res.data.report);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load waste report details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open && reportId) {
            fetchDetails();
        }
    }, [open, reportId]);

    const handleAction = async (action: 'approve' | 'reject' | 'post') => {
        if (!report) return;
        setBusy(true);
        setError('');
        try {
            if (action === 'reject') {
                const reason = window.prompt('Enter rejection reason:');
                if (!reason) {
                    setBusy(false);
                    return;
                }
                await axios.post(`/grocery/wastage/${report.id}/reject`, { reason });
            } else {
                await axios.post(`/grocery/wastage/${report.id}/${action}`);
            }
            await fetchDetails();
            onUpdated();
        } catch (err: any) {
            setError(err.response?.data?.message || `Failed to ${action} report.`);
        } finally {
            setBusy(false);
        }
    };

    const handleResolveLine = async (lineId: number) => {
        if (!report) return;
        const vals = resolveInputs[lineId] || { recover: '0', dispose: '0' };
        setBusy(true);
        setError('');
        try {
            await axios.post(`/grocery/wastage/${report.id}/lines/${lineId}/resolve`, {
                recover_quantity: Number(vals.recover || 0),
                dispose_quantity: Number(vals.dispose || 0),
            });
            setResolveInputs((prev) => ({ ...prev, [lineId]: { recover: '0', dispose: '0' } }));
            await fetchDetails();
            onUpdated();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to resolve line.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={report ? `Waste Report: ${report.waste_ref}` : 'Waste Report Details'}
            description={
                report
                    ? `${report.warehouse?.name || ''} • ${report.waste_mode === 'existing_physical_waste' ? 'Existing Physical Waste (Restricted)' : 'Confirmed Physical Loss'}`
                    : 'Loading details...'
            }
            footer={
                report && (
                    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                        <div className="text-xs text-muted-foreground">
                            Status: <span className="font-semibold uppercase">{report.status}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            {(report.status === 'draft' || report.status === 'pending_approval') && (
                                <>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() => handleAction('reject')}
                                    >
                                        <XCircle className="mr-1.5 h-3.5 w-3.5" />
                                        Reject
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        disabled={busy}
                                        onClick={() => handleAction('approve')}
                                    >
                                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                        Approve
                                    </Button>
                                </>
                            )}
                            {report.status !== 'posted' && report.status !== 'rejected' && (
                                <Button size="sm" disabled={busy} onClick={() => handleAction('post')}>
                                    <FileCheck2 className="mr-1.5 h-3.5 w-3.5" />
                                    Post to Inventory
                                </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>
                                Close
                            </Button>
                        </div>
                    </div>
                )
            }
        >
            {loading ? (
                <div className="p-6 text-center text-sm text-muted-foreground">Loading waste report...</div>
            ) : error ? (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {error}
                </div>
            ) : report ? (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3 text-sm sm:grid-cols-4">
                        <div>
                            <div className="text-xs text-muted-foreground">Report Date</div>
                            <div className="font-medium">{report.report_date}</div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Total Quantity</div>
                            <div className="font-medium">{Number(report.total_quantity).toFixed(3)}</div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Recovered / Disposed</div>
                            <div className="font-medium">
                                {Number(report.total_recovered_quantity).toFixed(3)} / {Number(report.total_disposed_quantity).toFixed(3)}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Total Loss Value</div>
                            <div className="font-semibold text-rose-600">{formatBdt(Number(report.total_loss_value || 0))}</div>
                        </div>
                    </div>

                    <div className="rounded-lg border overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2 text-left">Product</th>
                                    <th className="px-3 py-2 text-left">Reason</th>
                                    <th className="px-3 py-2 text-right">Qty</th>
                                    <th className="px-3 py-2 text-right">Recovered</th>
                                    <th className="px-3 py-2 text-right">Disposed</th>
                                    <th className="px-3 py-2 text-right">Loss (BDT)</th>
                                    <th className="px-3 py-2 text-left">Status</th>
                                    {report.status === 'posted' && report.waste_mode === 'existing_physical_waste' && (
                                        <th className="px-3 py-2 text-right">Resolve</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {(report.lines || []).map((line: any) => {
                                    const remaining =
                                        Number(line.quantity) -
                                        Number(line.recovered_quantity) -
                                        Number(line.disposed_quantity);
                                    const vals = resolveInputs[line.id] || { recover: '0', dispose: '0' };
                                    return (
                                        <tr key={line.id}>
                                            <td className="px-3 py-2">
                                                <div className="font-medium">{line.product?.name}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {line.product?.sku}
                                                    {line.batch ? ` • Batch: ${line.batch.batch_number}` : ''}
                                                </div>
                                            </td>
                                            <td className="px-3 py-2 text-xs">{line.reason?.name || '—'}</td>
                                            <td className="px-3 py-2 text-right">{Number(line.quantity).toFixed(3)}</td>
                                            <td className="px-3 py-2 text-right text-emerald-600">
                                                {Number(line.recovered_quantity).toFixed(3)}
                                            </td>
                                            <td className="px-3 py-2 text-right text-rose-600">
                                                {Number(line.disposed_quantity).toFixed(3)}
                                            </td>
                                            <td className="px-3 py-2 text-right font-medium">
                                                {formatBdt(Number(line.line_loss_value || 0))}
                                            </td>
                                            <td className="px-3 py-2">
                                                <Badge variant="outline" className="text-xs capitalize">
                                                    {line.line_status.replace('_', ' ')}
                                                </Badge>
                                            </td>
                                            {report.status === 'posted' && report.waste_mode === 'existing_physical_waste' && (
                                                <td className="px-3 py-2 text-right">
                                                    {remaining > 0 ? (
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <Input
                                                                type="number"
                                                                step="0.001"
                                                                min="0"
                                                                className="h-7 w-16 text-xs"
                                                                placeholder="Rec"
                                                                value={vals.recover}
                                                                onChange={(e) =>
                                                                    setResolveInputs((p) => ({
                                                                        ...p,
                                                                        [line.id]: { ...vals, recover: e.target.value },
                                                                    }))
                                                                }
                                                            />
                                                            <Input
                                                                type="number"
                                                                step="0.001"
                                                                min="0"
                                                                className="h-7 w-16 text-xs"
                                                                placeholder="Disp"
                                                                value={vals.dispose}
                                                                onChange={(e) =>
                                                                    setResolveInputs((p) => ({
                                                                        ...p,
                                                                        [line.id]: { ...vals, dispose: e.target.value },
                                                                    }))
                                                                }
                                                            />
                                                            <Button
                                                                size="sm"
                                                                variant="secondary"
                                                                className="h-7 px-2 text-xs"
                                                                disabled={busy}
                                                                onClick={() => handleResolveLine(line.id)}
                                                            >
                                                                <RotateCcw className="mr-1 h-3 w-3" />
                                                                Apply
                                                            </Button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">Resolved</span>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : null}
        </FinancialWorkspaceDialog>
    );
}
