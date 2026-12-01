import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Download, Printer } from 'lucide-react';

export interface ReceiptData {
    id: number;
    reference_number: string;
    collection_type: string;
    collection_date: string;
    status: string;
    is_draft: boolean;
    is_cancelled: boolean;
    is_reversed: boolean;
    reversal_reason?: string | null;
    reversed_at?: string | null;
    posted_at?: string | null;
    collected_by: string;
    notes?: string | null;
    is_advance_application_only: boolean;
    business: {
        name: string;
        address?: string;
        phone?: string;
        email?: string;
        logo_url?: string | null;
        shop_name?: string;
    };
    customer: {
        id: number;
        customer_code: string;
        name: string;
        name_bn?: string | null;
        phone?: string | null;
        group_name?: string | null;
    };
    tenders: {
        id: number;
        payment_method: string;
        financial_account: string;
        amount: string;
        reference?: string | null;
    }[];
    allocations: {
        id: number;
        obligation_id: number;
        reference_number: string;
        due_date?: string | null;
        original_amount: string;
        previous_outstanding?: string | null;
        allocated_amount: string;
        remaining_outstanding?: string | null;
    }[];
    summary: {
        previous_gross_receivables?: string | null;
        total_tender_amount: string;
        applied_advance_amount: string;
        allocated_due_amount: string;
        excess_to_advance_amount: string;
        remaining_gross_receivables?: string | null;
        previous_available_advances?: string | null;
        remaining_available_advances?: string | null;
        current_gross_receivables: string;
        amount_in_words: string;
    };
}

interface CollectionReceiptPreviewProps {
    receipt: ReceiptData;
    onBack?: () => void;
    backLabel?: string;
}

