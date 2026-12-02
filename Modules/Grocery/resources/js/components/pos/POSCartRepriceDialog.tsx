import { AlertTriangle, ArrowRight } from 'lucide-react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PosRepricePreview } from './PosTypes';

interface POSCartRepriceDialogProps {
    open: boolean;
    title: string;
    description: string;
    preview: PosRepricePreview | null;
    onApplyProposed: () => void;
    onRetainExisting: () => void;
    onCancelChange: () => void;
}

export function POSCartRepriceDialog({
    open,
    title,
    description,
    preview,
    onApplyProposed,
    onRetainExisting,
    onCancelChange,
}: POSCartRepriceDialogProps) {
    if (!preview) return null;

    const canRetainAll = preview.lines.every((l) => l.can_retain_existing);
    const diffNum = Number(preview.subtotal_difference || 0);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onCancelChange();
            }}
            title={title}
            description={description}
            maxWidth="max-w-3xl"
            footer={
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                    <Button type="button" variant="outline" onClick={onCancelChange}>
                        Cancel Context Change
                    </Button>
                    <div className="flex items-center gap-2">
                        {canRetainAll && !preview.has_blocking_errors && (
                            <Button type="button" variant="secondary" onClick={onRetainExisting}>
                                Retain Existing Prices
                            </Button>
                        )}
                        <Button type="button" onClick={onApplyProposed}>
                            Apply Proposed Prices
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-border bg-muted/20 p-3">
                        <div className="text-[11px] text-muted-foreground">Previous Cart Subtotal</div>
                        <div className="mt-0.5 text-lg font-bold tabular-nums">৳{Number(preview.previous_subtotal).toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3">
                        <div className="text-[11px] text-indigo-700 dark:text-indigo-300">Proposed Cart Subtotal</div>
                        <div className="mt-0.5 text-lg font-bold tabular-nums">৳{Number(preview.proposed_subtotal).toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-muted/20 p-3">
                        <div className="text-[11px] text-muted-foreground">Net Difference</div>
                        <div className={cn('mt-0.5 text-lg font-bold tabular-nums', diffNum < 0 ? 'text-emerald-600' : diffNum > 0 ? 'text-amber-600' : '')}>
                            {diffNum >= 0 ? `+৳${diffNum.toFixed(2)}` : `-৳${Math.abs(diffNum).toFixed(2)}`}
                        </div>
                    </div>
                </div>

                {preview.has_blocking_errors && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        One or more lines require resolution (e.g., missing wholesale price or below minimum wholesale quantity) before checkout.
                    </div>
                )}

                <div className="max-h-72 overflow-y-auto rounded-xl border border-border">
                    <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-muted/80 backdrop-blur-xs">
                            <tr className="border-b border-border text-muted-foreground">
                                <th className="px-3 py-2 font-medium">Product</th>
                                <th className="px-3 py-2 font-medium">Qty</th>
                                <th className="px-3 py-2 font-medium">Price Change</th>
                                <th className="px-3 py-2 font-medium text-right">Subtotal Diff</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                            {preview.lines.map((line) => {
                                const lineDiff = Number(line.difference || 0);
                                return (
                                    <tr key={line.draft_line_id} className="hover:bg-muted/20">
                                        <td className="px-3 py-2">
                                            <div className="font-semibold text-foreground">{line.name}</div>
                                            <div className="text-[11px] text-muted-foreground">{line.reason}</div>
                                        </td>
                                        <td className="px-3 py-2 tabular-nums">
                                            {line.quantity} {line.unit_short_name}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="flex items-center gap-1.5 tabular-nums">
                                                <Badge variant="outline" className="text-[10px]">{line.previous_tier}</Badge>
                                                <span>{line.previous_unit_price !== null ? `৳${line.previous_unit_price}` : '—'}</span>
                                                <ArrowRight className="h-3 w-3 text-muted-foreground" />
                                                <Badge variant="outline" className="text-[10px]">{line.proposed_tier}</Badge>
                                                <span className="font-semibold">
                                                    {line.proposed_unit_price !== null ? `৳${line.proposed_unit_price}` : 'Invalid'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className={cn('px-3 py-2 text-right font-semibold tabular-nums', lineDiff < 0 ? 'text-emerald-600' : lineDiff > 0 ? 'text-amber-600' : 'text-muted-foreground')}>
                                            {lineDiff >= 0 ? `+৳${lineDiff.toFixed(2)}` : `-৳${Math.abs(lineDiff).toFixed(2)}`}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </FinancialWorkspaceDialog>
    );
}
