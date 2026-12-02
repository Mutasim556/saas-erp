import axios from 'axios';
import { RotateCcw, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PosCartItem, PosPricingMode } from './PosTypes';

interface POSPriceOverrideDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    line: PosCartItem | null;
    customerId: string;
    pricingMode: PosPricingMode;
    onApplyOverride: (
        lineId: string,
        data: {
            original_unit_price: string;
            overridden_unit_price: string;
            override_reason: string;
            override_by: number;
            override_at: string;
        },
    ) => void;
    onResetOverride: (lineId: string) => void;
}

export function POSPriceOverrideDialog({
    open,
    onOpenChange,
    line,
    customerId,
    pricingMode,
    onApplyOverride,
    onResetOverride,
}: POSPriceOverrideDialogProps) {
    const [proposedPrice, setProposedPrice] = useState('');
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (open && line) {
            setProposedPrice(line.resolved_price ?? '');
            setReason(line.override_reason ?? '');
            setError(null);
        }
    }, [open, line]);

    if (!line) return null;

    const baseSystemPrice = Number(line.original_unit_price ?? line.resolved_price ?? 0);
    const proposedNum = Number(proposedPrice || 0);
    const diff = Number.isFinite(proposedNum) ? proposedNum - baseSystemPrice : 0;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            const res = await axios.post('/grocery/pos/pricing/override', {
                variant_id: line.variant_id,
                variant_unit_id: line.variant_unit_id ?? null,
                quantity: line.quantity,
                proposed_price: Number(proposedPrice),
                reason: reason.trim(),
                customer_id: customerId || null,
                pricing_mode: pricingMode,
            });

            onApplyOverride(line.draft_line_id, res.data);
            onOpenChange(false);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Unable to apply price override.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Manual Price Override — ${line.name}`}
            description="Applies only to this draft cart line. Does not modify product master selling prices."
            maxWidth="max-w-md"
            footer={
                <div className="flex w-full items-center justify-between gap-2">
                    {line.is_price_overridden ? (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                onResetOverride(line.draft_line_id);
                                onOpenChange(false);
                            }}
                            className="gap-1.5"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset to System Price
                        </Button>
                    ) : (
                        <span />
                    )}
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="pos-price-override-form" disabled={submitting}>
                            {submitting ? 'Validating...' : 'Apply Override'}
                        </Button>
                    </div>
                </div>
            }
        >
            <form id="pos-price-override-form" onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/20 p-3 text-xs">
                    <div>
                        <div className="text-muted-foreground">System Price ({line.unit_short_name})</div>
                        <div className="mt-0.5 text-base font-bold tabular-nums">৳{baseSystemPrice.toLocaleString()}</div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Difference</div>
                        <div className={`mt-0.5 text-base font-bold tabular-nums ${diff < 0 ? 'text-amber-600' : diff > 0 ? 'text-emerald-600' : ''}`}>
                            {diff >= 0 ? `+৳${diff.toFixed(2)}` : `-৳${Math.abs(diff).toFixed(2)}`}
                        </div>
                    </div>
                </div>

                {line.minimum_selling_price && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        Minimum protected selling price: ৳{Number(line.minimum_selling_price).toLocaleString()}
                    </div>
                )}

                <div className="space-y-1.5">
                    <Label htmlFor="pos-override-price">Proposed Selling Price (BDT)</Label>
                    <Input
                        id="pos-override-price"
                        type="number"
                        step="0.01"
                        min="0"
                        value={proposedPrice}
                        onChange={(e) => setProposedPrice(e.target.value)}
                        required
                    />
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="pos-override-reason">Override Reason (Required)</Label>
                    <Input
                        id="pos-override-reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g. Damaged packaging, manager price match"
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
