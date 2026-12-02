import { AlertTriangle, Percent, RotateCcw, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
    computeLineSubtotal,
    type PosCartItem,
    type PosDiscountPolicySummary,
    type PosDiscountReason,
    type PosDiscountType,
} from './PosTypes';

interface POSLineDiscountDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    line: PosCartItem | null;
    policy?: PosDiscountPolicySummary | null;
    reasons: PosDiscountReason[];
    onApply: (
        lineId: string,
        discount: {
            line_discount_type: PosDiscountType;
            line_discount_input: string;
            line_discount_reason_id: number | null;
            line_discount_reason: string | null;
            line_discount_note: string | null;
        },
    ) => Promise<{ ok: boolean; error?: string }>;
}

export function POSLineDiscountDialog({
    open,
    onOpenChange,
    line,
    policy,
    reasons,
    onApply,
}: POSLineDiscountDialogProps) {
    const [discType, setDiscType] = useState<PosDiscountType>('percentage');
    const [discInput, setDiscInput] = useState('');
    const [reasonId, setReasonId] = useState<number | null>(null);
    const [note, setNote] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (open && line) {
            const existingType = line.line_discount_type ?? 'none';
            setDiscType(existingType === 'none' ? 'percentage' : existingType);
            setDiscInput(existingType === 'none' ? '' : String(line.line_discount_input ?? ''));
            setReasonId(line.line_discount_reason_id ?? reasons[0]?.id ?? null);
            setNote(line.line_discount_note ?? '');
            setError(line.line_discount_error ?? null);
        }
    }, [open, line, reasons]);

    if (!line) return null;

    const gross = computeLineSubtotal(line.quantity, line.resolved_price);
    const numericVal = Number(discInput || 0);
    const previewDiscAmt =
        discType === 'percentage'
            ? Math.round(gross * (numericVal / 100) * 100) / 100
            : Math.round(numericVal * 100) / 100;
    const previewNet = Math.max(0, Math.round((gross - previewDiscAmt) * 100) / 100);
    const selectedReason = reasons.find((r) => r.id === reasonId) ?? null;
    const presets = policy?.product_presets ?? [5, 10, 15, 20];

    const handleApply = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (numericVal < 0 || !Number.isFinite(numericVal)) {
            setError('Enter a valid non-negative discount value.');
            return;
        }
        if (discType === 'percentage' && numericVal > 100) {
            setError('Percentage discount cannot exceed 100%.');
            return;
        }
        if (discType === 'fixed' && previewDiscAmt > gross) {
            setError(`Fixed discount (৳${previewDiscAmt}) cannot exceed gross line subtotal (৳${gross}).`);
            return;
        }
        if (selectedReason?.requires_note && note.trim() === '') {
            setError('Please enter an explanatory note for this discount reason.');
            return;
        }

        setSubmitting(true);
        const res = await onApply(line.draft_line_id, {
            line_discount_type: numericVal === 0 ? 'none' : discType,
            line_discount_input: numericVal === 0 ? '0' : String(numericVal),
            line_discount_reason_id: reasonId,
            line_discount_reason: selectedReason?.label ?? null,
            line_discount_note: note.trim() || null,
        });
        setSubmitting(false);

        if (!res.ok) {
            setError(res.error ?? 'Discount could not be applied.');
            return;
        }
        onOpenChange(false);
    };

    const handleClear = async () => {
        setSubmitting(true);
        await onApply(line.draft_line_id, {
            line_discount_type: 'none',
            line_discount_input: '0',
            line_discount_reason_id: null,
            line_discount_reason: null,
            line_discount_note: null,
        });
        setSubmitting(false);
        onOpenChange(false);
    };

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Product Discount — ${line.name}`}
            description={`${line.quantity} ${line.unit_short_name} × ৳${Number(line.resolved_price ?? 0).toLocaleString()} = Gross ৳${gross.toLocaleString()}`}
            maxWidth="max-w-lg"
            footer={
                <div className="flex w-full items-center justify-between gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleClear}
                        disabled={submitting}
                        className="gap-1.5"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Clear Discount
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="pos-line-discount-form" disabled={submitting}>
                            {submitting ? 'Validating...' : 'Apply Discount'}
                        </Button>
                    </div>
                </div>
            }
        >
            <form id="pos-line-discount-form" onSubmit={handleApply} className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-border bg-muted/20 p-3 text-xs">
                    <div>
                        <div className="text-muted-foreground">Gross Line</div>
                        <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">৳{gross.toLocaleString()}</div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Discount</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-violet-600 dark:text-violet-400 tabular-nums">
                            -৳{previewDiscAmt.toLocaleString()}
                        </div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Net Line</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            ৳{previewNet.toLocaleString()}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => setDiscType('percentage')}
                        className={cn(
                            'flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all',
                            discType === 'percentage'
                                ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-300'
                                : 'border-border bg-background text-muted-foreground hover:bg-muted/30',
                        )}
                    >
                        <Percent className="h-3.5 w-3.5" />
                        Percentage (%)
                    </button>
                    <button
                        type="button"
                        onClick={() => setDiscType('fixed')}
                        className={cn(
                            'flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all',
                            discType === 'fixed'
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'border-border bg-background text-muted-foreground hover:bg-muted/30',
                        )}
                    >
                        <Tag className="h-3.5 w-3.5" />
                        Fixed Amount (BDT)
                    </button>
                </div>

                {discType === 'percentage' && presets.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-muted-foreground">Quick:</span>
                        {presets.map((pct) => (
                            <Button
                                key={pct}
                                type="button"
                                size="sm"
                                variant={Number(discInput) === pct ? 'default' : 'outline'}
                                className="h-7 px-2.5 text-xs"
                                onClick={() => setDiscInput(String(pct))}
                            >
                                {pct}%
                            </Button>
                        ))}
                    </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="pos-line-disc-val">
                            {discType === 'percentage' ? 'Discount (%)' : 'Total Line Discount (৳ BDT)'}
                        </Label>
                        <Input
                            id="pos-line-disc-val"
                            type="number"
                            step="0.01"
                            min="0"
                            value={discInput}
                            onChange={(e) => setDiscInput(e.target.value)}
                            placeholder={discType === 'percentage' ? 'e.g. 10' : 'e.g. 25'}
                            required
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="pos-line-disc-reason">Discount Reason</Label>
                        <select
                            id="pos-line-disc-reason"
                            value={reasonId ?? ''}
                            onChange={(e) => setReasonId(e.target.value ? Number(e.target.value) : null)}
                            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs"
                        >
                            <option value="">Select reason...</option>
                            {reasons.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {r.label} {r.label_bn ? `(${r.label_bn})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="pos-line-disc-note">
                        Note {selectedReason?.requires_note ? '(Required for Other)' : '(Optional)'}
                    </Label>
                    <Input
                        id="pos-line-disc-note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Optional explanatory note..."
                        maxLength={255}
                    />
                </div>

                {error && (
                    <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
            </form>
        </FinancialWorkspaceDialog>
    );
}
