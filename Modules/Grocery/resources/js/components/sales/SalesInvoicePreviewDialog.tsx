import { Printer, Receipt } from 'lucide-react';
import { useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface PreviewInvoiceLine {
    draft_line_id: string;
    product_name_snapshot: string;
    product_name_bn_snapshot?: string | null;
    variant_name_snapshot?: string | null;
    sku_snapshot?: string | null;
    quantity: string;
    unit_name_snapshot: string;
    unit_price: string;
    gross_line_amount: string;
    line_discount_amount: string;
    allocated_invoice_discount: string;
    net_sales_amount: string;
    included_tax_amount: string;
    additional_tax_amount: string;
    final_payable_amount: string;
}

export interface PreviewInvoiceData {
    draft_reference: string;
    invoice_number?: string | null;
    document_status: string;
    invoice_date: string;
    pricing_mode: string;
    business_name?: string;
    shop_name?: string | null;
    cashier_name?: string | null;
    customer_name: string;
    customer_phone?: string | null;
    gross_subtotal: string;
    product_discount_total: string;
    invoice_discount_amount: string;
    net_sales_excluding_tax: string;
    included_tax_total: string;
    additional_tax_total: string;
    total_tax: string;
    final_total: string;
    lines: PreviewInvoiceLine[];
}

interface SalesInvoicePreviewDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    invoice: PreviewInvoiceData | null;
}

