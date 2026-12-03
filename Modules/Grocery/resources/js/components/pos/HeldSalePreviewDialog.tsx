import axios from 'axios';
import { Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface HeldSalePreviewDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    heldSaleId: number | null;
}

export default function HeldSalePreviewDialog({ open, onOpenChange, heldSaleId }: HeldSalePreviewDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [doc, setDoc] = useState<any>(null);
    const [paperSize, setPaperSize] = useState<'a4' | '80mm' | '58mm'>('a4');

    const fetchDoc = useCallback(async () => {
        if (!open || !heldSaleId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`/grocery/pos/held-sales/${heldSaleId}/printable`);
            setDoc(res.data.document);
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Unable to load held sale preview.');
        } finally {
            setLoading(false);
        }
    }, [open, heldSaleId]);

    useEffect(() => {
        if (open && heldSaleId) {
            setDoc(null);
            void fetchDoc();
        }
    }, [open, heldSaleId, fetchDoc]);

    const widthClass = paperSize === '58mm' ? 'max-w-[230px] text-[10px]' : paperSize === '80mm' ? 'max-w-[310px] text-[11px]' : 'max-w-[760px] text-xs';

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Held Sale Preview — ${doc?.reference_number || (heldSaleId ? `#${heldSaleId}` : '')}`}
            subtitle={doc ? `${doc.customer?.name} • ${doc.held_at}` : 'Loading printable held sale...'}
            icon={<Printer className="h-5 w-5" />}
            isLoading={loading && !doc}
            error={error}
            onRetry={fetchDoc}
            headerActions={
                doc && (
                    <div className="flex items-center gap-2">
                        <Select value={paperSize} onValueChange={(v) => setPaperSize(v as 'a4' | '80mm' | '58mm')}>
                            <SelectTrigger className="h-8 w-28 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="a4">A4</SelectItem>
                                <SelectItem value="80mm">80mm Thermal</SelectItem>
                                <SelectItem value="58mm">58mm Thermal</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button type="button" size="sm" onClick={() => window.print()}>
                            <Printer className="mr-1.5 h-3.5 w-3.5" />
                            Print
                        </Button>
                    </div>
                )
            }
            footer={
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Close
                </Button>
            }
        >
            {doc && (
                <div className="flex justify-center overflow-x-auto rounded-lg border bg-slate-100 p-4 dark:bg-slate-900/50">
                    <div id="collection-receipt-print-area" className={`relative w-full rounded bg-white p-5 text-slate-900 shadow-sm ${widthClass}`}>
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <span className="-rotate-12 text-center text-2xl font-black tracking-widest text-rose-600/20 uppercase">
                                {doc.watermark}
                            </span>
                        </div>

                        <div className="border-b border-slate-200 pb-3 text-center">
                            <div className="text-base font-bold">{doc.business?.name}</div>
                            {doc.business?.shop_name && <div className="text-[11px] text-slate-600">{doc.business.shop_name}</div>}
                            <div className="mt-1.5 font-bold uppercase">HELD SALE SUMMARY ({doc.status})</div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <div>
                                <div><span className="font-semibold">Hold Ref:</span> {doc.reference_number}</div>
                                <div><span className="font-semibold">Date:</span> {doc.held_at}</div>
                                <div><span className="font-semibold">Cashier:</span> {doc.cashier}</div>
                            </div>
                            <div className="text-right">
                                <div><span className="font-semibold">Customer:</span> {doc.customer?.name}</div>
                                {doc.customer?.phone && <div>{doc.customer.phone}</div>}
                            </div>
                        </div>

                        <table className="mt-3 w-full border-collapse border border-slate-200">
                            <thead>
                                <tr className="bg-slate-50">
                                    <th className="border border-slate-200 px-2 py-1 text-left">Item</th>
                                    <th className="border border-slate-200 px-2 py-1 text-right">Qty</th>
                                    <th className="border border-slate-200 px-2 py-1 text-right">Price</th>
                                    <th className="border border-slate-200 px-2 py-1 text-right">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(doc.items || []).map((it: any, idx: number) => {
                                    const qty = Number(it.quantity || 0);
                                    const price = Number(it.unit_price ?? it.resolved_price ?? 0);
                                    return (
                                        <tr key={idx}>
                                            <td className="border border-slate-200 px-2 py-1">{it.name || `Item #${it.variant_id || idx + 1}`}</td>
                                            <td className="border border-slate-200 px-2 py-1 text-right font-mono">{qty} {it.unit_short_name || ''}</td>
                                            <td className="border border-slate-200 px-2 py-1 text-right font-mono">{price.toFixed(2)}</td>
                                            <td className="border border-slate-200 px-2 py-1 text-right font-mono">{(qty * price).toFixed(2)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        <div className="mt-3 flex justify-between border-t border-slate-200 pt-2 font-bold">
                            <span>Estimated Draft Total</span>
                            <span className="font-mono">BDT {Number(doc.estimated_total || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                        </div>
                        {doc.hold_note && (
                            <div className="mt-2 text-[11px] text-slate-600">
                                <span className="font-semibold">Note:</span> {doc.hold_note}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </FinancialWorkspaceDialog>
    );
}
