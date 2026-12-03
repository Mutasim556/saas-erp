import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, FileCheck2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { formatBdt } from '../../components/pos/PosTypes';

interface RepackingDetailsDialogProps {
    orderId: number | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdated: () => void;
}

export default function RepackingDetailsDialog({
    orderId,
    open,
    onOpenChange,
    onUpdated,
}: RepackingDetailsDialogProps) {
    const [order, setOrder] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const fetchDetails = async () => {
        if (!orderId) return;
        setLoading(true);
        setError('');
        try {
            const res = await axios.get(`/grocery/repacking/${orderId}`);
            setOrder(res.data.order);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load repacking order details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open && orderId) {
            fetchDetails();
        }
    }, [open, orderId]);

    const handleAction = async (action: 'approve' | 'reject' | 'post' | 'cancel') => {
        if (!order) return;
        setBusy(true);
        setError('');
        try {
            if (action === 'reject') {
                const reason = window.prompt('Enter rejection reason:');
                if (!reason) {
                    setBusy(false);
                    return;
                }
                await axios.post(`/grocery/repacking/${order.id}/reject`, { reason });
            } else {
                await axios.post(`/grocery/repacking/${order.id}/${action}`);
            }
            await fetchDetails();
            onUpdated();
        } catch (err: any) {
            setError(err.response?.data?.message || `Failed to ${action} order.`);
        } finally {
            setBusy(false);
        }
    };

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={order ? `Repacking Order: ${order.repack_ref}` : 'Repacking Order Details'}
            description={order ? `${order.warehouse?.name || ''} • Date: ${order.repack_date}` : 'Loading...'}
            footer={
                order && (
                    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                        <div className="text-xs text-muted-foreground">
                            Status: <span className="font-semibold uppercase">{order.status}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            {(order.status === 'draft' || order.status === 'pending_approval') && (
                                <>
                                    <Button size="sm" variant="outline" disabled={busy} onClick={() => handleAction('reject')}>
                                        <XCircle className="mr-1.5 h-3.5 w-3.5" />
                                        Reject
                                    </Button>
                                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleAction('approve')}>
                                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                        Approve
                                    </Button>
                                </>
                            )}
                            {order.status !== 'posted' && order.status !== 'rejected' && order.status !== 'cancelled' && (
                                <Button size="sm" disabled={busy} onClick={() => handleAction('post')}>
                                    <FileCheck2 className="mr-1.5 h-3.5 w-3.5" />
                                    Complete & Post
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
                <div className="p-6 text-center text-sm text-muted-foreground">Loading repacking order...</div>
            ) : error ? (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {error}
                </div>
            ) : order ? (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3 text-sm sm:grid-cols-5">
                        <div>
                            <div className="text-xs text-muted-foreground">Source Content</div>
                            <div className="font-medium">{Number(order.total_source_content).toFixed(3)}</div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Finished Content</div>
                            <div className="font-medium text-emerald-600">{Number(order.total_finished_content).toFixed(3)}</div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Remainder / Waste</div>
                            <div className="font-medium">
                                {Number(order.total_reusable_remainder).toFixed(3)} / {Number(order.total_waste_content).toFixed(3)}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Packaging + Proc.</div>
                            <div className="font-medium">
                                {formatBdt(Number(order.total_packaging_cost) + Number(order.total_processing_cost))}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-muted-foreground">Finished Value</div>
                            <div className="font-semibold text-violet-600">{formatBdt(Number(order.total_finished_value || 0))}</div>
                        </div>
                    </div>

                    <div>
                        <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Source Materials</h3>
                        <div className="rounded-lg border overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-right">Qty</th>
                                        <th className="px-3 py-2 text-right">Remainder</th>
                                        <th className="px-3 py-2 text-right">Waste</th>
                                        <th className="px-3 py-2 text-right">Carrying Value</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {(order.source_lines || []).map((l: any) => (
                                        <tr key={l.id}>
                                            <td className="px-3 py-2 font-medium">{l.product?.name}</td>
                                            <td className="px-3 py-2 text-right">{Number(l.quantity).toFixed(3)}</td>
                                            <td className="px-3 py-2 text-right">{Number(l.reusable_remainder).toFixed(3)}</td>
                                            <td className="px-3 py-2 text-right text-rose-600">
                                                {(Number(l.normal_waste) + Number(l.abnormal_waste)).toFixed(3)}
                                            </td>
                                            <td className="px-3 py-2 text-right">{formatBdt(Number(l.carrying_value || 0))}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div>
                        <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Finished Outputs</h3>
                        <div className="rounded-lg border overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Product</th>
                                        <th className="px-3 py-2 text-right">Pkg Size</th>
                                        <th className="px-3 py-2 text-right">Actual Packets</th>
                                        <th className="px-3 py-2 text-right">Unit Cost</th>
                                        <th className="px-3 py-2 text-right">Allocated Value</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {(order.output_lines || []).map((l: any) => (
                                        <tr key={l.id}>
                                            <td className="px-3 py-2 font-medium">{l.product?.name}</td>
                                            <td className="px-3 py-2 text-right">{Number(l.package_size).toFixed(3)}</td>
                                            <td className="px-3 py-2 text-right">{Number(l.actual_packets).toFixed(3)}</td>
                                            <td className="px-3 py-2 text-right">{formatBdt(Number(l.unit_cost || 0))}</td>
                                            <td className="px-3 py-2 text-right font-semibold">
                                                {formatBdt(Number(l.allocated_carrying_value || 0))}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            ) : null}
        </FinancialWorkspaceDialog>
    );
}