export function SalesInvoicePreviewDialog({ open, onOpenChange, invoice }: SalesInvoicePreviewDialogProps) {
    const [format, setFormat] = useState<'a4' | '80mm' | '58mm'>('a4');
    const [lang, setLang] = useState<'en' | 'bn' | 'bilingual'>('bilingual');

    if (!invoice) return null;

    const isDraft = invoice.document_status !== 'posted';

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Invoice Preview — ${invoice.invoice_number || invoice.draft_reference}`}
            subtitle="Advisory preview from validated document snapshot. Production PDF & thermal printing completes in G065."
            footer={
                <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                        Format: {format.toUpperCase()} · Language: {lang.toUpperCase()}
                    </span>
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" disabled title="Production printing completes in G065">
                            <Printer className="mr-1.5 h-3.5 w-3.5" /> Print (G065)
                        </Button>
                        <Button type="button" onClick={() => onOpenChange(false)}>
                            Close
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 p-2.5">
                    <div className="flex items-center gap-1.5">
                        {(['a4', '80mm', '58mm'] as const).map((f) => (
                            <Button
                                key={f}
                                type="button"
                                size="sm"
                                variant={format === f ? 'default' : 'outline'}
                                onClick={() => setFormat(f)}
                                className="h-7 px-2.5 text-xs uppercase"
                            >
                                {f}
                            </Button>
                        ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                        {(['en', 'bn', 'bilingual'] as const).map((l) => (
                            <Button
                                key={l}
                                type="button"
                                size="sm"
                                variant={lang === l ? 'secondary' : 'outline'}
                                onClick={() => setLang(l)}
                                className="h-7 px-2.5 text-xs capitalize"
                            >
                                {l === 'en' ? 'English' : l === 'bn' ? 'বাংলা' : 'Bilingual'}
                            </Button>
                        ))}
                    </div>
                </div>

                <div className="flex justify-center bg-muted/30 p-4 rounded-xl">
                    <div
                        className={cn(
                            'relative w-full rounded-lg border bg-white p-5 text-slate-900 shadow-sm',
                            format === 'a4' && 'max-w-2xl text-xs',
                            format === '80mm' && 'max-w-[320px] font-mono text-[11px]',
                            format === '58mm' && 'max-w-[240px] font-mono text-[10px]',
                        )}
                    >
                        {isDraft && (
                            <div className="mb-3 rounded border border-amber-500/50 bg-amber-50 px-2.5 py-1 text-center text-[11px] font-bold tracking-wide text-amber-800">
                                DRAFT — NOT A VALID SALES INVOICE
                            </div>
                        )}

                        <div className="flex items-start justify-between gap-2 border-b pb-3">
                            <div>
                                <div className="flex items-center gap-1.5 font-bold text-sm">
                                    <Receipt className="h-4 w-4 text-emerald-600" />
                                    {invoice.business_name || 'Grocery Store'}
                                </div>
                                {invoice.shop_name && <div className="text-[11px] text-slate-600">{invoice.shop_name}</div>}
                                <div className="text-[11px] text-slate-500">
                                    {lang !== 'bn' ? 'Customer: ' : 'ক্রেতা: '}
                                    <span className="font-semibold text-slate-800">{invoice.customer_name}</span>
                                    {invoice.customer_phone ? ` (${invoice.customer_phone})` : ''}
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="font-bold">{invoice.invoice_number || invoice.draft_reference}</div>
                                <Badge variant="outline" className="text-[10px] uppercase border-slate-300 text-slate-700">
                                    {invoice.document_status.replace('_', ' ')}
                                </Badge>
                                <div className="mt-0.5 text-[10px] text-slate-500">{new Date(invoice.invoice_date).toLocaleString()}</div>
                            </div>
                        </div>

                        <div className="my-3 overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="border-b text-slate-500">
                                    <tr>
                                        <th className="py-1.5">{lang === 'bn' ? 'পণ্য' : 'Item'}</th>
                                        <th className="py-1.5 text-right">{lang === 'bn' ? 'পরিমাণ' : 'Qty'}</th>
                                        <th className="py-1.5 text-right">{lang === 'bn' ? 'দর' : 'Rate'}</th>
                                        <th className="py-1.5 text-right">{lang === 'bn' ? 'মোট' : 'Total'}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {invoice.lines.map((line) => (
                                        <tr key={line.draft_line_id}>
                                            <td className="py-1.5 pr-2">
                                                <div className="font-medium">
                                                    {lang === 'bn' && line.product_name_bn_snapshot
                                                        ? line.product_name_bn_snapshot
                                                        : line.product_name_snapshot}
                                                </div>
                                                {lang === 'bilingual' && line.product_name_bn_snapshot && (
                                                    <div className="text-[10px] text-slate-500">{line.product_name_bn_snapshot}</div>
                                                )}
                                                {(Number(line.line_discount_amount) > 0 || Number(line.allocated_invoice_discount) > 0) && (
                                                    <div className="text-[10px] text-violet-700">
                                                        Disc: -৳{(Number(line.line_discount_amount) + Number(line.allocated_invoice_discount)).toFixed(2)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-1.5 text-right tabular-nums">
                                                {Number(line.quantity)} {line.unit_name_snapshot}
                                            </td>
                                            <td className="py-1.5 text-right tabular-nums">৳{Number(line.unit_price).toLocaleString()}</td>
                                            <td className="py-1.5 text-right font-semibold tabular-nums">
                                                ৳{Number(line.final_payable_amount).toLocaleString()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="space-y-1 border-t pt-2.5 text-right">
                            <div className="flex justify-between text-slate-600">
                                <span>{lang === 'bn' ? 'মোট মূল্য (Gross)' : 'Gross Subtotal'}</span>
                                <span className="tabular-nums">৳{Number(invoice.gross_subtotal).toLocaleString()}</span>
                            </div>
                            {Number(invoice.product_discount_total) > 0 && (
                                <div className="flex justify-between text-violet-700">
                                    <span>{lang === 'bn' ? 'পণ্য ছাড়' : 'Product Discounts'}</span>
                                    <span className="tabular-nums">-৳{Number(invoice.product_discount_total).toLocaleString()}</span>
                                </div>
                            )}
                            {Number(invoice.invoice_discount_amount) > 0 && (
                                <div className="flex justify-between text-violet-700">
                                    <span>{lang === 'bn' ? 'ইনভয়েস ছাড়' : 'Invoice Discount'}</span>
                                    <span className="tabular-nums">-৳{Number(invoice.invoice_discount_amount).toLocaleString()}</span>
                                </div>
                            )}
                            {Number(invoice.included_tax_total) > 0 && (
                                <div className="flex justify-between text-slate-600">
                                    <span>{lang === 'bn' ? 'অন্তর্ভুক্ত ভ্যাট (Incl. VAT)' : 'Included VAT'}</span>
                                    <span className="tabular-nums">৳{Number(invoice.included_tax_total).toLocaleString()}</span>
                                </div>
                            )}
                            {Number(invoice.additional_tax_total) > 0 && (
                                <div className="flex justify-between text-slate-600">
                                    <span>{lang === 'bn' ? 'অতিরিক্ত ভ্যাট (Addl. VAT)' : 'Additional VAT'}</span>
                                    <span className="tabular-nums">+৳{Number(invoice.additional_tax_total).toLocaleString()}</span>
                                </div>
                            )}
                            <div className="flex justify-between border-t pt-1.5 text-sm font-bold text-slate-950">
                                <span>{lang === 'bn' ? 'সর্বমোট প্রদেয়' : 'Final Draft Total'}</span>
                                <span className="tabular-nums">৳{Number(invoice.final_total).toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </FinancialWorkspaceDialog>
    );
}
