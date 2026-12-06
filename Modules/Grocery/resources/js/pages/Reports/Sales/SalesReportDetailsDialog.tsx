import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileDown, Printer, Receipt } from 'lucide-react';
import { useState } from 'react';
import { InvoiceDetailsPayload } from './types';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    invoice: InvoiceDetailsPayload | null;
    loading: boolean;
    canViewCost: boolean;
}

const fmtBdt = (n: number | undefined | null) =>
    `৳${Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function SalesReportDetailsDialog({ open, onOpenChange, invoice, loading, canViewCost }: Props) {
    const [tab, setTab] = useState<'overview' | 'products' | 'payments'>('products');
    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={invoice ? `Invoice ${invoice.invoice_number}` : 'Sales Invoice Details'}
            description={invoice ? `${invoice.customer_name} • ${invoice.posted_at}` : 'Loading invoice details...'}
            icon={<Receipt className="h-5 w-5" />}
            footer={
                <div className="flex w-full items-center justify-between gap-2">
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                    {invoice && (
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.open(`/grocery/reports/sales/preview?search=${encodeURIComponent(invoice.invoice_number)}`, '_blank')}
                            >
                                <Printer className="mr-1.5 h-4 w-4" />
                                Print
                            </Button>
                            <Button
                                size="sm"
                                onClick={() => window.open(`/grocery/reports/sales/export?format=pdf&search=${encodeURIComponent(invoice.invoice_number)}`, '_blank')}
                            >
                                <FileDown className="mr-1.5 h-4 w-4" />
                                Download PDF
                            </Button>
                        </div>
                    )}
                </div>
            }
        >
            {loading || !invoice ? (
                <div className="py-12 text-center text-sm text-muted-foreground">Loading invoice details...</div>
            ) : (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Original Total</div>
                            <div className="mt-1 text-base font-bold tabular-nums">{fmtBdt(invoice.grand_total)}</div>
                        </div>
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Discount</div>
                            <div className="mt-1 text-base font-bold tabular-nums text-amber-600">{fmtBdt(invoice.discount_total)}</div>
                        </div>
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Confirmed Paid</div>
                            <div className="mt-1 text-base font-bold tabular-nums text-emerald-600">{fmtBdt(invoice.paid_total)}</div>
                        </div>
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Outstanding Due</div>
                            <div className="mt-1 text-base font-bold tabular-nums text-rose-600">{fmtBdt(invoice.due_total)}</div>
                        </div>
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Status</div>
                            <div className="mt-1 flex gap-1.5">
                                <Badge variant="secondary">{invoice.status}</Badge>
                                <Badge variant="outline">{invoice.payment_status}</Badge>
                            </div>
                        </div>
                    </div>

                    <div>
                        <div className="flex gap-1.5 border-b pb-2">
                            <Button size="sm" variant={tab === 'overview' ? 'default' : 'outline'} onClick={() => setTab('overview')}>Overview</Button>
                            <Button size="sm" variant={tab === 'products' ? 'default' : 'outline'} onClick={() => setTab('products')}>Products ({invoice.lines.length})</Button>
                            <Button size="sm" variant={tab === 'payments' ? 'default' : 'outline'} onClick={() => setTab('payments')}>Payments ({invoice.payments.length})</Button>
                        </div>

                        {tab === 'overview' && (
                            <div className="mt-3 rounded-lg border p-4 text-sm">
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    <div><span className="text-muted-foreground">Shop:</span> <span className="font-medium">{invoice.shop_name}</span></div>
                                    <div><span className="text-muted-foreground">Cashier:</span> <span className="font-medium">{invoice.cashier_name}</span></div>
                                    <div><span className="text-muted-foreground">Sales Type:</span> <span className="font-medium capitalize">{invoice.sale_type}</span></div>
                                </div>
                            </div>
                        )}

                        {tab === 'products' && (
                            <div className="mt-3 overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Product</th>
                                            <th className="px-3 py-2 text-right">Qty</th>
                                            <th className="px-3 py-2 text-right">Unit Price</th>
                                            <th className="px-3 py-2 text-right">Discount</th>
                                            <th className="px-3 py-2 text-right">Net Total</th>
                                            {canViewCost && <th className="px-3 py-2 text-right">COGS</th>}
                                            {canViewCost && <th className="px-3 py-2 text-right">Profit</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoice.lines.map((line) => (
                                            <tr key={line.id} className="border-t">
                                                <td className="px-3 py-2">
                                                    <div className="font-medium">{line.product_name}</div>
                                                    {line.sku && <div className="text-xs text-muted-foreground">{line.sku}</div>}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums">{line.quantity}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(line.unit_price)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(line.discount_amount)}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(line.line_total)}</td>
                                                {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(line.total_cost)}</td>}
                                                {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(line.gross_profit)}</td>}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {tab === 'payments' && (
                            <div className="mt-3 overflow-x-auto rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs">
                                        <tr>
                                            <th className="px-3 py-2 text-left">Method</th>
                                            <th className="px-3 py-2 text-left">Paid At</th>
                                            <th className="px-3 py-2 text-right">Tendered</th>
                                            <th className="px-3 py-2 text-right">Change</th>
                                            <th className="px-3 py-2 text-right">Retained</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoice.payments.map((p) => (
                                            <tr key={p.id} className="border-t">
                                                <td className="px-3 py-2 font-medium">{p.method}</td>
                                                <td className="px-3 py-2 text-muted-foreground">{p.paid_at}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.tendered_amount)}</td>
                                                <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(p.change_amount)}</td>
                                                <td className="px-3 py-2 text-right font-medium tabular-nums text-emerald-600">{fmtBdt(p.retained_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </FinancialWorkspaceDialog>
    );
}
