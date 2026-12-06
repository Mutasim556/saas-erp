import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileDown, Printer, Truck } from 'lucide-react';
import { PurchaseDetailsPayload } from './types';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    purchase: PurchaseDetailsPayload | null;
    loading: boolean;
    canViewCost: boolean;
}

const fmtBdt = (n: number | null | undefined) =>
    n === null || n === undefined
        ? 'Restricted'
        : `৳${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function PurchaseReportDetailsDialog({ open, onOpenChange, purchase, loading, canViewCost }: Props) {
    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={purchase ? `Purchase ${purchase.invoice_number}` : 'Purchase Invoice Details'}
            description={purchase ? `${purchase.supplier_name} • ${purchase.invoice_date}` : 'Loading purchase details...'}
            icon={<Truck className="h-5 w-5" />}
            footer={
                <div className="flex w-full items-center justify-between gap-2">
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
                    {purchase && (
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.open(`/grocery/reports/purchases/preview?search=${encodeURIComponent(purchase.invoice_number)}`, '_blank')}
                            >
                                <Printer className="mr-1.5 h-4 w-4" />
                                Print
                            </Button>
                            <Button
                                size="sm"
                                onClick={() => window.open(`/grocery/reports/purchases/export?format=pdf&search=${encodeURIComponent(purchase.invoice_number)}`, '_blank')}
                            >
                                <FileDown className="mr-1.5 h-4 w-4" />
                                Download PDF
                            </Button>
                        </div>
                    )}
                </div>
            }
        >
            {loading || !purchase ? (
                <div className="py-12 text-center text-sm text-muted-foreground">Loading purchase details...</div>
            ) : (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Gross Merchandise</div>
                            <div className="mt-1 text-base font-bold tabular-nums">{fmtBdt(purchase.subtotal)}</div>
                        </div>
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Discount</div>
                            <div className="mt-1 text-base font-bold tabular-nums text-amber-600">{fmtBdt(purchase.discount_total)}</div>
                        </div>
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Landed Expenses</div>
                            <div className="mt-1 text-base font-bold tabular-nums text-violet-600">{fmtBdt(purchase.landed_expenses)}</div>
                        </div>
                        <div className="rounded-lg border p-3">
                            <div className="text-xs text-muted-foreground">Net Total</div>
                            <div className="mt-1 flex items-center justify-between">
                                <span className="text-base font-bold tabular-nums">{fmtBdt(purchase.total)}</span>
                                <Badge variant="secondary">{purchase.status}</Badge>
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs">
                                <tr>
                                    <th className="px-3 py-2 text-left">Product</th>
                                    <th className="px-3 py-2 text-right">Qty</th>
                                    <th className="px-3 py-2 text-right">Base Qty</th>
                                    {canViewCost && <th className="px-3 py-2 text-right">Unit Price</th>}
                                    {canViewCost && <th className="px-3 py-2 text-right">Line Total</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {purchase.items.map((item) => (
                                    <tr key={item.id} className="border-t">
                                        <td className="px-3 py-2">
                                            <div className="font-medium">{item.product_name}</div>
                                            {item.sku && <div className="text-xs text-muted-foreground">{item.sku}</div>}
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">{item.quantity}</td>
                                        <td className="px-3 py-2 text-right tabular-nums">{item.base_quantity}</td>
                                        {canViewCost && <td className="px-3 py-2 text-right tabular-nums">{fmtBdt(item.unit_purchase_price)}</td>}
                                        {canViewCost && <td className="px-3 py-2 text-right font-medium tabular-nums">{fmtBdt(item.gross_line_amount)}</td>}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </FinancialWorkspaceDialog>
    );
}