const fmt = (val: string | number | null | undefined) => {
    if (val === null || val === undefined) return '—';
    return Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export function CollectionReceiptPreview({ receipt, onBack, backLabel = 'Back' }: CollectionReceiptPreviewProps) {
    const [format, setFormat] = useState<'a4' | '80mm' | '58mm'>('a4');
    const [language, setLanguage] = useState<'en' | 'bn' | 'bilingual'>('en');
    const [copy, setCopy] = useState<'customer' | 'office' | 'both'>('customer');
    const [showLogo, setShowLogo] = useState(true);
    const [showAllocations, setShowAllocations] = useState(true);
    const [showSignature, setShowSignature] = useState(true);
    const [showContact, setShowContact] = useState(true);

    const copies = copy === 'both' ? ['Customer Copy', 'Office Copy'] : [copy === 'office' ? 'Office Copy' : 'Customer Copy'];
    const titleEn = 'CUSTOMER PAYMENT RECEIPT';
    const titleBn = 'বাকি আদায়ের রসিদ';
    const receiptTitle = language === 'bn' ? titleBn : language === 'bilingual' ? `${titleEn} / ${titleBn}` : titleEn;

    const pdfUrl = `/grocery/customer-collections/${receipt.id}/pdf?format=${format}&language=${language}&copy=${copy}`;
    const widthClass = format === '58mm' ? 'max-w-[230px] text-[10px]' : format === '80mm' ? 'max-w-[310px] text-[11px]' : 'max-w-[780px] text-xs';

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border bg-muted/30 p-3">
                <div className="flex flex-wrap items-end gap-3">
                    {onBack && (
                        <Button type="button" variant="outline" size="sm" onClick={onBack}>
                            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                            {backLabel}
                        </Button>
                    )}
                    <div>
                        <Label className="text-[11px]">Paper Format</Label>
                        <Select value={format} onValueChange={(v) => setFormat(v as 'a4' | '80mm' | '58mm')}>
                            <SelectTrigger className="mt-1 h-8 w-32 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="a4">A4 Document</SelectItem>
                                <SelectItem value="80mm">80mm Thermal</SelectItem>
                                <SelectItem value="58mm">58mm Thermal</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-[11px]">Language</Label>
                        <Select value={language} onValueChange={(v) => setLanguage(v as 'en' | 'bn' | 'bilingual')}>
                            <SelectTrigger className="mt-1 h-8 w-28 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="en">English</SelectItem>
                                <SelectItem value="bn">Bangla</SelectItem>
                                <SelectItem value="bilingual">Bilingual</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-[11px]">Copy</Label>
                        <Select value={copy} onValueChange={(v) => setCopy(v as 'customer' | 'office' | 'both')}>
                            <SelectTrigger className="mt-1 h-8 w-32 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="customer">Customer Copy</SelectItem>
                                <SelectItem value="office">Office Copy</SelectItem>
                                <SelectItem value="both">Both Copies</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} />
                        Logo
                    </label>
                    <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={showAllocations} onChange={(e) => setShowAllocations(e.target.checked)} />
                        Allocations
                    </label>
                    <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={showSignature} onChange={(e) => setShowSignature(e.target.checked)} />
                        Signature
                    </label>
                    <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={showContact} onChange={(e) => setShowContact(e.target.checked)} />
                        Contact
                    </label>
                    <Button type="button" variant="outline" size="sm" onClick={() => window.open(pdfUrl, '_blank')}>
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                        Download PDF
                    </Button>
                    <Button type="button" size="sm" onClick={() => window.print()}>
                        <Printer className="mr-1.5 h-3.5 w-3.5" />
                        Print
                    </Button>
                </div>
            </div>

            <div className="flex justify-center overflow-x-auto rounded-lg border bg-slate-100 p-4 dark:bg-slate-900/50">
                <div
                    id="collection-receipt-print-area"
                    className={`w-full rounded bg-white p-5 text-slate-900 shadow-sm ${widthClass}`}
                >
                    {copies.map((copyLabel, idx) => (
                        <div key={copyLabel} className={`relative ${idx > 0 ? 'mt-6 border-t-2 border-dashed border-slate-300 pt-6' : ''}`}>
                            {(receipt.is_draft || receipt.is_reversed || receipt.is_cancelled) && (
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                    <span className=" -rotate-12 text-4xl font-black tracking-widest text-rose-600/20 uppercase">
                                        {receipt.is_draft ? 'DRAFT' : receipt.is_reversed ? 'REVERSED' : 'CANCELLED'}
                                    </span>
                                </div>
                            )}

                            <div className="border-b border-slate-200 pb-3 text-center">
                                {showLogo && receipt.business.logo_url && (
                                    <img src={receipt.business.logo_url} alt={receipt.business.name} className="mx-auto mb-1.5 h-10 object-contain" />
                                )}
                                <div className="text-base font-bold">{receipt.business.name}</div>
                                {receipt.business.shop_name && <div className="text-[11px] text-slate-600">{receipt.business.shop_name}</div>}
                                {showContact && receipt.business.address && <div className="text-[10px] text-slate-500">{receipt.business.address}</div>}
                                {showContact && receipt.business.phone && <div className="text-[10px] text-slate-500">Tel: {receipt.business.phone}</div>}
                                <div className="mt-2 font-bold tracking-wide uppercase">{receiptTitle}</div>
                                <div className="mt-1 inline-block rounded border border-slate-400 px-2 py-0.5 text-[10px] font-medium uppercase">
                                    {copyLabel} • {receipt.status}
                                </div>
                            </div>

                            <div className={`mt-3 grid gap-2 ${format === 'a4' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                <div className="space-y-0.5">
                                    <div><span className="font-semibold">Receipt:</span> <span className="font-mono">{receipt.reference_number}</span></div>
                                    <div><span className="font-semibold">Date:</span> {receipt.collection_date}</div>
                                    <div><span className="font-semibold">Collected By:</span> {receipt.collected_by}</div>
                                </div>
                                <div className={`space-y-0.5 ${format === 'a4' ? 'text-right' : ''}`}>
                                    <div><span className="font-semibold">Customer:</span> {receipt.customer.name}</div>
                                    {receipt.customer.name_bn && language !== 'en' && <div>{receipt.customer.name_bn}</div>}
                                    <div className="font-mono text-[10px] text-slate-600">Code: {receipt.customer.customer_code}</div>
                                    {receipt.customer.group_name && <div className="text-[10px] text-slate-600">Group: {receipt.customer.group_name}</div>}
                                </div>
                            </div>

                            {receipt.is_advance_application_only && (
                                <div className="mt-2 rounded border border-amber-400 bg-amber-50 p-1.5 text-center font-semibold text-amber-900">
                                    ADVANCE APPLICATION — NO NEW MONEY RECEIVED
                                </div>
                            )}

                            {receipt.tenders.length > 0 && (
                                <table className="mt-3 w-full border-collapse border border-slate-200">
                                    <thead>
                                        <tr className="bg-slate-50">
                                            <th className="border border-slate-200 px-2 py-1 text-left">Method</th>
                                            {format === 'a4' && <th className="border border-slate-200 px-2 py-1 text-left">Account / Ref</th>}
                                            <th className="border border-slate-200 px-2 py-1 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {receipt.tenders.map((t) => (
                                            <tr key={t.id}>
                                                <td className="border border-slate-200 px-2 py-1">{t.payment_method}</td>
                                                {format === 'a4' && (
                                                    <td className="border border-slate-200 px-2 py-1">
                                                        {t.financial_account}{t.reference ? ` (${t.reference})` : ''}
                                                    </td>
                                                )}
                                                <td className="border border-slate-200 px-2 py-1 text-right font-mono">{fmt(t.amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {showAllocations && receipt.allocations.length > 0 && (
                                <table className="mt-3 w-full border-collapse border border-slate-200">
                                    <thead>
                                        <tr className="bg-slate-50">
                                            <th className="border border-slate-200 px-2 py-1 text-left">Invoice / Ref</th>
                                            {format === 'a4' && <th className="border border-slate-200 px-2 py-1 text-right">Prev Due</th>}
                                            <th className="border border-slate-200 px-2 py-1 text-right">Allocated</th>
                                            <th className="border border-slate-200 px-2 py-1 text-right">Remaining</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {receipt.allocations.map((a) => (
                                            <tr key={a.id}>
                                                <td className="border border-slate-200 px-2 py-1 font-mono">{a.reference_number}</td>
                                                {format === 'a4' && <td className="border border-slate-200 px-2 py-1 text-right font-mono">{fmt(a.previous_outstanding)}</td>}
                                                <td className="border border-slate-200 px-2 py-1 text-right font-mono">{fmt(a.allocated_amount)}</td>
                                                <td className="border border-slate-200 px-2 py-1 text-right font-mono">{fmt(a.remaining_outstanding)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            <table className="mt-3 w-full border-collapse border border-slate-200">
                                <tbody>
                                    {receipt.summary.previous_gross_receivables !== null && receipt.summary.previous_gross_receivables !== undefined && (
                                        <tr>
                                            <td className="border border-slate-200 px-2 py-1">Previous Gross Receivables</td>
                                            <td className="border border-slate-200 px-2 py-1 text-right font-mono">BDT {fmt(receipt.summary.previous_gross_receivables)}</td>
                                        </tr>
                                    )}
                                    <tr className="font-bold">
                                        <td className="border border-slate-200 px-2 py-1">Total Received (Actual Money)</td>
                                        <td className="border border-slate-200 px-2 py-1 text-right font-mono">BDT {fmt(receipt.summary.total_tender_amount)}</td>
                                    </tr>
                                    {Number(receipt.summary.applied_advance_amount) > 0 && (
                                        <tr>
                                            <td className="border border-slate-200 px-2 py-1">Existing Advance Applied</td>
                                            <td className="border border-slate-200 px-2 py-1 text-right font-mono">BDT {fmt(receipt.summary.applied_advance_amount)}</td>
                                        </tr>
                                    )}
                                    <tr>
                                        <td className="border border-slate-200 px-2 py-1">Allocated to Dues</td>
                                        <td className="border border-slate-200 px-2 py-1 text-right font-mono">BDT {fmt(receipt.summary.allocated_due_amount)}</td>
                                    </tr>
                                    {Number(receipt.summary.excess_to_advance_amount) > 0 && (
                                        <tr>
                                            <td className="border border-slate-200 px-2 py-1">New Advance Created</td>
                                            <td className="border border-slate-200 px-2 py-1 text-right font-mono">BDT {fmt(receipt.summary.excess_to_advance_amount)}</td>
                                        </tr>
                                    )}
                                    {receipt.summary.remaining_gross_receivables !== null && receipt.summary.remaining_gross_receivables !== undefined && (
                                        <tr className="font-bold">
                                            <td className="border border-slate-200 px-2 py-1">Remaining Gross Receivables (At Posting)</td>
                                            <td className="border border-slate-200 px-2 py-1 text-right font-mono">BDT {fmt(receipt.summary.remaining_gross_receivables)}</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>

                            <div className="mt-2 text-[10px] text-slate-600">
                                <span className="font-semibold">Amount in Words:</span> {receipt.summary.amount_in_words}
                            </div>

                            {showSignature && format === 'a4' && (
                                <div className="mt-6 grid grid-cols-2 gap-8 pt-4 text-center text-[10px] text-slate-600">
                                    <div className="border-t border-slate-300 pt-1">Customer Signature</div>
                                    <div className="border-t border-slate-300 pt-1">Authorized Signature ({receipt.collected_by})</div>
                                </div>
                            )}

                            <div className="mt-4 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-500">
                                Thank you for your payment. Computer-generated receipt — {receipt.business.name}.
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
