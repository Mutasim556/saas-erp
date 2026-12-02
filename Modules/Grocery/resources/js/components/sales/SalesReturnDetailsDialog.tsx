import axios from 'axios';
import {
    AlertTriangle,
    ArrowRightLeft,
    CheckCircle2,
    Coins,
    ExternalLink,
    History,
    Layers,
    Package,
    Printer,
    Receipt,
    RotateCcw,
    ShieldCheck,
    User,
    Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatBdt } from '../pos/PosTypes';
import { DocumentPrintDialog } from '../printing/DocumentPrintDialog';
import { SalesInvoiceDetailsDialog } from './SalesInvoiceDetailsDialog';

interface SalesReturnDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    salesReturnId: number | null;
    canViewCost: boolean;
    onPreview?: (ret: any) => void;
    onMutated?: () => void;
}

type ReturnTab = 'overview' | 'products' | 'original' | 'refunds' | 'inventory' | 'exchange' | 'history';

export function SalesReturnDetailsDialog({
    open,
    onOpenChange,
    salesReturnId,
    canViewCost,
    onPreview,
    onMutated,
}: SalesReturnDetailsDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [ret, setRet] = useState<any>(null);
    const [recon, setRecon] = useState<any>(null);
    const [tab, setTab] = useState<ReturnTab>('overview');
    const [invoiceDialogId, setInvoiceDialogId] = useState<number | null>(null);
    const [printDialogOpen, setPrintDialogOpen] = useState(false);

    const load = async () => {
        if (!salesReturnId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`/grocery/sales-returns/${salesReturnId}`);
            setRet(res.data.sales_return);
            setRecon(res.data.reconciliation);
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to load sales return details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open && salesReturnId) {
            setTab('overview');
            void load();
        }
    }, [open, salesReturnId]);

    const conditionSummary = useMemo(() => {
        const groups: Record<string, { count: number; conditions: any[] }> = {
            saleable: { count: 0, conditions: [] },
            damaged: { count: 0, conditions: [] },
            expired: { count: 0, conditions: [] },
            quarantined: { count: 0, conditions: [] },
            no_physical: { count: 0, conditions: [] },
        };
        for (const line of ret?.lines ?? []) {
            for (const c of line.conditions ?? []) {
                const key = groups[c.condition_type] ? c.condition_type : 'no_physical';
                groups[key].count += 1;
                groups[key].conditions.push({
                    ...c,
                    product_name: line.line_snapshot_json?.product_name ?? `Variant #${line.variant_id}`,
                    unit_name: line.line_snapshot_json?.unit_name ?? '',
                });
            }
        }
        return groups;
    }, [ret]);

    const refundDisbursed = Number(ret?.cash_refund_amount || 0) + Number(ret?.electronic_refund_amount || 0);
    const advanceAndExchange =
        Number(ret?.advance_restored_amount || 0) +
        Number(ret?.new_advance_created_amount || 0) +
        Number(ret?.exchange_credit_applied_amount || 0);
    const pendingRefundTotal = (ret?.refunds ?? [])
        .filter((rf: any) => rf.refund_status === 'pending')
        .reduce((acc: number, rf: any) => acc + Number(rf.amount || 0), 0);

    const tabs: Array<{ key: ReturnTab; label: string; icon: React.ReactNode }> = [
        { key: 'overview', label: 'Overview', icon: <RotateCcw className="h-3.5 w-3.5" /> },
        { key: 'products', label: 'Returned Products', icon: <Package className="h-3.5 w-3.5" /> },
        { key: 'original', label: 'Original Invoice', icon: <Receipt className="h-3.5 w-3.5" /> },
        { key: 'refunds', label: 'Refunds & Settlement', icon: <Wallet className="h-3.5 w-3.5" /> },
        { key: 'inventory', label: 'Inventory', icon: <Layers className="h-3.5 w-3.5" /> },
        { key: 'exchange', label: 'Exchange', icon: <ArrowRightLeft className="h-3.5 w-3.5" /> },
        { key: 'history', label: 'Activity History', icon: <History className="h-3.5 w-3.5" /> },
    ];

    return (
        <>
            <FinancialWorkspaceDialog
                open={open}
                onOpenChange={onOpenChange}
                isLoading={loading}
                error={error}
                onRetry={load}
                maxWidthClassName="sm:w-[95vw] sm:max-w-[1180px] [&>button:last-child]:rounded-md [&>button:last-child]:p-1 [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-white/20"
                headerClassName="border-b border-indigo-500/20 bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 text-white [&_p]:!text-white/90"
                icon={<RotateCcw className="h-5 w-5 text-white" />}
                title={ret ? (ret.return_number || ret.draft_reference) : 'Sales Return Details'}
                subtitle={
                    ret
                        ? `${ret.document_status === 'posted' ? 'Posted Return' : 'Draft Return'} · ${String(ret.return_date).slice(0, 10)} · ${ret.shop?.name ?? 'Main Shop'}`
                        : undefined
                }
                headerActions={
                    ret && (
                        <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                            <Badge className="border-white/30 bg-white/15 text-white capitalize">
                                {String(ret.document_status).replace(/_/g, ' ')}
                            </Badge>
                            <Badge className="border-white/30 bg-white/15 text-white capitalize">
                                {String(ret.refund_status).replace(/_/g, ' ')}
                            </Badge>
                            {ret.approval_status && ret.approval_status !== 'not_required' && (
                                <Badge className="border-amber-300/60 bg-amber-400/25 text-white capitalize">
                                    Approval: {String(ret.approval_status).replace(/_/g, ' ')}
                                </Badge>
                            )}
                        </div>
                    )
                }
                footer={
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            {ret?.sale_invoice?.id && (
                                <Button type="button" size="sm" variant="outline" onClick={() => setInvoiceDialogId(ret.sale_invoice.id)}>
                                    <ExternalLink className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />
                                    View Original Invoice
                                </Button>
                            )}
                            {ret?.exchange_sale_invoice?.id && (
                                <Button type="button" size="sm" variant="outline" onClick={() => setInvoiceDialogId(ret.exchange_sale_invoice.id)}>
                                    <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5 text-violet-600" />
                                    View Exchange Invoice
                                </Button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {ret && (
                                <Button type="button" size="sm" variant="outline" onClick={() => setPrintDialogOpen(true)}>
                                    <Printer className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> Print / PDF
                                </Button>
                            )}
                            {ret && onPreview && (
                                <Button type="button" size="sm" onClick={() => onPreview(ret)}>
                                    <Printer className="mr-1.5 h-3.5 w-3.5" /> Print Return Receipt
                                </Button>
                            )}
                            <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
                                Close
                            </Button>
                        </div>
                    </div>
                }
            >
                {ret && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                            <MetricCard
                                label="Return Entitlement"
                                value={formatBdt(ret.total_return_entitlement)}
                                icon={RotateCcw}
                                variant="blue"
                                className="min-h-[84px] p-3"
                            />
                            <MetricCard
                                label="Refund Disbursed"
                                value={formatBdt(refundDisbursed)}
                                icon={Coins}
                                variant="emerald"
                                className="min-h-[84px] p-3"
                            />
                            <MetricCard
                                label="Due Reduction"
                                value={formatBdt(ret.due_reduction_amount)}
                                icon={Wallet}
                                variant="rose"
                                className="min-h-[84px] p-3"
                            />
                            <MetricCard
                                label="Advance & Exchange"
                                value={formatBdt(advanceAndExchange)}
                                icon={ArrowRightLeft}
                                variant="violet"
                                className="min-h-[84px] p-3"
                            />
                        </div>

                        <div className="flex gap-1.5 overflow-x-auto border-b pb-2">
                            {tabs.map((t) => (
                                <Button
                                    key={t.key}
                                    type="button"
                                    size="sm"
                                    variant={tab === t.key ? 'default' : 'ghost'}
                                    onClick={() => setTab(t.key)}
                                    className="shrink-0"
                                >
                                    {t.icon}
                                    <span className="ml-1.5">{t.label}</span>
                                </Button>
                            ))}
                        </div>

                        {tab === 'overview' && (
                            <div className="space-y-4 text-xs">
                                <div className="grid gap-3 md:grid-cols-2">
                                    <div className="rounded-xl border bg-card p-3.5 space-y-2">
                                        <div className="flex items-center gap-1.5 text-sm font-semibold">
                                            <User className="h-4 w-4 text-indigo-600" />
                                            Return & Customer Context
                                        </div>
                                        <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                                            <span className="text-muted-foreground">Customer</span>
                                            <span className="font-medium text-right">{ret.customer?.name ?? 'Walk-in Customer'}</span>
                                            <span className="text-muted-foreground">Shop / Warehouse</span>
                                            <span className="font-medium text-right">{ret.shop?.name ?? '—'} · {ret.receiving_warehouse?.name ?? '—'}</span>
                                            <span className="text-muted-foreground">Operator</span>
                                            <span className="font-medium text-right">{ret.operator?.name ?? '—'}</span>
                                            <span className="text-muted-foreground">Reason</span>
                                            <span className="font-medium capitalize text-right">{String(ret.reason_code || '—').replace(/_/g, ' ')}</span>
                                            {ret.reason_notes && (
                                                <>
                                                    <span className="text-muted-foreground">Notes</span>
                                                    <span className="text-right">{ret.reason_notes}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    <div className="rounded-xl border bg-card p-3.5 space-y-2">
                                        <div className="flex items-center gap-1.5 text-sm font-semibold">
                                            <Wallet className="h-4 w-4 text-emerald-600" />
                                            Settlement Breakdown
                                        </div>
                                        <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                                            <span className="text-muted-foreground">Cash Refund</span>
                                            <span className="font-mono font-semibold text-right text-emerald-700 dark:text-emerald-400">{formatBdt(ret.cash_refund_amount)}</span>
                                            <span className="text-muted-foreground">Electronic Refund</span>
                                            <span className="font-mono font-semibold text-right text-blue-700 dark:text-blue-400">{formatBdt(ret.electronic_refund_amount)}</span>
                                            <span className="text-muted-foreground">Due Reduction</span>
                                            <span className="font-mono font-semibold text-right text-rose-700 dark:text-rose-400">{formatBdt(ret.due_reduction_amount)}</span>
                                            <span className="text-muted-foreground">Orig. Advance Restored</span>
                                            <span className="font-mono font-semibold text-right text-violet-700 dark:text-violet-400">{formatBdt(ret.advance_restored_amount)}</span>
                                            <span className="text-muted-foreground">New Advance Credit</span>
                                            <span className="font-mono font-semibold text-right text-violet-700 dark:text-violet-400">{formatBdt(ret.new_advance_created_amount)}</span>
                                            <span className="text-muted-foreground">Exchange Credit</span>
                                            <span className="font-mono font-semibold text-right text-indigo-700 dark:text-indigo-400">{formatBdt(ret.exchange_credit_applied_amount)}</span>
                                            {pendingRefundTotal > 0 && (
                                                <>
                                                    <span className="text-amber-700 dark:text-amber-400 font-medium">Pending Refund</span>
                                                    <span className="font-mono font-bold text-right text-amber-700 dark:text-amber-400">{formatBdt(pendingRefundTotal)}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {recon && (
                                    <div className={cn('rounded-xl border p-3.5 space-y-2.5', recon.reconciled ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-rose-500/40 bg-rose-500/10')}>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2 font-semibold text-sm">
                                                {recon.reconciled ? (
                                                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                                                ) : (
                                                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                                                )}
                                                <span>Reconciliation Verification: {recon.reconciled ? 'Balanced & Verified' : 'Discrepancies Found'}</span>
                                            </div>
                                            <Badge variant={recon.reconciled ? 'outline' : 'destructive'} className="font-mono text-[11px]">
                                                Entitlement {formatBdt(recon.summary?.total_return_entitlement)} = Settlement {formatBdt(recon.summary?.settlement_sum)}
                                            </Badge>
                                        </div>

                                        {Array.isArray(recon.checks) && recon.checks.length > 0 && (
                                            <div className="grid gap-2 sm:grid-cols-2">
                                                {recon.checks.map((chk: any) => (
                                                    <div key={chk.key} className="flex items-center justify-between rounded-lg border bg-background/70 px-2.5 py-1.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <CheckCircle2 className={cn('h-3.5 w-3.5 shrink-0', chk.passed ? 'text-emerald-600' : 'text-rose-600')} />
                                                            <span className="font-medium">{chk.label}</span>
                                                        </div>
                                                        <span className="font-mono text-[11px] text-muted-foreground">{chk.actual}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {!recon.reconciled && (
                                            <ul className="mt-1 list-disc pl-4 text-rose-700 dark:text-rose-300">
                                                {(recon.discrepancies ?? []).map((d: string, i: number) => (
                                                    <li key={i}>{d}</li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {tab === 'products' && (
                            <div className="space-y-4 text-xs">
                                <div className="overflow-x-auto rounded-xl border">
                                    <table className="w-full text-left">
                                        <thead className="border-b bg-muted/40">
                                            <tr>
                                                <th className="px-3 py-2">Product</th>
                                                <th className="px-3 py-2 text-right">Return Qty</th>
                                                <th className="px-3 py-2 text-right">Orig. Price</th>
                                                <th className="px-3 py-2 text-right">Discount Rev.</th>
                                                <th className="px-3 py-2 text-right">Tax Rev.</th>
                                                <th className="px-3 py-2 text-right">Entitlement</th>
                                                <th className="px-3 py-2">Conditions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {(ret.lines ?? []).map((l: any) => {
                                                const lineDisc = Number(l.product_discount_reversed || 0) + Number(l.invoice_discount_reversed || 0);
                                                const lineTax = Number(l.included_tax_reversed || 0) + Number(l.additional_tax_reversed || 0);
                                                return (
                                                    <tr key={l.id}>
                                                        <td className="px-3 py-2 font-medium">{l.line_snapshot_json?.product_name ?? `Variant #${l.variant_id}`}</td>
                                                        <td className="px-3 py-2 text-right font-mono">{Number(l.return_quantity).toFixed(3)} {l.line_snapshot_json?.unit_name ?? ''}</td>
                                                        <td className="px-3 py-2 text-right font-mono">{formatBdt(l.original_unit_price)}</td>
                                                        <td className="px-3 py-2 text-right font-mono text-emerald-700 dark:text-emerald-400">-{formatBdt(lineDisc)}</td>
                                                        <td className="px-3 py-2 text-right font-mono">{formatBdt(lineTax)}</td>
                                                        <td className="px-3 py-2 text-right font-mono font-bold">{formatBdt(l.net_return_entitlement)}</td>
                                                        <td className="px-3 py-2">
                                                            <div className="flex flex-wrap gap-1">
                                                                {(l.conditions ?? []).map((c: any) => (
                                                                    <Badge key={c.id} variant="outline" className="capitalize text-[10px]">
                                                                        {String(c.condition_type).replace(/_/g, ' ')}: {Number(c.base_quantity).toFixed(2)}
                                                                    </Badge>
                                                                ))}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="rounded-xl border bg-card p-3.5 space-y-1.5">
                                    <div className="font-semibold text-sm mb-1">Discounts & Tax Reversal Summary</div>
                                    <div className="flex justify-between"><span>Gross Return</span><strong className="font-mono">{formatBdt(ret.gross_return_amount)}</strong></div>
                                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span>Product Discount Reversed</span><strong className="font-mono">-{formatBdt(ret.product_discount_reversed)}</strong></div>
                                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span>Invoice Discount Reversed</span><strong className="font-mono">-{formatBdt(ret.invoice_discount_reversed)}</strong></div>
                                    <div className="flex justify-between border-t pt-1"><span>Included Tax Reversed</span><strong className="font-mono">{formatBdt(ret.included_tax_reversed)}</strong></div>
                                    <div className="flex justify-between"><span>Additional Tax Reversed</span><strong className="font-mono">{formatBdt(ret.additional_tax_reversed)}</strong></div>
                                    <div className="flex justify-between border-t pt-1.5 font-bold text-sm"><span>Net Return Entitlement</span><span className="font-mono">{formatBdt(ret.total_return_entitlement)}</span></div>
                                </div>
                            </div>
                        )}

                        {tab === 'original' && (
                            <div className="rounded-xl border bg-card p-4 space-y-3 text-xs">
                                {ret.sale_invoice ? (
                                    <>
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <div className="text-sm font-semibold font-mono">{ret.sale_invoice.invoice_number}</div>
                                                <div className="text-muted-foreground">
                                                    Date: {String(ret.sale_invoice.invoice_date).slice(0, 10)} · Payment: {String(ret.sale_invoice.payment_status ?? 'paid').replace(/_/g, ' ')}
                                                </div>
                                            </div>
                                            <Button type="button" size="sm" onClick={() => setInvoiceDialogId(ret.sale_invoice.id)}>
                                                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                                Open Full Invoice Details
                                            </Button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-4">
                                            <div>
                                                <div className="text-muted-foreground">Original Final Total</div>
                                                <div className="font-mono font-bold text-sm">{formatBdt(ret.sale_invoice.final_total)}</div>
                                            </div>
                                            <div>
                                                <div className="text-muted-foreground">Paid / Settled</div>
                                                <div className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-400">{formatBdt(ret.sale_invoice.paid_amount)}</div>
                                            </div>
                                            <div>
                                                <div className="text-muted-foreground">Return Status</div>
                                                <div className="font-semibold capitalize text-sm">{String(ret.sale_invoice.return_status).replace(/_/g, ' ')}</div>
                                            </div>
                                            <div>
                                                <div className="text-muted-foreground">Cumulative Returned</div>
                                                <div className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400">{formatBdt(ret.sale_invoice.returned_total_amount)}</div>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-muted-foreground">Original invoice snapshot not found.</div>
                                )}
                            </div>
                        )}

                        {tab === 'refunds' && (
                            <div className="space-y-3 text-xs">
                                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">Cash Refund</div>
                                        <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{formatBdt(ret.cash_refund_amount)}</div>
                                    </div>
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">Electronic Refund</div>
                                        <div className="font-mono font-bold text-blue-700 dark:text-blue-400">{formatBdt(ret.electronic_refund_amount)}</div>
                                    </div>
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">Due Reduction</div>
                                        <div className="font-mono font-bold text-rose-700 dark:text-rose-400">{formatBdt(ret.due_reduction_amount)}</div>
                                    </div>
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">Orig. Adv. Restored</div>
                                        <div className="font-mono font-bold text-violet-700 dark:text-violet-400">{formatBdt(ret.advance_restored_amount)}</div>
                                    </div>
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">New Adv. Credit</div>
                                        <div className="font-mono font-bold text-violet-700 dark:text-violet-400">{formatBdt(ret.new_advance_created_amount)}</div>
                                    </div>
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">Exchange Credit</div>
                                        <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{formatBdt(ret.exchange_credit_applied_amount)}</div>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    {(ret.refunds ?? []).length === 0 ? (
                                        <div className="rounded-xl border p-4 text-center text-muted-foreground">No settlement allocation records.</div>
                                    ) : (
                                        (ret.refunds ?? []).map((rf: any) => (
                                            <div key={rf.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                                                <div>
                                                    <span className="font-semibold capitalize">{String(rf.settlement_type).replace(/_/g, ' ')}</span>
                                                    {rf.payment_method && <span className="ml-2 text-muted-foreground">· {rf.payment_method.name}</span>}
                                                    {rf.financial_account && <span className="ml-2 text-muted-foreground">· {rf.financial_account.name}</span>}
                                                    {rf.external_reference && <span className="ml-2 font-mono text-muted-foreground">Ref: {rf.external_reference}</span>}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="capitalize">{rf.refund_status}</Badge>
                                                    <span className="font-mono font-bold">{formatBdt(rf.amount)}</span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}

                        {tab === 'inventory' && (
                            <div className="space-y-4 text-xs">
                                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                                    {([
                                        ['saleable', 'Saleable Stock', 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'],
                                        ['damaged', 'Damaged', 'border-rose-500/30 bg-rose-500/5 text-rose-700 dark:text-rose-300'],
                                        ['expired', 'Expired', 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300'],
                                        ['quarantined', 'Quarantined', 'border-orange-500/30 bg-orange-500/5 text-orange-700 dark:text-orange-300'],
                                        ['no_physical', 'No Physical Stock', 'border-slate-500/30 bg-slate-500/5 text-slate-700 dark:text-slate-300'],
                                    ] as const).map(([key, label, cls]) => (
                                        <div key={key} className={cn('rounded-xl border p-2.5', cls)}>
                                            <div className="font-medium">{label}</div>
                                            <div className="mt-1 font-mono text-sm font-bold">{conditionSummary[key].count} entries</div>
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-2">
                                    {(ret.lines ?? []).flatMap((l: any) =>
                                        (l.conditions ?? []).map((c: any) => (
                                            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5">
                                                <div>
                                                    <span className="font-medium">{l.line_snapshot_json?.product_name ?? `Variant #${l.variant_id}`}</span>
                                                    <Badge variant="outline" className="ml-2 capitalize text-[10px]">
                                                        {String(c.condition_type).replace(/_/g, ' ')}
                                                    </Badge>
                                                    <span className="ml-2 text-muted-foreground">
                                                        {c.stock_movement
                                                            ? `Movement #${c.stock_movement.id}`
                                                            : c.restricted_stock_balance_id
                                                              ? 'Restricted Stock Bucket'
                                                              : 'No Physical Stock Change'}
                                                    </span>
                                                </div>
                                                <span className="font-mono font-semibold">
                                                    {Number(c.base_quantity).toFixed(3)} {l.line_snapshot_json?.unit_name ?? 'base'}
                                                </span>
                                            </div>
                                        )),
                                    )}
                                </div>

                                {canViewCost && (
                                    <div className="space-y-2">
                                        <div className="font-semibold text-sm">Authorized Cost Allocations</div>
                                        <div className="overflow-x-auto rounded-xl border">
                                            <table className="w-full text-left">
                                                <thead className="border-b bg-muted/40">
                                                    <tr>
                                                        <th className="px-3 py-2">Condition</th>
                                                        <th className="px-3 py-2">Method</th>
                                                        <th className="px-3 py-2 text-right">Base Qty</th>
                                                        <th className="px-3 py-2 text-right">Unit Cost</th>
                                                        <th className="px-3 py-2 text-right">Restored</th>
                                                        <th className="px-3 py-2 text-right">Impaired</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y">
                                                    {(ret.cost_allocations ?? []).map((ca: any) => (
                                                        <tr key={ca.id}>
                                                            <td className="px-3 py-2 capitalize">{String(ca.condition_type).replace(/_/g, ' ')}</td>
                                                            <td className="px-3 py-2 capitalize">{String(ca.valuation_method).replace(/_/g, ' ')}</td>
                                                            <td className="px-3 py-2 text-right font-mono">{Number(ca.base_quantity).toFixed(3)}</td>
                                                            <td className="px-3 py-2 text-right font-mono">{formatBdt(ca.unit_cost)}</td>
                                                            <td className="px-3 py-2 text-right font-mono text-emerald-700 dark:text-emerald-400">{formatBdt(ca.restored_cost_amount)}</td>
                                                            <td className="px-3 py-2 text-right font-mono text-rose-700 dark:text-rose-400">{formatBdt(ca.impaired_cost_amount)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {tab === 'exchange' && (
                            <div className="rounded-xl border bg-card p-4 text-xs">
                                {ret.exchange_sale_invoice ? (
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <div>Replacement Invoice: <strong className="font-mono text-sm">{ret.exchange_sale_invoice.invoice_number}</strong></div>
                                            <div className="text-muted-foreground mt-0.5">
                                                Exchange Credit Applied: <strong className="font-mono text-indigo-700 dark:text-indigo-400">{formatBdt(ret.exchange_credit_applied_amount)}</strong>
                                            </div>
                                        </div>
                                        <Button type="button" size="sm" variant="outline" onClick={() => setInvoiceDialogId(ret.exchange_sale_invoice.id)}>
                                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                            View Replacement Invoice
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="text-muted-foreground">No linked replacement exchange invoice.</div>
                                )}
                            </div>
                        )}

                        {tab === 'history' && (
                            <div className="space-y-1.5 text-xs">
                                {(ret.audit_logs ?? []).length === 0 ? (
                                    <div className="rounded-xl border p-4 text-center text-muted-foreground">No activity logs recorded.</div>
                                ) : (
                                    (ret.audit_logs ?? []).map((log: any) => (
                                        <div key={log.id} className="flex items-center justify-between rounded-lg border px-3 py-2">
                                            <span className="font-semibold capitalize">{String(log.event).replace(/_/g, ' ')}</span>
                                            <span className="text-muted-foreground">{log.actor?.name ?? 'System'} · {String(log.created_at).slice(0, 19).replace('T', ' ')}</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                )}
            </FinancialWorkspaceDialog>

            <SalesInvoiceDetailsDialog
                open={invoiceDialogId !== null}
                onOpenChange={(v) => {
                    if (!v) setInvoiceDialogId(null);
                }}
                invoiceId={invoiceDialogId}
                onPreview={() => {}}
                onMutated={() => {
                    void load();
                    onMutated?.();
                }}
            />
            <DocumentPrintDialog
                open={printDialogOpen}
                onOpenChange={setPrintDialogOpen}
                documentType="sales_return"
                documentId={ret?.id ?? null}
                isReprint={ret?.document_status === 'posted'}
            />
        </>
    );
}
