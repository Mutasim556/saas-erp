import axios from 'axios';
import { AlertTriangle, CheckCircle2, Info, Lock, ShieldCheck, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PosPricingMode } from './PosTypes';

interface PriceTierResolution {
    status: string;
    resolved_tier: string;
    tier_source: string;
    resolved_price: string | null;
    price_source: string | null;
    pricing_policy_name?: string | null;
    effective_date?: string | null;
    business_price?: string | null;
    shop_override_price?: string | null;
    minimum_quantity?: string | null;
    minimum_selling_price?: string | null;
    has_pending_approval?: boolean;
    pending_proposed_price?: string | null;
    warnings?: string[];
    explanation?: string;
    confidential?: {
        cost_basis: string;
        cost_available: boolean;
        cost_per_unit: string | null;
        cost_source_reference: string | null;
        pricing_method: string;
        estimated_markup_pct: string | null;
        estimated_margin_pct: string | null;
    };
}

interface PriceDetailsPayload {
    variant_id: number;
    product_name: string;
    product_name_bn?: string | null;
    variant_name: string;
    sku: string;
    unit_short_name: string;
    shop_name: string;
    applied: PriceTierResolution;
    retail: PriceTierResolution;
    wholesale: PriceTierResolution;
    can_view_confidential: boolean;
}

interface POSPriceDetailsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    variantId: number | null;
    variantUnitId?: number | null;
    quantity?: number;
    customerId?: string;
    pricingMode: PosPricingMode;
    isOverridden?: boolean;
    overrideReason?: string | null;
    overriddenPrice?: string | null;
}

