import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

interface Props {
    purchaseId: number;
    invoiceNumber: string;
    documentVersion: number;
    totalAmount: string | number;
    itemCount: number;
    disabled?: boolean;
}

export function PurchasePostingReviewDialog({
    purchaseId,
    invoiceNumber,
    documentVersion,
    totalAmount,
    itemCount,
    disabled = false,
}: Props) {
    const [open, setOpen] = useState(false);
    const [receiptConfirmed, setReceiptConfirmed] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handlePost = () => {
        if (!receiptConfirmed || submitting) return;
        setSubmitting(true);

        const idempotencyKey =
            typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `post-${purchaseId}-${Date.now()}`;

        router.post(
            `/grocery/purchases/${purchaseId}/post`,
            {
                document_version: documentVersion,
                idempotency_key: idempotencyKey,
                receipt_confirmed: true,
            },
            {
                onFinish: () => {
                    setSubmitting(false);
                    setOpen(false);
                },
            }
        );
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button type="button" disabled={disabled} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Review & Post Purchase</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        Confirm & Post Purchase ({invoiceNumber})
                    </DialogTitle>
                    <DialogDescription>
                        Posting atomically updates warehouse stock, batch/valuation layers, and supplier payable obligations. Posted records cannot be edited.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 py-2 text-sm">
                    <div className="rounded-md border p-3 space-y-1.5 bg-muted/40">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Items to Post:</span>
                            <span className="font-medium">{itemCount}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Total Obligation (BDT):</span>
                            <span className="font-semibold text-primary">৳ {Number(totalAmount || 0).toFixed(2)}</span>
                        </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>Posted purchase invoices are immutable. Future corrections must use Purchase Returns.</span>
                    </div>

                    <div className="flex items-center space-x-2 pt-1">
                        <Checkbox
                            id={`confirm-receipt-${purchaseId}`}
                            checked={receiptConfirmed}
                            onCheckedChange={(checked) => setReceiptConfirmed(Boolean(checked))}
                        />
                        <Label htmlFor={`confirm-receipt-${purchaseId}`} className="text-sm font-medium cursor-pointer">
                            I confirm physical goods have been received and accepted at the warehouse.
                        </Label>
                    </div>
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        disabled={!receiptConfirmed || submitting}
                        onClick={handlePost}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                        {submitting ? 'Posting...' : 'Confirm & Post Purchase'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
