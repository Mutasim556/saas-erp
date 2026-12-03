import axios from 'axios';
import JsBarcode from 'jsbarcode';
import { Download, Printer, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type PrintableDocumentType =
    | 'sales_invoice'
    | 'sales_payment'
    | 'sales_return'
    | 'sales_return_refund'
    | 'customer_collection'
    | 'held_sale'
    | 'test_print';

interface DocumentPrintDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    documentType: PrintableDocumentType;
    documentId?: number | null;
    initialPaperSize?: 'a4' | '80mm' | '58mm';
    initialLanguage?: 'en' | 'bn' | 'bilingual';
    isReprint?: boolean;
}

export function DocumentPrintDialog({
    open,
    onOpenChange,
    documentType,
    documentId = null,
    initialPaperSize,
    initialLanguage,
    isReprint = false,
}: DocumentPrintDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [doc, setDoc] = useState<any>(null);
    const [paperSize, setPaperSize] = useState<'a4' | '80mm' | '58mm'>(initialPaperSize ?? 'a4');
    const [language, setLanguage] = useState<'en' | 'bn' | 'bilingual'>(initialLanguage ?? 'bilingual');
    const [copyType, setCopyType] = useState<'customer' | 'office' | 'both'>('customer');
    const [zoom, setZoom] = useState<number>(100);
    const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
    const barcodeRef = useRef<SVGSVGElement | null>(null);

    const idSegment = documentId !== null && documentId !== undefined ? `/${documentId}` : '';

    const loadPreview = async (overrides?: { paper_size?: string; language?: string; copy_type?: string }) => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`/grocery/printing/${documentType}${idSegment}/preview`, {
                params: {
                    paper_size: overrides?.paper_size ?? paperSize,
                    language: overrides?.language ?? language,
                    copy_type: overrides?.copy_type ?? copyType,
                },
            });
            const payload = res.data.document;
            setDoc(payload);
            if (!overrides?.paper_size && !initialPaperSize && payload?.settings?.paper_size) {
                setPaperSize(payload.settings.paper_size);
            }
            if (!overrides?.language && !initialLanguage && payload?.settings?.language) {
                setLanguage(payload.settings.language);
            }
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Unable to load printable document.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            if (initialPaperSize) setPaperSize(initialPaperSize);
            if (initialLanguage) setLanguage(initialLanguage);
            void loadPreview({
                paper_size: initialPaperSize,
                language: initialLanguage,
            });
        }
    }, [open, documentType, documentId]);

    useEffect(() => {
        if (doc?.barcode_value && barcodeRef.current) {
            try {
                JsBarcode(barcodeRef.current, String(doc.barcode_value), {
                    format: 'CODE128',
                    width: paperSize === '58mm' ? 1.2 : 1.6,
                    height: paperSize === '58mm' ? 28 : 36,
                    displayValue: true,
                    fontSize: 10,
                    margin: 2,
                });
            } catch {
                // ignore invalid barcode chars
            }
        }
        if (doc?.qr_value && doc?.settings?.show_qr_code) {
            void QRCode.toDataURL(String(doc.qr_value), { width: 96, margin: 1 }).then(setQrDataUrl).catch(() => setQrDataUrl(null));
        } else {
            setQrDataUrl(null);
        }
    }, [doc, paperSize]);

    const handleDownloadPdf = () => {
        const params = new URLSearchParams({
            paper_size: paperSize,
            language,
            copy_type: copyType,
        });
        window.open(`/grocery/printing/${documentType}${idSegment}/pdf?${params.toString()}`, '_blank', 'noopener');
    };

    const handlePrint = async () => {
        if (doc) {
            try {
                await axios.post(`/grocery/printing/${documentType}${idSegment}/audit`, {
                    document_reference: doc.reference ?? 'DOC',
                    event_type: documentType === 'test_print' ? 'test_print' : isReprint ? 'reprint_requested' : 'print_requested',
                    paper_size: paperSize,
                    language,
                    copy_type: copyType,
                    copy_count: copyType === 'both' ? 2 : 1,
                });
            } catch {
                // Do not block browser print dialog if audit log fails
            }
        }
        window.print();
    };

    const s = doc?.settings ?? {};
    const isThermal = paperSize !== 'a4';
    const widthStyle =
        paperSize === 'a4'
            ? { width: '210mm', minHeight: '297mm' }
            : paperSize === '80mm'
              ? { width: `${s.thermal_80_width_mm ?? 72}mm` }
              : { width: `${s.thermal_58_width_mm ?? 48}mm` };

    const copies = copyType === 'both' ? ['customer', 'office'] : [copyType];

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            isLoading={loading}
            error={error}
            onRetry={() => loadPreview()}
            maxWidthClassName="sm:w-[95vw] sm:max-w-[1220px] [&>button:last-child]:rounded-md [&>button:last-child]:p-1 [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-white/20 print:hidden"
            headerClassName="border-b border-indigo-500/20 bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 text-white [&_p]:!text-white/90 print:hidden"
            icon={<Printer className="h-5 w-5 text-white" />}
            title={doc ? `Print Preview · ${doc.reference}` : 'Document Print Preview'}
            subtitle={doc ? `${doc.title_en} · ${paperSize.toUpperCase()} · ${language.toUpperCase()}` : undefined}
            footer={
                <div className="flex w-full flex-wrap items-center justify-between gap-2 print:hidden">
                    <div className="text-xs text-muted-foreground">
                        {doc?.is_draft ? 'Draft / Non-posting preview' : 'Immutable posted snapshot'}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
                            Close
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={handleDownloadPdf} disabled={!doc}>
                            <Download className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />
                            Download PDF
                        </Button>
                        <Button type="button" size="sm" onClick={handlePrint} disabled={!doc} className="bg-indigo-600 text-white hover:bg-indigo-700">
                            <Printer className="mr-1.5 h-3.5 w-3.5" />
                            Print
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
                {/* Left Control Panel */}
                <div className="space-y-4 rounded-xl border bg-card p-3.5 text-xs print:hidden">
                    <div>
                        <div className="mb-1.5 font-semibold">Paper Size</div>
                        <div className="grid grid-cols-3 gap-1.5">
                            {(['a4', '80mm', '58mm'] as const).map((sz) => (
                                <Button
                                    key={sz}
                                    type="button"
                                    size="sm"
                                    variant={paperSize === sz ? 'default' : 'outline'}
                                    onClick={() => setPaperSize(sz)}
                                    className="h-8 text-xs uppercase"
                                >
                                    {sz}
                                </Button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <div className="mb-1.5 font-semibold">Language</div>
                        <div className="grid grid-cols-3 gap-1.5">
                            {([
                                ['en', 'English'],
                                ['bn', 'বাংলা'],
                                ['bilingual', 'Both'],
                            ] as const).map(([lang, label]) => (
                                <Button
                                    key={lang}
                                    type="button"
                                    size="sm"
                                    variant={language === lang ? 'default' : 'outline'}
                                    onClick={() => setLanguage(lang)}
                                    className="h-8 text-xs"
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <div className="mb-1.5 font-semibold">Copy Type</div>
                        <div className="grid grid-cols-3 gap-1.5">
                            {([
                                ['customer', 'Customer'],
                                ['office', 'Office'],
                                ['both', 'Both'],
                            ] as const).map(([cp, label]) => (
                                <Button
                                    key={cp}
                                    type="button"
                                    size="sm"
                                    variant={copyType === cp ? 'default' : 'outline'}
                                    onClick={() => setCopyType(cp)}
                                    className="h-8 text-xs"
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <div className="mb-1.5 font-semibold">Preview Zoom ({zoom}%)</div>
                        <div className="flex items-center gap-1.5">
                            <Button type="button" size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(70, z - 15))}>
                                <ZoomOut className="h-3.5 w-3.5" />
                            </Button>
                            <Button type="button" size="sm" variant="outline" className="flex-1" onClick={() => setZoom(100)}>
                                100%
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(150, z + 15))}>
                                <ZoomIn className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>

                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="w-full"
                        onClick={() => {
                            setPaperSize(s.paper_size ?? 'a4');
                            setLanguage(s.language ?? 'bilingual');
                            setCopyType('customer');
                            setZoom(100);
                        }}
                    >
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        Reset to Defaults
                    </Button>
                </div>

                {/* Right Document Preview */}
                <div className="overflow-auto rounded-xl border bg-slate-200/70 p-4 dark:bg-slate-900/60 print:border-0 print:bg-white print:p-0">
                    {doc && (
                        <div
                            className="mx-auto space-y-6 origin-top transition-transform print:!transform-none"
                            style={{ transform: `scale(${zoom / 100})` }}
                        >
                            {copies.map((copy) => (
                                <div
                                    key={copy}
                                    style={widthStyle}
                                    className={cn(
                                        'relative mx-auto bg-white text-slate-900 shadow-md print:shadow-none',
                                        isThermal ? 'p-3 text-[10px]' : 'p-6 text-xs',
                                    )}
                                >
                                    {doc.watermark && (
                                        <div className="pointer-events-none mb-2 border border-rose-400 bg-rose-50 px-2 py-1 text-center text-[10px] font-bold tracking-wider text-rose-700">
                                            {doc.watermark}
                                        </div>
                                    )}

                                    <div
                                        className={cn('border-b pb-2 mb-3', isThermal ? 'text-center' : 'flex items-start justify-between gap-4')}
                                        style={{ borderColor: s.accent_color || '#4f46e5' }}
                                    >
                                        <div>
                                            <div className={cn('font-bold', isThermal ? 'text-sm' : 'text-base')}>
                                                {language === 'bn'
                                                    ? s.business_name_bn || s.business_name_en
                                                    : language === 'bilingual' && s.business_name_bn
                                                      ? `${s.business_name_en} · ${s.business_name_bn}`
                                                      : s.business_name_en}
                                            </div>
                                            {s.address_en && <div className="text-[10px] text-slate-600">{s.address_en}</div>}
                                            {s.phone && (
                                                <div className="text-[10px] text-slate-600">
                                                    Tel: {s.phone}
                                                    {s.tax_registration_no ? ` · BIN/VAT: ${s.tax_registration_no}` : ''}
                                                </div>
                                            )}
                                        </div>
                                        <div className={cn(isThermal ? 'mt-1.5' : 'text-right')}>
                                            <div className="font-bold uppercase" style={{ color: s.accent_color || '#4f46e5' }}>
                                                {language === 'bn'
                                                    ? doc.title_bn
                                                    : language === 'bilingual'
                                                      ? `${doc.title_en} / ${doc.title_bn}`
                                                      : doc.title_en}
                                            </div>
                                            <Badge variant="outline" className="mt-0.5 border-slate-300 text-[9px] text-slate-700 capitalize">
                                                {copy} Copy
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="mb-3 grid grid-cols-2 gap-2 text-[10px]">
                                        <div>
                                            <div>
                                                <span className="text-slate-500">Ref:</span> <strong className="font-mono">{doc.reference}</strong>
                                            </div>
                                            <div>
                                                <span className="text-slate-500">Date:</span> {doc.document_date}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div>
                                                <span className="text-slate-500">Customer:</span> <strong>{doc.customer?.name}</strong>
                                            </div>
                                            <div>
                                                <span className="text-slate-500">Cashier:</span> {doc.cashier_name}
                                            </div>
                                        </div>
                                    </div>

                                    {(doc.lines ?? []).length > 0 && (
                                        <table className="mb-3 w-full border-collapse text-left">
                                            <thead>
                                                <tr className="border-b border-slate-300 bg-slate-100 text-[10px]">
                                                    {!isThermal && <th className="p-1.5">#</th>}
                                                    <th className="p-1.5">Item</th>
                                                    <th className="p-1.5 text-right">{isThermal ? 'Qty×Rate' : 'Qty'}</th>
                                                    {!isThermal && <th className="p-1.5 text-right">Rate</th>}
                                                    {!isThermal && <th className="p-1.5 text-right">Disc.</th>}
                                                    <th className="p-1.5 text-right">Total</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {(doc.lines ?? []).map((l: any) => (
                                                    <tr key={l.serial}>
                                                        {!isThermal && <td className="p-1.5">{l.serial}</td>}
                                                        <td className="p-1.5">
                                                            <div className="font-medium">{l.name_en}</div>
                                                            {language !== 'en' && l.name_bn && s.show_product_bangla_name && (
                                                                <div className="text-[9px] text-slate-600">{l.name_bn}</div>
                                                            )}
                                                        </td>
                                                        <td className="p-1.5 text-right font-mono">
                                                            {isThermal ? `${l.quantity} ${l.unit} × ${l.unit_price}` : `${l.quantity} ${l.unit}`}
                                                        </td>
                                                        {!isThermal && <td className="p-1.5 text-right font-mono">৳{l.unit_price}</td>}
                                                        {!isThermal && <td className="p-1.5 text-right font-mono">৳{l.discount}</td>}
                                                        <td className="p-1.5 text-right font-mono font-semibold">৳{l.line_total}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}

                                    <div className="border-t border-slate-300 pt-2 space-y-1 text-[10px]">
                                        {doc.summary?.gross_subtotal !== undefined && (
                                            <div className="flex justify-between">
                                                <span>Subtotal</span>
                                                <span className="font-mono">৳{doc.summary.gross_subtotal}</span>
                                            </div>
                                        )}
                                        {Number(doc.summary?.total_discount || 0) > 0 && (
                                            <div className="flex justify-between">
                                                <span>Discount</span>
                                                <span className="font-mono">-৳{doc.summary.total_discount}</span>
                                            </div>
                                        )}
                                        {Number(doc.summary?.total_tax || 0) > 0 && (
                                            <div className="flex justify-between">
                                                <span>Tax / VAT</span>
                                                <span className="font-mono">৳{doc.summary.total_tax}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between border-t border-slate-800 pt-1 text-xs font-bold">
                                            <span>{language === 'bn' ? 'সর্বমোট' : 'Final Total'}</span>
                                            <span className="font-mono">৳{doc.summary?.final_total ?? '0.00'}</span>
                                        </div>
                                    </div>

                                    {(doc.tenders ?? []).length > 0 && (
                                        <div className="mt-2.5 rounded border border-slate-200 p-2 text-[10px]">
                                            <div className="font-semibold mb-1">Payments</div>
                                            {(doc.tenders ?? []).map((t: any, idx: number) => (
                                                <div key={idx} className="flex justify-between">
                                                    <span>{t.method}</span>
                                                    <span className="font-mono">৳{t.amount}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {doc.settlement && s.show_customer_account_summary && !doc.is_walk_in && (
                                        <div className="mt-2.5 rounded border border-slate-200 p-2 text-[10px] space-y-0.5">
                                            <div className="font-semibold">Customer Settlement Snapshot</div>
                                            <div className="flex justify-between">
                                                <span>Prev Due / Prev Adv</span>
                                                <span className="font-mono">
                                                    ৳{doc.settlement.previous_gross_outstanding} / ৳{doc.settlement.previous_available_advance}
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span>Money Received / New Due</span>
                                                <span className="font-mono">
                                                    ৳{doc.settlement.total_actual_money_received} / ৳{doc.settlement.new_invoice_due}
                                                </span>
                                            </div>
                                            <div className="flex justify-between font-bold">
                                                <span>Final Gross Due / Rem. Adv</span>
                                                <span className="font-mono">
                                                    ৳{doc.settlement.final_gross_outstanding} / ৳{doc.settlement.remaining_advance}
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    <div className="mt-3 flex flex-col items-center text-center">
                                        {s.show_invoice_barcode && <svg ref={barcodeRef} className="max-w-full" />}
                                        {qrDataUrl && <img src={qrDataUrl} alt="QR" className="mt-1.5 h-14 w-14" />}
                                        <div className="mt-1.5 text-[10px] text-slate-600">
                                            {language === 'bn' ? s.thank_you_message_bn : s.thank_you_message}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </FinancialWorkspaceDialog>
    );
}
