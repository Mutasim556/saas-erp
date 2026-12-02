import axios from 'axios';
import { CheckCircle2, Printer, Receipt } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatBdt } from '../pos/PosTypes';

interface SalesPaymentDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    paymentId: number | null;
}

export function SalesPaymentDetailsDialog({ open, onOpenChange, paymentId }: SalesPaymentDetailsDialogProps) {
    const [loading, setLoading] = useState(false);
    const [payment, setPayment] = useState<any>(null);
    const [reconciliation, setReconciliation] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!open || !paymentId) return;
        setLoading(true);
        setError(null);
        axios
            .get(`/grocery/sales-payments/${paymentId}`)
            .then((res) => {
                setPayment(res.data.payment);
                setReconciliation(res.data.reconciliation);
            })
            .catch((err) => setError(err?.response?.data?.message || 'Unable to load payment details.'))
            .finally(() => setLoading(false));
    }, [open, paymentId]);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={payment ? `Payment Receipt — ${payment.payment_reference}` : 'Sales Payment Details'}
            subtitle={payment ? `Invoice: ${payment.invoice?.invoice_number || payment.invoice?.draft_reference || 'Unlinked'} · Status: ${payment.posting_status}` : 'Loading...'}
            footer={
                <div className="flex w-full items-center justify-between gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => window.print()} disabled={!payment}>
                        <Printer className="mr-1.5 h-3.5 w-3.5" /> Print Receipt
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                </div>
            }
        >
            {loading && <div className="py-8 text-center text-xs text-muted-foreground">Loading payment details...</div>}
            {error && <div className="rounded-lg bg-rose-500/10 p-3 text-xs text-rose-700">{error}</div>}
            {!loading && payment && (
                <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div className="rounded-xl border bg-muted/20 p-2.5">
                            <div className="text-[11px] text-muted-foreground">Invoice Payable</div>
                            <div className="font-mono text-sm font-bold">{formatBdt(payment.invoice_payable_amount)}</div>
                        </div>
                        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                            <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Net Retained</div>
                            <div className="font-mono text-sm font-bold">{formatBdt(payment.net_total_retained)}</div>
                        </div>
                        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-2.5">
                            <div className="text-[11px] text-amber-700 dark:text-amber-300">Cash Change</div>
                            <div className="font-mono text-sm font-bold">{formatBdt(payment.cash_change_amount)}</div>
                        </div>
                        <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-2.5">
                            <div className="text-[11px] text-indigo-700 dark:text-indigo-300">Allocated</div>
                            <div className="font-mono text-sm font-bold">{formatBdt(payment.allocated_to_invoice_amount)}</div>
                        </div>
                    </div>

                    <div className="rounded-xl border bg-card p-3 grid gap-1.5 sm:grid-cols-2">
                        <div>Customer: <strong>{payment.customer?.name ?? 'Walk-in Customer'}</strong></div>
                        <div>Cashier: <strong>{payment.operator?.name ?? '—'}</strong></div>
                        <div>Shop: <strong>{payment.shop?.name ?? '—'}</strong></div>
                        <div>Payment Date: <strong className="font-mono">{new Date(payment.payment_date).toLocaleString()}</strong></div>
                    </div>

                    <div className="rounded-xl border">
                        <div className="border-b bg-muted/40 px-3 py-2 font-semibold flex items-center gap-1.5">
                            <Receipt className="h-3.5 w-3.5" /> Tender Breakdown
                        </div>
                        <table className="w-full text-left text-xs">
                            <thead className="border-b bg-muted/20">
                                <tr>
                                    <th className="px-3 py-2">Method</th>
                                    <th className="px-3 py-2">Receiving Account</th>
                                    <th className="px-3 py-2">Ext. Ref</th>
                                    <th className="px-3 py-2 text-right">Tendered</th>
                                    <th className="px-3 py-2 text-right">Change</th>
                                    <th className="px-3 py-2 text-right">Retained</th>
                                    <th className="px-3 py-2">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {(payment.tenders ?? []).map((t: any) => (
                                    <tr key={t.id}>
                                        <td className="px-3 py-2 font-semibold">{t.method_name_snapshot}</td>
                                        <td className="px-3 py-2">{t.account_name_snapshot}</td>
                                        <td className="px-3 py-2 font-mono">{t.external_reference || '—'}</td>
                                        <td className="px-3 py-2 text-right font-mono">{formatBdt(t.tendered_amount)}</td>
                                        <td className="px-3 py-2 text-right font-mono">{formatBdt(t.cash_change_amount)}</td>
                                        <td className="px-3 py-2 text-right font-mono font-semibold">{formatBdt(t.net_retained_amount)}</td>
                                        <td className="px-3 py-2">
                                            <Badge variant="outline" className="capitalize">{String(t.confirmation_status).replace('_', ' ')}</Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {reconciliation && (
                        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            <span>
                                {reconciliation.is_consistent
                                    ? `Reconciled: Tenders (${formatBdt(reconciliation.tender_net_sum)}) = Financial Ledger (${formatBdt(reconciliation.financial_tx_sum)})`
                                    : `Discrepancy: ${reconciliation.issues.join('; ')}`}
                            </span>
                        </div>
                    )}
                </div>
            )}
        </FinancialWorkspaceDialog>
    );
}
