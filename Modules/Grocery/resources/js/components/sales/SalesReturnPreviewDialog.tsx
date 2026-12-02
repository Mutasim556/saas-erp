import { Printer } from 'lucide-react';
import { useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Button } from '@/components/ui/button';
import { formatBdt } from '../pos/PosTypes';

interface SalesReturnPreviewDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    salesReturn: any;
}

export function SalesReturnPreviewDialog({ open, onOpenChange, salesReturn }: SalesReturnPreviewDialogProps) {
    const [paperSize, setPaperSize] = useState<'a4' | '80mm' | '58mm'>('80mm');
    const [lang, setLang] = useState<'en' | 'bn' | 'bilingual'>('bilingual');

    if (!salesReturn) return null;

    const widthClass = paperSize === 'a4' ? 'max-w-[740px]' : paperSize === '80mm' ? 'max-w-[340px]' : 'max-w-[260px]';
    const snap = salesReturn.return_snapshot_json ?? {};

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            maxWidthClassName="sm:w-[92vw] sm:max-w-[860px]"
            icon={<Printer className="h-5 w-5 text-indigo-600" />}
            title="Sales Return & Refund Receipt Preview"
            subtitle={salesReturn.return_number || salesReturn.draft_reference}
            footer={
                <div className="flex w-full items-center justify-between">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                    <Button type="button" onClick={() => window.print()} className="bg-indigo-600 text-white hover:bg-indigo-700">
                        <Printer className="mr-1.5 h-4 w-4" />
                        Print Return Receipt
                    </Button>
                </div>
            }
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <div className="flex gap-1.5">
                        {(['a4', '80mm', '58mm'] as const).map((s) => (
                            <Button key={s} type="button" size="sm" variant={paperSize === s ? 'default' : 'outline'} onClick={() => setPaperSize(s)}>
                                {s.toUpperCase()}
                            </Button>
                        ))}
                    </div>
                    <div className="flex gap-1.5">
                        {(['en', 'bn', 'bilingual'] as const).map((l) => (
                            <Button key={l} type="button" size="sm" variant={lang === l ? 'default' : 'outline'} onClick={() => setLang(l)}>
                                {l === 'en' ? 'English' : l === 'bn' ? 'বাংলা' : 'Bilingual'}
                            </Button>
                        ))}
                    </div>
                </div>

                <div className={`mx-auto rounded-xl border bg-white p-4 text-xs text-slate-900 shadow-sm ${widthClass}`}>
                    <div className="border-b pb-2 text-center">
                        <div className="text-sm font-bold">{snap.shop_name || 'Grocery POS'}</div>
                        <div className="font-semibold">
                            {lang === 'bn' ? 'বিক্রয় ফেরত রসিদ' : lang === 'en' ? 'SALES RETURN RECEIPT' : 'SALES RETURN RECEIPT · বিক্রয় ফেরত রসিদ'}
                        </div>
                        <div className="font-mono text-[11px]">Return: {salesReturn.return_number || salesReturn.draft_reference}</div>
                        <div className="font-mono text-[11px]">Orig. Invoice: {snap.invoice_number || salesReturn.sale_invoice?.invoice_number}</div>
                    </div>

                    <div className="my-2 space-y-0.5 text-[11px]">
                        <div>Customer: <strong>{snap.customer_name || salesReturn.customer?.name}</strong></div>
                        <div>Date: {String(salesReturn.return_date).slice(0, 10)}</div>
                    </div>

                    <div className="border-y py-2 space-y-1">
                        {(salesReturn.lines ?? []).map((l: any) => (
                            <div key={l.id} className="flex justify-between gap-2 text-[11px]">
                                <span className="truncate">
                                    {l.line_snapshot_json?.product_name} × {Number(l.return_quantity).toFixed(2)}
                                </span>
                                <span className="font-mono font-semibold">{formatBdt(l.net_return_entitlement)}</span>
                            </div>
                        ))}
                    </div>

                    <div className="mt-2 space-y-0.5 text-[11px]">
                        <div className="flex justify-between font-bold text-xs">
                            <span>{lang === 'bn' ? 'মোট ফেরত প্রাপ্য' : 'Total Return Entitlement'}</span>
                            <span className="font-mono">{formatBdt(salesReturn.total_return_entitlement)}</span>
                        </div>
                        {Number(salesReturn.due_reduction_amount) > 0 && (
                            <div className="flex justify-between"><span>Due Reduction</span><span className="font-mono">{formatBdt(salesReturn.due_reduction_amount)}</span></div>
                        )}
                        {Number(salesReturn.cash_refund_amount) > 0 && (
                            <div className="flex justify-between"><span>Cash Refund</span><span className="font-mono">{formatBdt(salesReturn.cash_refund_amount)}</span></div>
                        )}
                        {Number(salesReturn.electronic_refund_amount) > 0 && (
                            <div className="flex justify-between"><span>Electronic Refund</span><span className="font-mono">{formatBdt(salesReturn.electronic_refund_amount)}</span></div>
                        )}
                        {Number(salesReturn.advance_restored_amount) > 0 && (
                            <div className="flex justify-between"><span>Advance Restored</span><span className="font-mono">{formatBdt(salesReturn.advance_restored_amount)}</span></div>
                        )}
                        {Number(salesReturn.new_advance_created_amount) > 0 && (
                            <div className="flex justify-between"><span>New Advance Credit</span><span className="font-mono">{formatBdt(salesReturn.new_advance_created_amount)}</span></div>
                        )}
                        {Number(salesReturn.exchange_credit_applied_amount) > 0 && (
                            <div className="flex justify-between"><span>Exchange Credit Applied</span><span className="font-mono">{formatBdt(salesReturn.exchange_credit_applied_amount)}</span></div>
                        )}
                    </div>
                </div>
            </div>
        </FinancialWorkspaceDialog>
    );
}
