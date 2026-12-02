import { Receipt } from 'lucide-react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PosCartItem, PosTaxBreakdownItem } from './PosTypes';

interface POSTaxBreakdownDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    cart: PosCartItem[];
    breakdown: PosTaxBreakdownItem[];
    netSalesExcludingTax: number;
    includedTaxTotal: number;
    additionalTaxTotal: number;
    totalTax: number;
    finalPayableTotal: number;
}

export function POSTaxBreakdownDialog({
    open,
    onOpenChange,
    cart,
    breakdown,
    netSalesExcludingTax,
    includedTaxTotal,
    additionalTaxTotal,
    totalTax,
    finalPayableTotal,
}: POSTaxBreakdownDialogProps) {
    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title="POS Tax & VAT Breakdown"
            description="Authoritative tax summary by classification, inclusion mode, and cart line (excludes confidential costs)."
            maxWidth="max-w-3xl"
            footer={
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Close
                </Button>
            }
        >
            <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border bg-muted/20 p-3">
                        <div className="text-[11px] text-muted-foreground">Net Sales (Excl. Tax)</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums">৳{netSalesExcludingTax.toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3">
                        <div className="text-[11px] text-blue-700 dark:text-blue-300">Included VAT</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums">৳{includedTaxTotal.toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
                        <div className="text-[11px] text-violet-700 dark:text-violet-300">Additional VAT</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums">৳{additionalTaxTotal.toLocaleString()}</div>
                    </div>
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Final Payable</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums">৳{finalPayableTotal.toLocaleString()}</div>
                    </div>
                </div>

                {breakdown.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            <Receipt className="h-3.5 w-3.5 text-primary" />
                            Summary by Tax Profile &amp; Classification
                        </div>
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        <th className="px-3 py-2">Profile / Classification</th>
                                        <th className="px-3 py-2">Mode &amp; Rate</th>
                                        <th className="px-3 py-2 text-right">Net Sales</th>
                                        <th className="px-3 py-2 text-right">Incl. Tax</th>
                                        <th className="px-3 py-2 text-right">Addl. Tax</th>
                                        <th className="px-3 py-2 text-right">Payable</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {breakdown.map((b, idx) => (
                                        <tr key={idx}>
                                            <td className="px-3 py-2">
                                                <div className="font-semibold">{b.profile_name}</div>
                                                <div className="text-[10px] text-muted-foreground">{b.classification}</div>
                                            </td>
                                            <td className="px-3 py-2">
                                                <Badge variant="outline" className="text-[10px]">
                                                    {b.inclusion_mode} · {Number(b.rate)}%
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">৳{b.taxable_net_sales}</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">৳{b.included_tax}</td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums">৳{b.additional_tax}</td>
                                            <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">৳{b.payable_total}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                <div className="space-y-2">
                    <div className="text-xs font-semibold text-foreground">Per-Line Tax Snapshot ({cart.length} lines · Total Tax ৳{totalTax.toLocaleString()})</div>
                    <div className="max-h-60 overflow-y-auto rounded-xl border">
                        <table className="w-full text-left text-xs">
                            <thead className="sticky top-0 border-b bg-muted/80 backdrop-blur-xs">
                                <tr>
                                    <th className="px-3 py-2">Product</th>
                                    <th className="px-3 py-2 text-right">Discounted Base</th>
                                    <th className="px-3 py-2">Tax</th>
                                    <th className="px-3 py-2 text-right">Payable</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {cart.map((line) => (
                                    <tr key={line.draft_line_id}>
                                        <td className="px-3 py-2">
                                            <div className="font-semibold">{line.name}</div>
                                            <div className="text-[10px] text-muted-foreground">
                                                {line.tax_profile_name ?? 'Unconfigured'} ({line.tax_classification ?? 'unresolved'})
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                                            ৳{Number(line.taxable_base ?? line.final_line_amount ?? 0).toLocaleString()}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[11px] tabular-nums">
                                            {Number(line.included_tax_amount ?? 0) > 0
                                                ? `Incl. ৳${line.included_tax_amount}`
                                                : Number(line.additional_tax_amount ?? 0) > 0
                                                    ? `+৳${line.additional_tax_amount}`
                                                    : '৳0.00'}
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                                            ৳{Number(line.final_payable_amount ?? line.final_line_amount ?? 0).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </FinancialWorkspaceDialog>
    );
}