export function POSPriceDetailsDialog({
    open,
    onOpenChange,
    variantId,
    variantUnitId,
    quantity = 1,
    customerId,
    pricingMode,
    isOverridden = false,
    overrideReason = null,
    overriddenPrice = null,
}: POSPriceDetailsDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<PriceDetailsPayload | null>(null);

    useEffect(() => {
        if (!open || !variantId) return;
        let active = true;
        setLoading(true);
        setError(null);

        axios
            .get('/grocery/pos/pricing/details', {
                params: {
                    variant_id: variantId,
                    variant_unit_id: variantUnitId ?? undefined,
                    quantity,
                    customer_id: customerId || undefined,
                    pricing_mode: pricingMode,
                },
            })
            .then((res) => {
                if (active) setData(res.data);
            })
            .catch((err) => {
                if (active) setError(err.response?.data?.message || 'Unable to load pricing details.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [open, variantId, variantUnitId, quantity, customerId, pricingMode]);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={data ? `Price Details — ${data.product_name}` : 'Price Details'}
            description={data ? `${data.variant_name} · SKU: ${data.sku} · Shop: ${data.shop_name}` : 'Loading authoritative pricing metadata...'}
            maxWidth="max-w-2xl"
            footer={
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Close
                </Button>
            }
        >
            {loading && (
                <div className="py-10 text-center text-sm text-muted-foreground">Loading pricing details...</div>
            )}

            {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </div>
            )}

            {!loading && !error && data && (
                <div className="space-y-4">
                    {isOverridden && overriddenPrice !== null && (
                        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                            <Tag className="mt-0.5 h-4 w-4 shrink-0" />
                            <div>
                                <div className="font-semibold">Manual Draft Price Override Active: ৳{Number(overriddenPrice).toLocaleString()} / {data.unit_short_name}</div>
                                {overrideReason && <div className="mt-0.5 opacity-90">Reason: {overrideReason}</div>}
                            </div>
                        </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className={cn(
                            'rounded-xl border p-3.5',
                            data.applied.resolved_tier === 'retail'
                                ? 'border-emerald-500/40 bg-emerald-500/5'
                                : 'border-border bg-card',
                        )}>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                    Retail — খুচরা মূল্য
                                </span>
                                {data.applied.resolved_tier === 'retail' && (
                                    <Badge className="bg-emerald-600 text-[10px] text-white">Applied</Badge>
                                )}
                            </div>
                            <div className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                                {data.retail.resolved_price !== null
                                    ? `৳${Number(data.retail.resolved_price).toLocaleString()}`
                                    : 'Not configured'}
                                <span className="ml-1 text-xs font-normal text-muted-foreground">/{data.unit_short_name}</span>
                            </div>
                            <div className="mt-1.5 text-[11px] text-muted-foreground">
                                Source: {data.retail.price_source || '—'}
                            </div>
                        </div>

                        <div className={cn(
                            'rounded-xl border p-3.5',
                            data.applied.resolved_tier === 'wholesale'
                                ? 'border-indigo-500/40 bg-indigo-500/5'
                                : 'border-border bg-card',
                        )}>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                                    Wholesale — পাইকারি মূল্য
                                </span>
                                {data.applied.resolved_tier === 'wholesale' && (
                                    <Badge className="bg-indigo-600 text-[10px] text-white">Applied</Badge>
                                )}
                            </div>
                            <div className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                                {data.wholesale.resolved_price !== null
                                    ? `৳${Number(data.wholesale.resolved_price).toLocaleString()}`
                                    : 'Not configured'}
                                <span className="ml-1 text-xs font-normal text-muted-foreground">/{data.unit_short_name}</span>
                            </div>
                            <div className="mt-1.5 text-[11px] text-muted-foreground">
                                {data.wholesale.minimum_quantity
                                    ? `Minimum Qty: ${data.wholesale.minimum_quantity}`
                                    : 'No minimum quantity'}
                                {' · '}
                                Source: {data.wholesale.price_source || '—'}
                            </div>
                        </div>
                    </div>

                    <div className="rounded-xl border border-border bg-muted/20 p-3.5 text-xs space-y-1.5">
                        <div className="flex items-center gap-1.5 font-semibold text-foreground">
                            <Info className="h-3.5 w-3.5 text-primary" />
                            Resolution Metadata
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                            <div>Tier Source: <span className="font-medium text-foreground">{data.applied.tier_source}</span></div>
                            <div>Shop Context: <span className="font-medium text-foreground">{data.shop_name}</span></div>
                            <div>Policy: <span className="font-medium text-foreground">{data.applied.pricing_policy_name || 'Direct / Manual'}</span></div>
                            <div>Effective Date: <span className="font-medium text-foreground">{data.applied.effective_date ? new Date(data.applied.effective_date).toLocaleDateString() : 'Current'}</span></div>
                        </div>
                        {data.applied.has_pending_approval && (
                            <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-amber-800 dark:text-amber-300">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                Pending price change approval exists (existing approved price remains active).
                            </div>
                        )}
                    </div>

                    {data.can_view_confidential && data.applied.confidential ? (
                        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 text-xs space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300">
                                    <ShieldCheck className="h-4 w-4" />
                                    Authorized Cost & Margin View
                                </span>
                                <Badge variant="outline" className="text-[10px]">
                                    Basis: {data.applied.confidential.cost_basis}
                                </Badge>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <div className="text-muted-foreground">Cost / {data.unit_short_name}</div>
                                    <div className="font-semibold text-foreground tabular-nums">
                                        {data.applied.confidential.cost_available && data.applied.confidential.cost_per_unit !== null
                                            ? `৳${Number(data.applied.confidential.cost_per_unit).toLocaleString()}`
                                            : 'Unavailable'}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-muted-foreground">Est. Markup</div>
                                    <div className="font-semibold text-foreground tabular-nums">
                                        {data.applied.confidential.estimated_markup_pct !== null
                                            ? `${data.applied.confidential.estimated_markup_pct}%`
                                            : '—'}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-muted-foreground">Est. Margin</div>
                                    <div className="font-semibold text-foreground tabular-nums">
                                        {data.applied.confidential.estimated_margin_pct !== null
                                            ? `${data.applied.confidential.estimated_margin_pct}%`
                                            : '—'}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            Confidential cost and profit margin details are restricted to authorized owners/managers.
                        </div>
                    )}

                    {data.applied.status === 'resolved' && (
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            {data.applied.explanation}
                        </div>
                    )}
                </div>
            )}
        </FinancialWorkspaceDialog>
    );
}
