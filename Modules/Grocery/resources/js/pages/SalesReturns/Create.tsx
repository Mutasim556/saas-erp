import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import { AlertTriangle, ArrowLeft, CheckCircle2, Coins, Printer, RefreshCw, RotateCcw, Save, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MetricCard } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { formatBdt } from '../../components/pos/PosTypes';
import { SalesReturnPreviewDialog } from '../../components/sales/SalesReturnPreviewDialog';

interface CreateProps {
    initialInvoiceContext: any;
    paymentMethods: any[];
    receivingAccounts: any[];
    warehouses: { id: number; name: string; shop_id: number | null }[];
    defaultWarehouseId: number | null;
    exchangeCatalog: any[];
    can: {
        post_without_physical: boolean;
        cross_shop: boolean;
        view_cost: boolean;
    };
}

interface LineEditState {
    sale_invoice_line_id: number;
    return_quantity: string;
    condition_type: string;
}

export default function SalesReturnsCreate({
    initialInvoiceContext,
    paymentMethods,
    receivingAccounts,
    warehouses,
    defaultWarehouseId,
    exchangeCatalog,
    can,
}: CreateProps) {
    const [invoiceSearch, setInvoiceSearch] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [searching, setSearching] = useState(false);

    const [context, setContext] = useState<any>(initialInvoiceContext);
    const [warehouseId, setWarehouseId] = useState<string>(defaultWarehouseId ? String(defaultWarehouseId) : '');
    const [reasonCode, setReasonCode] = useState('customer_changed_mind');
    const [reasonNotes, setReasonNotes] = useState('');
    const [withoutPhysical, setWithoutPhysical] = useState(false);
    const [lineEdits, setLineEdits] = useState<Record<number, LineEditState>>({});
    const [preview, setPreview] = useState<any>(null);

    // Refund / Settlement State
    const [refundMode, setRefundMode] = useState<'auto' | 'cash' | 'electronic' | 'new_advance' | 'exchange'>('auto');
    const [refundMethodId, setRefundMethodId] = useState<string>(paymentMethods[0]?.id ? String(paymentMethods[0].id) : '');
    const [refundAccountId, setRefundAccountId] = useState<string>(receivingAccounts[0]?.id ? String(receivingAccounts[0].id) : '');
    const [refundExtRef, setRefundExtRef] = useState('');
    const [refundConfirmed, setRefundConfirmed] = useState(true);

    // Exchange Item Selection
    const [exchangeVariantId, setExchangeVariantId] = useState<string>(exchangeCatalog[0]?.id ? String(exchangeCatalog[0].id) : '');
    const [exchangeQty, setExchangeQty] = useState('1');

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [postedReturn, setPostedReturn] = useState<any>(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [idempotencyKey, setIdempotencyKey] = useState(() => `sr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`);

    const initLinesFromContext = (ctx: any) => {
        if (!ctx?.lines) return;
        const next: Record<number, LineEditState> = {};
        for (const l of ctx.lines) {
            next[l.id] = {
                sale_invoice_line_id: l.id,
                return_quantity: '0',
                condition_type: 'saleable',
            };
        }
        setLineEdits(next);
        setPreview(null);
    };

    useEffect(() => {
        if (initialInvoiceContext) {
            initLinesFromContext(initialInvoiceContext);
        }
    }, []);

    const handleSearchInvoices = async () => {
        setSearching(true);
        try {
            const res = await axios.get('/grocery/sales-returns/invoices/search', { params: { search: invoiceSearch, per_page: 10 } });
            setSearchResults(res.data?.data ?? []);
        } finally {
            setSearching(false);
        }
    };

    const selectInvoice = async (invoiceId: number) => {
        setError(null);
        const res = await axios.get(`/grocery/sales-returns/invoices/${invoiceId}/context`);
        setContext(res.data);
        initLinesFromContext(res.data);
        setSearchResults([]);
    };

    const activeLinesPayload = useMemo(
        () =>
            Object.values(lineEdits)
                .filter((l) => Number(l.return_quantity || 0) > 0)
                .map((l) => ({
                    sale_invoice_line_id: l.sale_invoice_line_id,
                    return_quantity: Number(l.return_quantity),
                    condition_type: withoutPhysical ? 'no_physical_return' : l.condition_type,
                })),
        [lineEdits, withoutPhysical],
    );

    useEffect(() => {
        if (!context?.invoice?.id || activeLinesPayload.length === 0) {
            setPreview(null);
            return;
        }
        const t = window.setTimeout(() => {
            axios
                .post('/grocery/sales-returns/preview', {
                    sale_invoice_id: context.invoice.id,
                    is_without_physical_return: withoutPhysical,
                    lines: activeLinesPayload,
                })
                .then((res) => {
                    setPreview(res.data);
                    setError(null);
                })
                .catch((err: any) => {
                    setError(err?.response?.data?.message || 'Invalid return quantity.');
                });
        }, 140);
        return () => window.clearTimeout(t);
    }, [context?.invoice?.id, activeLinesPayload, withoutPhysical]);

    const entitlement = Number(preview?.totals?.total_return_entitlement || 0);
    const origDue = Number(context?.invoice_obligation_remaining || 0);
    const dueReductionEst = Math.min(entitlement, origDue);
    const remainingRefundableEst = Math.max(0, entitlement - dueReductionEst);

    const buildSettlementPayload = () => {
        if (refundMode === 'auto' || remainingRefundableEst <= 0) return {};
        if (refundMode === 'new_advance') {
            return { new_advance_amount: remainingRefundableEst };
        }
        return {
            refunds: [
                {
                    payment_method_id: Number(refundMethodId),
                    financial_account_id: Number(refundAccountId),
                    amount: remainingRefundableEst,
                    external_reference: refundExtRef || null,
                    is_confirmed: refundMode === 'cash' ? true : refundConfirmed,
                },
            ],
        };
    };

    const handlePost = async (asDraft = false) => {
        if (!context?.invoice?.id || activeLinesPayload.length === 0) return;
        setSubmitting(true);
        setError(null);
        try {
            if (asDraft) {
                const res = await axios.post('/grocery/sales-returns/draft', {
                    sale_invoice_id: context.invoice.id,
                    receiving_warehouse_id: warehouseId ? Number(warehouseId) : null,
                    reason_code: reasonCode,
                    reason_notes: reasonNotes || null,
                    is_without_physical_return: withoutPhysical,
                    lines: activeLinesPayload,
                });
                setPostedReturn(res.data.sales_return);
                setPreviewOpen(true);
            } else if (refundMode === 'exchange') {
                const res = await axios.post('/grocery/sales-returns/exchange', {
                    return: {
                        sale_invoice_id: context.invoice.id,
                        idempotency_key: idempotencyKey,
                        reason_code: 'product_exchange',
                        lines: activeLinesPayload,
                    },
                    replacement: {
                        items: [
                            {
                                draft_line_id: 'exch-1',
                                variant_id: Number(exchangeVariantId),
                                quantity: Number(exchangeQty || 1),
                            },
                        ],
                        tenders: [],
                    },
                });
                setPostedReturn(res.data.sales_return);
                setPreviewOpen(true);
            } else {
                const res = await axios.post('/grocery/sales-returns', {
                    idempotency_key: idempotencyKey,
                    sale_invoice_id: context.invoice.id,
                    receiving_warehouse_id: warehouseId ? Number(warehouseId) : null,
                    reason_code: reasonCode,
                    reason_notes: reasonNotes || null,
                    is_without_physical_return: withoutPhysical,
                    lines: activeLinesPayload,
                    settlement: buildSettlementPayload(),
                });
                setPostedReturn(res.data.sales_return);
                setPreviewOpen(true);
                await selectInvoice(context.invoice.id);
                setIdempotencyKey(`sr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`);
            }
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to process sales return.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Sales Returns', href: '/grocery/sales-returns' },
                { title: 'New Return', href: '/grocery/sales-returns/create' },
            ]}
        >
            <Head title="New Sales Return" />

            <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
                {/* Compact Header */}
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b bg-card px-4 py-2.5">
                    <div className="flex items-center gap-2">
                        <Button asChild size="sm" variant="outline">
                            <Link href="/grocery/sales-returns">
                                <ArrowLeft className="mr-1 h-3.5 w-3.5" />
                                Returns List
                            </Link>
                        </Button>
                        <h1 className="text-base font-bold">Sales Return & Exchange Workspace</h1>
                    </div>
                    {context?.invoice && (
                        <Badge className="bg-indigo-600 text-white font-mono">
                            Orig. Invoice: {context.invoice.invoice_number} · {context.invoice.customer?.name}
                        </Badge>
                    )}
                </div>

                {/* Main Scrollable Content */}
                <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
                    {/* Left: Invoice Search & Return Line Editor */}
                    <div className="erp-scroll-region space-y-4 p-4 text-xs lg:col-span-8 lg:min-h-0 lg:overflow-y-auto lg:border-r">
                        {error && (
                            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Original Invoice Search */}
                        <div className="rounded-xl border bg-card p-3 space-y-2">
                            <div className="font-semibold">1. Search Original Posted Invoice</div>
                            <div className="flex gap-2">
                                <Input
                                    value={invoiceSearch}
                                    onChange={(e) => setInvoiceSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSearchInvoices()}
                                    placeholder="Invoice #, Barcode, Customer Name/Phone, SKU, Payment Ref..."
                                    className="h-9 text-xs"
                                />
                                <Button type="button" onClick={handleSearchInvoices} disabled={searching}>
                                    <Search className="mr-1.5 h-3.5 w-3.5" />
                                    {searching ? 'Searching...' : 'Find Invoice'}
                                </Button>
                            </div>
                            {searchResults.length > 0 && (
                                <div className="max-h-40 divide-y overflow-y-auto rounded-lg border">
                                    {searchResults.map((inv) => (
                                        <button
                                            key={inv.id}
                                            type="button"
                                            onClick={() => selectInvoice(inv.id)}
                                            className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted"
                                        >
                                            <span>
                                                <strong className="font-mono">{inv.invoice_number}</strong> · {inv.customer?.name} ({inv.customer?.primary_phone || 'Walk-in'})
                                            </span>
                                            <span className="font-mono font-bold">{formatBdt(inv.final_total)}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Return Lines Table */}
                        {context?.lines && (
                            <div className="rounded-xl border bg-card overflow-hidden">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3 py-2">
                                    <span className="font-semibold">2. Select Quantities & Physical Condition</span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-[11px]"
                                        onClick={() => {
                                            const next = { ...lineEdits };
                                            for (const l of context.lines) {
                                                next[l.id] = {
                                                    sale_invoice_line_id: l.id,
                                                    return_quantity: String(Number(l.remaining_returnable_quantity)),
                                                    condition_type: next[l.id]?.condition_type ?? 'saleable',
                                                };
                                            }
                                            setLineEdits(next);
                                        }}
                                    >
                                        Return All Eligible
                                    </Button>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b bg-muted/20">
                                            <tr>
                                                <th className="px-3 py-2">Product</th>
                                                <th className="px-3 py-2 text-right">Sold</th>
                                                <th className="px-3 py-2 text-right">Remaining</th>
                                                <th className="px-3 py-2 text-right">Orig. Price</th>
                                                <th className="px-3 py-2 text-right">Return Qty</th>
                                                <th className="px-3 py-2">Condition</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {context.lines.map((l: any) => {
                                                const edit = lineEdits[l.id] ?? { sale_invoice_line_id: l.id, return_quantity: '0', condition_type: 'saleable' };
                                                return (
                                                    <tr key={l.id}>
                                                        <td className="px-3 py-2">
                                                            <div className="font-medium">{l.product_name_snapshot}</div>
                                                            <div className="text-[10px] text-muted-foreground">{l.unit_name_snapshot} · Disc: {formatBdt(Number(l.line_discount_amount) + Number(l.allocated_invoice_discount))}</div>
                                                        </td>
                                                        <td className="px-3 py-2 text-right font-mono">{Number(l.sold_quantity).toFixed(2)}</td>
                                                        <td className="px-3 py-2 text-right font-mono font-bold text-indigo-700 dark:text-indigo-300">
                                                            {Number(l.remaining_returnable_quantity).toFixed(2)}
                                                        </td>
                                                        <td className="px-3 py-2 text-right font-mono">{formatBdt(l.unit_price)}</td>
                                                        <td className="px-3 py-2 text-right">
                                                            <Input
                                                                type="number"
                                                                step="0.001"
                                                                min="0"
                                                                max={Number(l.remaining_returnable_quantity)}
                                                                disabled={Number(l.remaining_returnable_quantity) <= 0}
                                                                value={edit.return_quantity}
                                                                onChange={(e) =>
                                                                    setLineEdits((prev) => ({
                                                                        ...prev,
                                                                        [l.id]: { ...edit, return_quantity: e.target.value },
                                                                    }))
                                                                }
                                                                className="ml-auto h-8 w-24 text-right font-mono"
                                                            />
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            <select
                                                                disabled={withoutPhysical}
                                                                value={withoutPhysical ? 'no_physical_return' : edit.condition_type}
                                                                onChange={(e) =>
                                                                    setLineEdits((prev) => ({
                                                                        ...prev,
                                                                        [l.id]: { ...edit, condition_type: e.target.value },
                                                                    }))
                                                                }
                                                                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                                                            >
                                                                <option value="saleable">Saleable (Restore Stock)</option>
                                                                <option value="damaged">Damaged (Restricted)</option>
                                                                <option value="expired">Expired (Restricted)</option>
                                                                <option value="quarantined">Quarantined</option>
                                                                <option value="inspection_required">Inspection Required</option>
                                                            </select>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* Previous Return History */}
                        {context?.previous_returns && context.previous_returns.length > 0 && (
                            <div className="rounded-xl border bg-card p-3 space-y-2">
                                <div className="font-semibold">Previous Returns on {context.invoice.invoice_number}</div>
                                <div className="divide-y rounded-lg border">
                                    {context.previous_returns.map((pr: any) => (
                                        <div key={pr.id} className="flex items-center justify-between px-3 py-2">
                                            <span>
                                                <strong className="font-mono">{pr.return_number || pr.draft_reference}</strong> · {String(pr.return_date).slice(0, 10)}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline" className="capitalize">{pr.document_status}</Badge>
                                                <span className="font-mono font-bold">{formatBdt(pr.total_return_entitlement)}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right: Reason, Warehouse, Settlement / Exchange & Entitlement Summary */}
                    <div className="erp-scroll-region space-y-3 bg-muted/15 p-4 text-xs lg:col-span-4 lg:min-h-0 lg:overflow-y-auto">
                        <MetricCard
                            title="Return Entitlement"
                            value={formatBdt(entitlement)}
                            subtitle="From original posted snapshots"
                            icon={Coins}
                            color="indigo"
                            variant="compact"
                            className="min-h-[84px] p-3"
                        />

                        <div className="rounded-xl border bg-card p-3 space-y-2.5">
                            <div className="font-semibold">3. Warehouse & Reason</div>
                            <div className="space-y-1">
                                <label className="text-[11px] text-muted-foreground">Receiving Warehouse</label>
                                <select
                                    value={warehouseId}
                                    onChange={(e) => setWarehouseId(e.target.value)}
                                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                >
                                    {warehouses.map((w) => (
                                        <option key={w.id} value={w.id}>{w.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[11px] text-muted-foreground">Return Reason</label>
                                <select
                                    value={reasonCode}
                                    onChange={(e) => setReasonCode(e.target.value)}
                                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                >
                                    <option value="customer_changed_mind">Customer Changed Mind</option>
                                    <option value="damaged_product">Damaged Product</option>
                                    <option value="expired_product">Expired Product</option>
                                    <option value="wrong_product">Wrong Product</option>
                                    <option value="quality_issue">Quality Issue</option>
                                    <option value="incorrect_quantity">Incorrect Quantity</option>
                                    <option value="pricing_complaint">Pricing Complaint</option>
                                    <option value="product_exchange">Product Exchange</option>
                                </select>
                            </div>
                            {can.post_without_physical && (
                                <label className="flex items-center gap-2 text-[11px]">
                                    <input type="checkbox" checked={withoutPhysical} onChange={(e) => setWithoutPhysical(e.target.checked)} />
                                    <span>Refund without physical return (Authorized)</span>
                                </label>
                            )}
                            <Input
                                value={reasonNotes}
                                onChange={(e) => setReasonNotes(e.target.value)}
                                placeholder="Reason notes / inspection details..."
                                className="h-8 text-xs"
                            />
                        </div>

                        <div className="rounded-xl border bg-card p-3 space-y-2.5">
                            <div className="font-semibold">4. Settlement, Refund & Exchange</div>
                            <div className="flex justify-between text-[11px]">
                                <span>Invoice Due Reduction (Due-First):</span>
                                <strong className="font-mono text-rose-700">{formatBdt(dueReductionEst)}</strong>
                            </div>
                            <div className="flex justify-between text-[11px]">
                                <span>Remaining Refundable Credit:</span>
                                <strong className="font-mono text-emerald-700">{formatBdt(remainingRefundableEst)}</strong>
                            </div>

                            <select
                                value={refundMode}
                                onChange={(e) => setRefundMode(e.target.value as any)}
                                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="auto">Auto (Due-First → Advance Restore → Cash)</option>
                                <option value="cash">Cash Refund</option>
                                <option value="electronic">Electronic Refund (bKash/Nagad/Bank)</option>
                                <option value="new_advance">Keep as Customer Advance (Registered)</option>
                                <option value="exchange">Product Exchange (Replacement Sale)</option>
                            </select>

                            {(refundMode === 'cash' || refundMode === 'electronic') && (
                                <div className="space-y-2 border-t pt-2">
                                    <select
                                        value={refundMethodId}
                                        onChange={(e) => setRefundMethodId(e.target.value)}
                                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                    >
                                        {paymentMethods.map((m) => (
                                            <option key={m.id} value={m.id}>{m.name}</option>
                                        ))}
                                    </select>
                                    <select
                                        value={refundAccountId}
                                        onChange={(e) => setRefundAccountId(e.target.value)}
                                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                    >
                                        {receivingAccounts.map((a) => (
                                            <option key={a.id} value={a.id}>{a.name}</option>
                                        ))}
                                    </select>
                                    {refundMode === 'electronic' && (
                                        <>
                                            <Input
                                                value={refundExtRef}
                                                onChange={(e) => setRefundExtRef(e.target.value)}
                                                placeholder="Electronic Refund Ref *"
                                                className="h-8 font-mono text-xs"
                                            />
                                            <label className="flex items-center gap-2 text-[11px]">
                                                <input type="checkbox" checked={refundConfirmed} onChange={(e) => setRefundConfirmed(e.target.checked)} />
                                                <span>Refund Confirmed</span>
                                            </label>
                                        </>
                                    )}
                                </div>
                            )}

                            {refundMode === 'exchange' && (
                                <div className="space-y-2 border-t pt-2">
                                    <label className="text-[11px] font-medium">Replacement Product</label>
                                    <select
                                        value={exchangeVariantId}
                                        onChange={(e) => setExchangeVariantId(e.target.value)}
                                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                    >
                                        {exchangeCatalog.map((item) => (
                                            <option key={item.id} value={item.id}>
                                                {item.name} ({formatBdt(item.resolved_price ?? 0)})
                                            </option>
                                        ))}
                                    </select>
                                    <Input
                                        type="number"
                                        min="1"
                                        value={exchangeQty}
                                        onChange={(e) => setExchangeQty(e.target.value)}
                                        className="h-8 font-mono text-xs"
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Permanent Action Footer */}
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t bg-card px-4 py-2.5">
                    <Button asChild type="button" variant="outline" disabled={submitting}>
                        <Link href="/grocery/sales-returns">Cancel</Link>
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                        {postedReturn && (
                            <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
                                <Printer className="mr-1.5 h-4 w-4" />
                                Preview Receipt
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            disabled={submitting || activeLinesPayload.length === 0}
                            onClick={() => handlePost(true)}
                        >
                            <Save className="mr-1.5 h-4 w-4" />
                            Save Draft
                        </Button>
                        <Button
                            type="button"
                            disabled={submitting || activeLinesPayload.length === 0 || !preview}
                            onClick={() => handlePost(false)}
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                            <CheckCircle2 className="mr-1.5 h-4 w-4" />
                            {submitting ? 'Posting...' : refundMode === 'exchange' ? 'Post Exchange' : `Post Return (${formatBdt(entitlement)})`}
                        </Button>
                    </div>
                </div>
            </div>

            <SalesReturnPreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} salesReturn={postedReturn} />
        </AppLayout>
    );
}
