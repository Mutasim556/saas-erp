import { Head, Link, router } from '@inertiajs/react';
import { Edit, Printer, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { PurchasePostingReviewDialog } from '../../components/purchases/PurchasePostingReviewDialog';

interface Props {
    invoice: any;
}

export default function PurchaseShow({ invoice }: Props) {
    const [reason, setReason] = useState('');
    const [showCancel, setShowCancel] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Purchase List', href: '/grocery/purchases' },
        { title: invoice.invoice_number, href: `/grocery/purchases/${invoice.id}` },
    ];

    const handleCancel = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(`/grocery/purchases/${invoice.id}/cancel`, { reason });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={invoice.invoice_number} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold tracking-tight">{invoice.invoice_number}</h1>
                            <Badge variant="outline" className="uppercase">
                                {invoice.document_status}
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Supplier: {invoice.supplier?.name ?? '—'} · Warehouse: {invoice.receiving_warehouse?.name ?? '—'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => window.print()}>
                            <Printer className="mr-2 h-4 w-4" />
                            Print Draft
                        </Button>
                        {invoice.document_status === 'draft' && (
                            <>
                                <PurchasePostingReviewDialog
                                    purchaseId={invoice.id}
                                    invoiceNumber={invoice.invoice_number}
                                    documentVersion={invoice.document_version ?? 1}
                                    totalAmount={invoice.total_supplier_obligation ?? invoice.merchandise_subtotal ?? 0}
                                    itemCount={invoice.items?.length ?? 0}
                                    disabled={(invoice.items?.length ?? 0) === 0}
                                />
                                <Button variant="outline" asChild>
                                    <Link href={`/grocery/purchases/${invoice.id}/edit`}>
                                        <Edit className="mr-2 h-4 w-4" />
                                        Edit Draft
                                    </Link>
                                </Button>
                                <Button variant="destructive" onClick={() => setShowCancel(!showCancel)}>
                                    <XCircle className="mr-2 h-4 w-4" />
                                    Cancel Draft
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                {showCancel && invoice.document_status === 'draft' && (
                    <Card className="border-destructive/50 print:hidden">
                        <CardHeader>
                            <CardTitle className="text-base">Cancel Purchase Draft</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleCancel} className="flex flex-col gap-3 sm:flex-row">
                                <Input required placeholder="Cancellation reason..." value={reason} onChange={(e) => setReason(e.target.value)} className="flex-1" />
                                <Button type="submit" variant="destructive">
                                    Confirm Cancel
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Header Summary (DRAFT — NOT POSTED)</CardTitle>
                        <CardDescription>Invoice items &amp; stock posting will be enabled in G038–G040</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-3 text-sm">
                        <div>
                            <div className="text-muted-foreground">Invoice Date</div>
                            <div className="font-medium">{invoice.invoice_date}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">Due Date</div>
                            <div className="font-medium">{invoice.due_date ?? '—'}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">Payment Arrangement</div>
                            <div className="font-medium uppercase">{invoice.payment_arrangement}</div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            Purchase Items ({invoice.items?.length ?? 0})
                            {invoice.subtotal !== null && (
                                <span className="ml-3 text-sm font-normal text-muted-foreground">
                                    Merchandise Subtotal: {Number(invoice.subtotal).toFixed(2)} BDT
                                </span>
                            )}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        {(invoice.items?.length ?? 0) === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">No items added to this draft yet.</p>
                        ) : (
                            <table className="w-full text-left text-sm">
                                <thead className="border-b text-xs text-muted-foreground uppercase">
                                    <tr>
                                        <th className="px-3 py-2 font-medium">#</th>
                                        <th className="px-3 py-2 font-medium">Product / Variant</th>
                                        <th className="px-3 py-2 text-right font-medium">Qty</th>
                                        <th className="px-3 py-2 text-right font-medium">Base Qty</th>
                                        <th className="px-3 py-2 text-right font-medium">Rate (BDT)</th>
                                        <th className="px-3 py-2 text-right font-medium">Amount (BDT)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {invoice.items.map((item: any) => (
                                        <tr key={item.id}>
                                            <td className="px-3 py-2">{item.line_number}</td>
                                            <td className="px-3 py-2">
                                                {item.variant?.product?.name ?? '—'} — {item.variant?.name ?? ''}
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                {item.quantity} {item.purchase_unit?.short_name ?? ''}
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                {item.base_quantity} {item.base_unit?.short_name ?? ''}
                                            </td>
                                            <td className="px-3 py-2 text-right">{item.unit_purchase_price ?? '—'}</td>
                                            <td className="px-3 py-2 text-right font-semibold">{item.gross_line_amount ?? '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
