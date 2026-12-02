import axios from 'axios';
import {
    ArrowRightLeft,
    BookOpen,
    CheckCircle2,
    Coins,
    CreditCard,
    History,
    Package,
    Pencil,
    Printer,
    Receipt,
    RotateCcw,
    ShieldCheck,
    User,
    Wallet,
    XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { POSCustomerFinancialModal } from '../pos/POSCustomerFinancialModal';
import { formatBdt } from '../pos/PosTypes';
import { DocumentPrintDialog } from '../printing/DocumentPrintDialog';
import type { PreviewInvoiceData } from './SalesInvoicePreviewDialog';

interface SalesInvoiceDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    invoiceId: number | null;
    onPreview: (invoice: PreviewInvoiceData) => void;
    onMutated: () => void;
}

export function SalesInvoiceDetailsDialog({
    open,
    onOpenChange,
    invoiceId,
    onPreview,
    onMutated,
}: SalesInvoiceDetailsDialogProps) {
    const [loading, setLoading] = useState(false);
    const [invoice, setInvoice] = useState<any>(null);
    const [customerFinancial, setCustomerFinancial] = useState<any>(null);
    const [canViewCost, setCanViewCost] = useState(false);
    const [tab, setTab] = useState<'overview' | 'products' | 'payments' | 'settlement' | 'inventory' | 'returns' | 'history'>('overview');
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [cancelReason, setCancelReason] = useState('');
    const [showCancelBox, setShowCancelBox] = useState(false);
    const [customerHistoryOpen, setCustomerHistoryOpen] = useState(false);
    const [customerHistoryTab, setCustomerHistoryTab] = useState<'details' | 'obligations' | 'collections' | 'ledger'>('ledger');
    const [printDialogOpen, setPrintDialogOpen] = useState(false);

    const loadDetails = async () => {
        if (!invoiceId) return;
        setLoading(true);
        setActionError(null);
        try {
            const res = await axios.get(`/grocery/sales-invoices/${invoiceId}`);
            setInvoice(res.data.invoice);
            setCustomerFinancial(res.data.customer_financial);
            setCanViewCost(Boolean(res.data.can_view_confidential_cost));
        } catch (err: any) {
            setActionError(err?.response?.data?.message || 'Unable to load invoice details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open && invoiceId) {
            setTab('overview');
            setShowCancelBox(false);
            setCancelReason('');
            void loadDetails();
        }
    }, [open, invoiceId]);

    const handleValidate = async () => {
        if (!invoice) return;
        setBusy(true);
        setActionError(null);
        try {
            await axios.post(`/grocery/sales-invoices/${invoice.id}/validate`);
            await loadDetails();
            onMutated();
        } catch (err: any) {
            setActionError(err?.response?.data?.message || 'Validation failed.');
        } finally {
            setBusy(false);
        }
    };

    const handleCancel = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!invoice || cancelReason.trim().length < 3) return;
        setBusy(true);
        setActionError(null);
        try {
            await axios.post(`/grocery/sales-invoices/${invoice.id}/cancel`, { reason: cancelReason.trim() });
            setShowCancelBox(false);
            await loadDetails();
            onMutated();
        } catch (err: any) {
            setActionError(err?.response?.data?.message || 'Unable to cancel draft.');
        } finally {
            setBusy(false);
        }
    };

    const isPosted = invoice?.document_status === 'posted';
    const isEditableDraft = invoice && ['draft', 'validated_draft'].includes(invoice.document_status);
    const totalDiscounts = invoice ? Number(invoice.product_discount_total || 0) + Number(invoice.invoice_discount_amount || 0) : 0;
    const isRegistered = Boolean(invoice?.customer && !invoice.customer.is_walk_in);

    return (
        <>
            <FinancialWorkspaceDialog
                open={open}
                onOpenChange={onOpenChange}
                maxWidthClassName="sm:w-[95vw] sm:max-w-[1180px] [&>button:last-child]:rounded-md [&>button:last-child]:p-1 [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-white/20"
                headerClassName="border-b border-indigo-500/20 bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 text-white [&_p]:!text-white/90"
                icon={<Receipt className="h-5 w-5 text-white" />}
                title={invoice ? (invoice.invoice_number || invoice.draft_reference) : 'Sales Invoice Details'}
                subtitle={
                    invoice
                        ? `${isPosted ? 'Posted Invoice' : 'Draft Invoice'} · ${new Date(invoice.invoice_date).toLocaleString()} · ${invoice.shop?.name ?? 'Main Shop'}`
                        : undefined
                }
                headerActions={
                    invoice && (
                        <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                            <Badge className="border-white/30 bg-white/15 text-white capitalize">{invoice.document_status.replace(/_/g, ' ')}</Badge>
                            {isPosted && (
                                <Badge className="border-white/30 bg-white/15 text-white capitalize">
                                    {String(invoice.payment_status || 'paid').replace(/_/g, ' ')}
                                </Badge>
                            )}
                            {invoice.return_status && invoice.return_status !== 'none' && (
                                <Badge className="border-amber-300/60 bg-amber-400/25 text-white capitalize">
                                    {String(invoice.return_status).replace(/_/g, ' ')}
                                </Badge>
                            )}
                        </div>
                    )
                }
                footer={
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            {isEditableDraft && (
                                <>
                                    <Button type="button" size="sm" variant="outline" onClick={handleValidate} disabled={busy}>
                                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Validate Draft
                                    </Button>
                                    <Button type="button" size="sm" variant="outline" asChild>
                                        <a href={`/grocery/pos?draft_invoice_id=${invoice.id}`}>
                                            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit in POS
                                        </a>
                                    </Button>
                                    <Button type="button" size="sm" variant="destructive" onClick={() => setShowCancelBox((v) => !v)} disabled={busy}>
                                        <XCircle className="mr-1.5 h-3.5 w-3.5" /> Cancel Draft
                                    </Button>
                                </>
                            )}
                            {isPosted && isRegistered && Number(invoice.due_amount || 0) > 0 && (
                                <Button type="button" size="sm" variant="outline" asChild>
                                    <a href={`/grocery/customer-collections/create?customer_id=${invoice.customer_id}`}>
                                        <Wallet className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Collect Due
                                    </a>
                                </Button>
                            )}
                            {isPosted && invoice.return_status !== 'fully_returned' && (
                                <Button type="button" size="sm" variant="outline" asChild>
                                    <a href={`/grocery/sales-returns/create?sale_invoice_id=${invoice.id}`}>
                                        <RotateCcw className="mr-1.5 h-3.5 w-3.5 text-amber-600" /> Return Items
                                    </a>
                                </Button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {invoice && (
                                <Button type="button" size="sm" variant="outline" onClick={() => setPrintDialogOpen(true)}>
                                    <Printer className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> Print / PDF
                                </Button>
                            )}
                            {invoice && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                        onPreview({
                                            draft_reference: invoice.draft_reference,
                                            invoice_number: invoice.invoice_number,
                                            document_status: invoice.document_status,
                                            invoice_date: invoice.invoice_date,
                                            pricing_mode: invoice.pricing_mode,
                                            shop_name: invoice.shop?.name,
                                            cashier_name: invoice.cashier?.name,
                                            customer_name: invoice.customer_snapshot_json?.name || 'Walk-in Customer',
                                            customer_phone: invoice.customer_snapshot_json?.primary_phone,
                                            gross_subtotal: invoice.gross_subtotal,
                                            product_discount_total: invoice.product_discount_total,
                                            invoice_discount_amount: invoice.invoice_discount_amount,
                                            net_sales_excluding_tax: invoice.net_sales_excluding_tax,
                                            included_tax_total: invoice.included_tax_total,
                                            additional_tax_total: invoice.additional_tax_total,
                                            total_tax: invoice.total_tax,
                                            final_total: invoice.final_total,
                                            lines: invoice.lines ?? [],
                                        })
                                    }
                                    className="bg-indigo-600 text-white hover:bg-indigo-700"
                                >
                                    <Printer className="mr-1.5 h-3.5 w-3.5" /> Preview / Print
                                </Button>
                            )}
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                Close
                            </Button>
                        </div>
                    </div>
                }
            >
                {loading && <div className="py-10 text-center text-sm text-muted-foreground">Loading sales invoice...</div>}

                {actionError && (
                    <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                        {actionError}
                    </div>
                )}

                {showCancelBox && isEditableDraft && (
                    <form onSubmit={handleCancel} className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
                        <Input
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Enter cancellation reason (required)..."
                            minLength={3}
                            required
                            className="h-8 text-xs"
                        />
                        <Button type="submit" size="sm" variant="destructive" disabled={busy}>
                            Confirm Cancel
                        </Button>
                    </form>
                )}

                {!loading && invoice && (
                    <div className="space-y-4 text-xs">
                        {/* Horizontally-scrollable 7 Organized Tabs */}
                        <div className="flex gap-1.5 overflow-x-auto border-b pb-2.5">
                            {[
                                { id: 'overview', label: 'Overview', icon: Receipt },
                                { id: 'products', label: `Products (${invoice.lines?.length ?? 0})`, icon: Package },
                                { id: 'payments', label: `Payments (${invoice.sale_payments?.length ?? 0})`, icon: CreditCard },
                                { id: 'settlement', label: 'Customer Settlement', icon: ShieldCheck },
                                { id: 'inventory', label: `Inventory (${invoice.stock_allocations?.length ?? 0})`, icon: ArrowRightLeft },
                                { id: 'returns', label: `Returns (${invoice.sales_returns?.length ?? 0})`, icon: RotateCcw },
                                { id: 'history', label: 'Activity History', icon: History },
                            ].map((t) => {
                                const Icon = t.icon;
                                return (
                                    <Button
                                        key={t.id}
                                        type="button"
                                        size="sm"
                                        variant={tab === t.id ? 'default' : 'outline'}
                                        onClick={() => setTab(t.id as any)}
                                        className="h-7 shrink-0 gap-1 px-2.5 text-xs"
                                    >
                                        <Icon className="h-3 w-3" /> {t.label}
                                    </Button>
                                );
                            })}
                        </div>

                        {tab === 'overview' && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                    <MetricCard
                                        title={isPosted ? 'Final Invoice Total' : 'Draft Total'}
                                        value={formatBdt(invoice.final_total)}
                                        subtitle={`Gross: ${formatBdt(invoice.gross_subtotal)}`}
                                        icon={Coins}
                                        color="indigo"
                                        variant="compact"
                                        className="min-h-[84px] p-3"
                                        index={0}
                                    />
                                    <MetricCard
                                        title="Allocated Payment"
                                        value={formatBdt(invoice.paid_amount)}
                                        subtitle={isPosted ? `Status: ${String(invoice.payment_status).replace(/_/g, ' ')}` : 'Advisory draft'}
                                        icon={Wallet}
                                        color="emerald"
                                        variant="compact"
                                        className="min-h-[84px] p-3"
                                        index={1}
                                    />
                                    <MetricCard
                                        title="Invoice Outstanding"
                                        value={formatBdt(invoice.due_amount)}
                                        subtitle={invoice.due_date ? `Due: ${String(invoice.due_date).slice(0, 10)}` : 'No remaining due'}
                                        icon={Receipt}
                                        color="rose"
                                        variant="compact"
                                        className="min-h-[84px] p-3"
                                        index={2}
                                    />
                                    <MetricCard
                                        title="Discounts & Tax"
                                        value={`-${formatBdt(totalDiscounts)}`}
                                        subtitle={`Tax: ${formatBdt(invoice.total_tax)} · Ret: ${formatBdt(invoice.returned_total_amount)}`}
                                        icon={Receipt}
                                        color="violet"
                                        variant="compact"
                                        className="min-h-[84px] p-3"
                                        index={3}
                                    />
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    {/* Invoice Information Snapshot */}
                                    <div className="rounded-xl border bg-card p-3.5 space-y-1.5">
                                        <div className="font-semibold text-sm">Invoice Information</div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Invoice Number:</span><strong className="font-mono">{invoice.invoice_number || 'Pending Posting'}</strong></div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Draft Reference:</span><span className="font-mono">{invoice.draft_reference}</span></div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Invoice Date:</span><span>{new Date(invoice.invoice_date).toLocaleString()}</span></div>
                                        {invoice.posted_at && <div className="flex justify-between"><span className="text-muted-foreground">Posted At:</span><span>{new Date(invoice.posted_at).toLocaleString()}</span></div>}
                                        <div className="flex justify-between"><span className="text-muted-foreground">Shop / Warehouse:</span><span>{invoice.shop?.name ?? '—'} / {invoice.warehouse?.name ?? '—'}</span></div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Cashier:</span><span>{invoice.cashier?.name ?? '—'}</span></div>
                                        <div className="flex justify-between"><span className="text-muted-foreground">Pricing Mode:</span><span className="capitalize">{invoice.pricing_mode}</span></div>
                                    </div>

                                    {/* Customer Information */}
                                    <div className="rounded-xl border bg-card p-3.5 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="font-semibold text-sm flex items-center gap-1.5">
                                                <User className="h-4 w-4 text-indigo-600" />
                                                {invoice.customer_snapshot_json?.name || 'Walk-in Customer'}
                                            </span>
                                            <Badge variant="outline">{invoice.customer_snapshot_json?.customer_code || 'WALK-IN'}</Badge>
                                        </div>
                                        <div className="text-muted-foreground">
                                            Phone: {invoice.customer_snapshot_json?.primary_phone || 'Not provided'}
                                            {customerFinancial?.group_name ? ` · Group: ${customerFinancial.group_name}` : ''}
                                        </div>
                                        {isRegistered && (
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => { setCustomerHistoryTab('ledger'); setCustomerHistoryOpen(true); }}>
                                                    <BookOpen className="mr-1 h-3 w-3" /> Customer Ledger
                                                </Button>
                                                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => { setCustomerHistoryTab('obligations'); setCustomerHistoryOpen(true); }}>
                                                    Obligations
                                                </Button>
                                                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => { setCustomerHistoryTab('collections'); setCustomerHistoryOpen(true); }}>
                                                    Collections
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {tab === 'products' && (
                            <div className="space-y-4">
                                <div className="max-h-72 overflow-y-auto rounded-xl border">
                                    <table className="w-full text-left">
                                        <thead className="sticky top-0 border-b bg-muted/90">
                                            <tr>
                                                <th className="px-3 py-2">Product</th>
                                                <th className="px-3 py-2 text-right">Qty</th>
                                                <th className="px-3 py-2 text-right">Unit Price</th>
                                                <th className="px-3 py-2 text-right">Discounts</th>
                                                <th className="px-3 py-2 text-right">Tax</th>
                                                <th className="px-3 py-2 text-right">Final Line</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {(invoice.lines ?? []).map((l: any) => (
                                                <tr key={l.id}>
                                                    <td className="px-3 py-2">
                                                        <div className="font-semibold">{l.product_name_snapshot}</div>
                                                        <div className="text-[10px] text-muted-foreground">{l.sku_snapshot} · {l.pricing_tier}</div>
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono">{Number(l.quantity)} {l.unit_name_snapshot}</td>
                                                    <td className="px-3 py-2 text-right font-mono">{formatBdt(l.unit_price)}</td>
                                                    <td className="px-3 py-2 text-right font-mono text-emerald-700">
                                                        -{formatBdt(Number(l.line_discount_amount) + Number(l.allocated_invoice_discount))}
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono">
                                                        {formatBdt(Number(l.included_tax_amount) + Number(l.additional_tax_amount))}
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold">{formatBdt(l.final_payable_amount)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Discounts & Tax Breakdown Sub-section */}
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="rounded-xl border p-3 space-y-1">
                                        <div className="font-semibold">Discount Breakdown</div>
                                        <div className="flex justify-between"><span>Product Discounts:</span><strong className="font-mono">-{formatBdt(invoice.product_discount_total)}</strong></div>
                                        <div className="flex justify-between"><span>Additional Invoice Discount:</span><strong className="font-mono">-{formatBdt(invoice.invoice_discount_amount)}</strong></div>
                                        <div className="flex justify-between border-t pt-1 font-semibold"><span>Discounted Subtotal:</span><span className="font-mono">{formatBdt(invoice.discounted_subtotal)}</span></div>
                                    </div>
                                    <div className="rounded-xl border p-3 space-y-1">
                                        <div className="font-semibold">Tax &amp; VAT Breakdown</div>
                                        <div className="flex justify-between"><span>Net Sales (Excl. Tax):</span><strong className="font-mono">{formatBdt(invoice.net_sales_excluding_tax)}</strong></div>
                                        <div className="flex justify-between"><span>Included VAT (Inside Price):</span><strong className="font-mono">{formatBdt(invoice.included_tax_total)}</strong></div>
                                        <div className="flex justify-between"><span>Additional VAT / Tax:</span><strong className="font-mono">+{formatBdt(invoice.additional_tax_total)}</strong></div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {tab === 'payments' && (
                            <div className="space-y-3">
                                {(invoice.sale_payments ?? []).length === 0 ? (
                                    <div className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
                                        No cash or electronic payments posted for this invoice.
                                    </div>
                                ) : (
                                    (invoice.sale_payments ?? []).map((p: any) => (
                                        <div key={p.id} className="rounded-xl border p-3 space-y-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="font-mono font-bold">{p.payment_reference}</span>
                                                <Badge variant="outline" className="capitalize">{p.posting_status}</Badge>
                                            </div>
                                            <div className="grid grid-cols-3 gap-2 text-[11px]">
                                                <div>Net Retained: <strong>{formatBdt(p.net_total_retained)}</strong></div>
                                                <div>Cash Change: <strong>{formatBdt(p.cash_change_amount)}</strong></div>
                                                <div>Allocated to Invoice: <strong>{formatBdt(p.allocated_to_invoice_amount)}</strong></div>
                                            </div>
                                            <div className="divide-y rounded-lg border">
                                                {(p.tenders ?? []).map((t: any) => (
                                                    <div key={t.id} className="flex items-center justify-between px-2.5 py-1.5">
                                                        <span>{t.method_name_snapshot} ({t.account_name_snapshot}){t.external_reference ? ` · ${t.external_reference}` : ''}</span>
                                                        <span className="font-mono font-semibold">{formatBdt(t.net_retained_amount)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {tab === 'settlement' && (
                            <div className="space-y-3">
                                {invoice.settlement_snapshot ? (
                                    <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5 space-y-2">
                                        <div className="font-semibold">Historical Posting Settlement Snapshot</div>
                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px]">
                                            <div>Invoice Total: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.invoice_amount)}</strong></div>
                                            <div>Prev Due Before: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.previous_gross_outstanding)}</strong></div>
                                            <div>Advance Before: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.available_advance_before)}</strong></div>
                                            <div>Money Retained: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.net_money_retained)}</strong></div>
                                            <div>Adv to Invoice: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.advance_applied_to_invoice)}</strong></div>
                                            <div>Adv to Prev Due: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.advance_applied_to_previous)}</strong></div>
                                            <div>Prev Due Collected: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.payment_allocated_to_previous)}</strong></div>
                                            <div>New Advance Created: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.new_advance_created)}</strong></div>
                                            <div>New Invoice Due: <strong className="font-mono text-rose-600">{formatBdt(invoice.settlement_snapshot.new_invoice_outstanding)}</strong></div>
                                            <div>Gross Due After: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.final_gross_outstanding)}</strong></div>
                                            <div>Advance After: <strong className="font-mono">{formatBdt(invoice.settlement_snapshot.remaining_advance_after)}</strong></div>
                                            <div>Credit Due Date: <strong>{invoice.settlement_snapshot.credit_due_date ? String(invoice.settlement_snapshot.credit_due_date).slice(0, 10) : '—'}</strong></div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rounded-xl border border-dashed p-5 text-center text-muted-foreground">No settlement snapshot recorded.</div>
                                )}

                                {customerFinancial && isRegistered && (
                                    <div className="rounded-xl border p-3.5 space-y-2">
                                        <div className="font-semibold">Current Live Customer Account Balance</div>
                                        <div className="grid grid-cols-3 gap-2">
                                            <div>Current Gross Due: <strong className="font-mono text-rose-600">{formatBdt(customerFinancial.current_exposure)}</strong></div>
                                            <div>Available Advance: <strong className="font-mono text-emerald-600">{formatBdt(customerFinancial.available_advance)}</strong></div>
                                            <div>Available Credit Limit: <strong className="font-mono text-indigo-600">{formatBdt(customerFinancial.available_unused_limit)}</strong></div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {tab === 'inventory' && (
                            <div className="space-y-3">
                                <div className="rounded-xl border p-3 space-y-2">
                                    <div className="font-semibold">Stock Movements &amp; Batch Allocations</div>
                                    {(invoice.stock_allocations ?? []).length === 0 ? (
                                        <div className="text-muted-foreground">No stock deductions posted.</div>
                                    ) : (
                                        (invoice.stock_allocations ?? []).map((sa: any) => (
                                            <div key={sa.id} className="flex items-center justify-between border-b pb-1.5 last:border-0">
                                                <span>{sa.variant?.name} · {sa.warehouse?.name} (Mov #{sa.stock_movement_id})</span>
                                                <span className="font-mono">{Number(sa.base_quantity_deducted)} base</span>
                                            </div>
                                        ))
                                    )}
                                </div>

                                {canViewCost && (
                                    <div className="rounded-xl border p-3 space-y-2">
                                        <div className="font-semibold">Authorized Acquisition Cost Allocation (COGS: {formatBdt(invoice.total_cogs)})</div>
                                        {(invoice.cost_allocations ?? []).map((ca: any) => (
                                            <div key={ca.id} className="flex items-center justify-between border-b pb-1.5 last:border-0">
                                                <span className="capitalize">{String(ca.valuation_method).replace(/_/g, ' ')} · Unit Cost: {formatBdt(ca.unit_cost)}</span>
                                                <span className="font-mono font-semibold">COGS: {formatBdt(ca.allocated_cost)} · Profit: {formatBdt(ca.gross_profit)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {tab === 'returns' && (
                            <div className="space-y-2">
                                {(invoice.sales_returns ?? []).length === 0 ? (
                                    <div className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
                                        No sales returns recorded against this invoice.
                                    </div>
                                ) : (
                                    (invoice.sales_returns ?? []).map((sr: any) => (
                                        <div key={sr.id} className="rounded-xl border p-3 space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono font-bold">{sr.return_number || sr.draft_reference}</span>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="capitalize">{sr.document_status}</Badge>
                                                    <span className="font-mono font-bold">{formatBdt(sr.total_return_entitlement)}</span>
                                                </div>
                                            </div>
                                            <div className="text-[11px] text-muted-foreground">
                                                Due Adj: {formatBdt(sr.due_reduction_amount)} · Cash Refund: {formatBdt(sr.cash_refund_amount)} · Adv Restored: {formatBdt(sr.advance_restored_amount)}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {tab === 'history' && (
                            <div className="space-y-1.5">
                                <div className="mb-2 text-[11px] text-muted-foreground">Internal Document Version: <span className="font-mono font-semibold">v{invoice.version}</span></div>
                                {(invoice.audit_logs ?? []).map((log: any) => (
                                    <div key={log.id} className="flex items-center justify-between rounded-lg border px-3 py-2">
                                        <span className="font-semibold capitalize">{String(log.event).replace(/_/g, ' ')}</span>
                                        <span className="text-muted-foreground">{log.actor?.name ?? 'System'} · {new Date(log.created_at).toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </FinancialWorkspaceDialog>

            {isRegistered && invoice?.customer_id && (
                <POSCustomerFinancialModal
                    open={customerHistoryOpen}
                    onOpenChange={setCustomerHistoryOpen}
                    customerId={String(invoice.customer_id)}
                    initialTab={customerHistoryTab}
                />
            )}
            <DocumentPrintDialog
                open={printDialogOpen}
                onOpenChange={setPrintDialogOpen}
                documentType="sales_invoice"
                documentId={invoice?.id ?? null}
                isReprint={isPosted}
            />
        </>
    );
}
