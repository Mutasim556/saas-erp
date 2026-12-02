import axios from 'axios';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface DiscountApprovalTarget {
    scope: 'line' | 'invoice' | 'combined';
    title: string;
    grossAmount: string;
    requestedDiscount: string;
    permittedLimit: string;
    proposedFinalAmount: string;
    draft_line_id?: string | null;
    variant_id?: number;
    quantity?: number;
    unit_price?: string | null;
    customer_id?: string;
    eligible_base?: string;
    final_line_amount?: string;
    discount_type: 'fixed' | 'percentage';
    discount_value: string;
    discount_amount: string;
}

interface POSDiscountApprovalDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    target: DiscountApprovalTarget | null;
    draftVersion: number;
    onApproved: (approvalId: number, target: DiscountApprovalTarget) => void;
}

export function POSDiscountApprovalDialog({
    open,
    onOpenChange,
    target,
    draftVersion,
    onApproved,
}: POSDiscountApprovalDialogProps) {
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!target) return null;

    const handleApprove = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            const res = await axios.post('/grocery/pos/discounts/approve', {
                scope: target.scope,
                draft_version: draftVersion,
                draft_line_id: target.draft_line_id ?? null,
                variant_id: target.variant_id,
                quantity: target.quantity,
                unit_price: target.unit_price,
                customer_id: target.customer_id ? Number(target.customer_id) : null,
                eligible_base: target.eligible_base,
                final_line_amount: target.final_line_amount,
                discount_type: target.discount_type,
                discount_value: Number(target.discount_value),
                discount_amount: Number(target.discount_amount),
                reason: reason.trim(),
            });

            onApproved(Number(res.data.approval_id), target);
            setReason('');
            onOpenChange(false);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Approval requires an authenticated Owner/Manager.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Authorize Discount — ${target.title}`}
            description="Authenticated approval binds to this exact draft state and invalidates automatically if quantities or prices change."
            maxWidth="max-w-md"
            footer={
                <div className="flex w-full justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button type="submit" form="pos-discount-approval-form" disabled={submitting}>
                        <ShieldCheck className="mr-1.5 h-4 w-4" />
                        {submitting ? 'Authorizing...' : 'Approve Discount'}
                    </Button>
                </div>
            }
        >
            <form id="pos-discount-approval-form" onSubmit={handleApprove} className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                    <div>
                        <div className="text-muted-foreground">Gross / Eligible Base</div>
                        <div className="font-mono font-bold tabular-nums">৳{target.grossAmount}</div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Requested Discount</div>
                        <div className="font-mono font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                            {target.requestedDiscount}
                        </div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Permitted Limit</div>
                        <div className="font-mono font-semibold tabular-nums">{target.permittedLimit}</div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Proposed Final</div>
                        <div className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                            ৳{target.proposedFinalAmount}
                        </div>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="pos-disc-approval-reason">Approval Reason (Required)</Label>
                    <Input
                        id="pos-disc-approval-reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g. Approved bulk wholesale customer negotiation"
                        minLength={3}
                        maxLength={255}
                        required
                    />
                </div>

                {error && (
                    <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                        {error}
                    </div>
                )}
            </form>
        </FinancialWorkspaceDialog>
    );
}
