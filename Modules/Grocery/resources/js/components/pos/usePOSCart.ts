import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    computeLineSubtotal,
    countDecimalPlaces,
    getEffectiveAvailability,
    type PosCartItem,
    type PosCatalogItem,
    type PosDiscountType,
    type PosInvoiceDiscountState,
    type PosPricingMode,
    type PosTaxBreakdownItem,
    type PosUnitOption,
} from './PosTypes';
import type { DiscountApprovalTarget } from './POSDiscountApprovalDialog';

const EMPTY_INVOICE_DISCOUNT: PosInvoiceDiscountState = {
    invoice_discount_type: 'none',
    invoice_discount_input: '0',
    invoice_discount_amount: '0.00',
    invoice_discount_reason_id: null,
    invoice_discount_reason: '',
    invoice_discount_note: '',
    discount_approval_id: null,
    invoice_discount_error: null,
    invoice_requires_approval: false,
};

interface UsePOSCartOptions {
    businessId: number;
    shopId: number | null;
    warehouseId: number | null;
    customerId: string;
    pricingMode: PosPricingMode;
    initialDraftInvoice?: any | null;
    onCustomerRecovered?: (customerId: string) => void;
    onPricingModeRecovered?: (mode: PosPricingMode) => void;
}

function getOrCreateWorkspaceKey(businessId: number): string {
    if (typeof window === 'undefined') return 'default';
    const storageKey = `grocery_pos_ws_${businessId}`;
    let ws = window.sessionStorage.getItem(storageKey);
    if (!ws) {
        ws = `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        window.sessionStorage.setItem(storageKey, ws);
    }
    return ws;
}

export function usePOSCart({
    businessId,
    shopId,
    warehouseId,
    customerId,
    pricingMode,
    initialDraftInvoice = null,
    onCustomerRecovered,
    onPricingModeRecovered,
}: UsePOSCartOptions) {
    const workspaceKey = useMemo(() => getOrCreateWorkspaceKey(businessId), [businessId]);

    const [cart, setCart] = useState<PosCartItem[]>([]);
    const [activeLineId, setActiveLineId] = useState<string | null>(null);
    const [draftNotes, setDraftNotes] = useState('');
    const [invoiceDiscount, setInvoiceDiscount] = useState<PosInvoiceDiscountState>(EMPTY_INVOICE_DISCOUNT);
    const [taxSummary, setTaxSummary] = useState<PosTaxBreakdownItem[]>([]);
    const [draftVersion, setDraftVersion] = useState(0);
    const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'conflict' | 'error'>('idle');
    const [cartError, setCartError] = useState<string | null>(null);
    const [lastRemoved, setLastRemoved] = useState<PosCartItem | null>(null);
    const [conflictMessage, setConflictMessage] = useState<string | null>(null);
    const [hydrated, setHydrated] = useState(false);

    const saveTimerRef = useRef<number | null>(null);
    const skipNextSaveRef = useRef(false);

    const getVariantDemandExcluding = useCallback(
        (items: PosCartItem[], variantId: number, excludeLineId?: string) =>
            items.reduce((sum, line) => {
                if (line.variant_id !== variantId || line.draft_line_id === excludeLineId) {
                    return sum;
                }
                return sum + line.base_quantity;
            }, 0),
        [],
    );

    const hydrateFromServerLines = useCallback((serverItems: any[]): PosCartItem[] => {
        return serverItems.map((s) => {
            const qty = Number(s.quantity);
            const factor = Number(s.conversion_factor || 1);
            return {
                id: s.variant_id,
                variant_id: s.variant_id,
                product_id: s.product_id,
                variant_unit_id: s.variant_unit_id ?? null,
                numerator: String(s.numerator ?? '1'),
                denominator: String(s.denominator ?? '1'),
                unit_conversion_factor: String(s.conversion_factor ?? '1'),
                sku: s.sku,
                name: s.name,
                name_bn: s.name_bn,
                variant_name: s.variant_name,
                product_type: s.product_type,
                unit_short_name: s.unit_short_name,
                base_unit_short_name: s.base_unit_short_name,
                allow_decimal: Boolean(s.allow_decimal),
                decimal_precision: Number(s.decimal_precision ?? 0),
                image_path: s.image_path,
                category_icon: s.category_icon,
                category_color: s.category_color,
                resolved_price: s.resolved_price,
                previous_price: s.previous_price,
                original_unit_price: s.original_unit_price ?? s.resolved_price,
                is_price_overridden: Boolean(s.is_price_overridden),
                override_reason: s.override_reason ?? null,
                override_by: s.override_by ?? null,
                override_at: s.override_at ?? null,
                minimum_quantity: s.minimum_quantity ?? null,
                minimum_selling_price: s.minimum_selling_price ?? null,
                has_pending_approval: Boolean(s.has_pending_approval),
                resolved_tier: s.pricing_tier ?? 'retail',
                price_source: s.price_source ?? 'catalog',
                price_status: s.resolved_price !== null ? 'resolved' : 'price_not_configured',
                available_quantity: String(s.eligible_base_quantity ?? '0'),
                eligible_quantity: String(s.eligible_base_quantity ?? '0'),
                eligible_base_quantity: String(s.eligible_base_quantity ?? '0'),
                on_hand_quantity: String(s.eligible_base_quantity ?? '0'),
                stock_initialized: true,
                draft_line_id: s.draft_line_id,
                barcode: s.barcode ?? null,
                quantity: qty,
                base_quantity: Number((qty * factor).toFixed(6)),
                notes: s.notes ?? '',
                validation_status: s.validation_status ?? 'valid',
                validation_message: s.validation_message ?? null,
                gross_line_amount: s.gross_line_amount,
                line_discount_type: (s.line_discount_type ?? 'none') as PosDiscountType,
                line_discount_input: s.line_discount_input ?? '0',
                line_discount_amount: s.line_discount_amount ?? '0.00',
                line_discount_reason_id: s.line_discount_reason_id ?? null,
                line_discount_reason: s.line_discount_reason ?? null,
                line_discount_note: s.line_discount_note ?? null,
                net_before_invoice_discount: s.net_before_invoice_discount,
                allocated_invoice_discount: s.allocated_invoice_discount ?? '0.00',
                final_line_amount: s.final_line_amount,
                discount_excluded: Boolean(s.discount_excluded),
                product_discount_excluded: Boolean(s.product_discount_excluded),
                line_discount_error: s.line_discount_error ?? null,
                line_requires_approval: Boolean(s.line_requires_approval),
                discount_approval_id: s.discount_approval_id ?? null,
                minimum_price_warning: s.minimum_price_warning ?? null,
                tax_profile_id: s.tax_profile_id ?? null,
                tax_rate_version_id: s.tax_rate_version_id ?? null,
                tax_profile_name: s.tax_profile_name ?? null,
                tax_classification: s.tax_classification ?? null,
                tax_inclusion_mode: s.tax_inclusion_mode ?? null,
                tax_rate: s.tax_rate ?? null,
                taxable_base: s.taxable_base,
                included_tax_amount: s.included_tax_amount ?? '0.00',
                additional_tax_amount: s.additional_tax_amount ?? '0.00',
                net_sales_amount: s.net_sales_amount,
                final_payable_amount: s.final_payable_amount,
                tax_status: s.tax_status ?? 'unresolved',
            };
        });
    }, []);

    // Recover persisted draft on mount
    // Initial hydration: prefer explicit draft invoice if editing one, otherwise recover session draft
    useEffect(() => {
        if (initialDraftInvoice && Array.isArray(initialDraftInvoice.items)) {
            skipNextSaveRef.current = true;
            setCart(hydrateFromServerLines(initialDraftInvoice.items));
            setDraftNotes(initialDraftInvoice.notes ?? '');
            setDraftVersion(1);
            setTaxSummary(Array.isArray(initialDraftInvoice.tax_summary_json) ? initialDraftInvoice.tax_summary_json : []);
            setInvoiceDiscount({
                invoice_discount_type: (initialDraftInvoice.invoice_discount_type ?? 'none') as PosDiscountType,
                invoice_discount_input: String(initialDraftInvoice.invoice_discount_input ?? '0'),
                invoice_discount_amount: String(initialDraftInvoice.invoice_discount_amount ?? '0.00'),
                invoice_discount_reason_id: null,
                invoice_discount_reason: initialDraftInvoice.invoice_discount_reason ?? '',
                invoice_discount_note: '',
                discount_approval_id: null,
                invoice_discount_error: null,
                invoice_requires_approval: false,
            });
            if (initialDraftInvoice.customer_id && onCustomerRecovered) {
                onCustomerRecovered(String(initialDraftInvoice.customer_id));
            }
            if (initialDraftInvoice.pricing_mode && onPricingModeRecovered) {
                onPricingModeRecovered(initialDraftInvoice.pricing_mode as PosPricingMode);
            }
            setSyncStatus('saved');
            setHydrated(true);
            return;
        }

        let active = true;
        axios
            .get('/grocery/pos/draft', { params: { workspace_key: workspaceKey } })
            .then((res) => {
                if (!active) return;
                const draft = res.data?.draft;
                if (draft && Array.isArray(draft.items) && draft.items.length > 0) {
                    skipNextSaveRef.current = true;
                    setCart(hydrateFromServerLines(draft.items));
                    setDraftNotes(draft.notes ?? '');
                    setDraftVersion(Number(draft.version ?? 1));
                    setTaxSummary(Array.isArray(draft.tax_summary_json) ? draft.tax_summary_json : []);
                    setInvoiceDiscount({
                        invoice_discount_type: (draft.invoice_discount_type ?? 'none') as PosDiscountType,
                        invoice_discount_input: String(draft.invoice_discount_input ?? '0'),
                        invoice_discount_amount: String(draft.invoice_discount_amount ?? '0.00'),
                        invoice_discount_reason_id: draft.invoice_discount_reason_id ?? null,
                        invoice_discount_reason: draft.invoice_discount_reason ?? '',
                        invoice_discount_note: draft.invoice_discount_note ?? '',
                        discount_approval_id: draft.discount_approval_id ?? null,
                        invoice_discount_error: draft.invoice_discount_error ?? null,
                        invoice_requires_approval: Boolean(draft.invoice_requires_approval),
                    });
                    if (draft.customer_id && onCustomerRecovered) {
                        onCustomerRecovered(String(draft.customer_id));
                    }
                    if (draft.pricing_mode && onPricingModeRecovered) {
                        onPricingModeRecovered(draft.pricing_mode as PosPricingMode);
                    }
                    setSyncStatus('saved');
                }
            })
            .catch(() => {
                // Non-blocking recovery failure
            })
            .finally(() => {
                if (active) setHydrated(true);
            });

        return () => {
            active = false;
        };
    }, [workspaceKey]);

    // Debounced auto-save draft to backend
    useEffect(() => {
        if (!hydrated) return;
        if (skipNextSaveRef.current) {
            skipNextSaveRef.current = false;
            return;
        }
        if (cart.length === 0 && draftNotes.trim() === '') {
            return;
        }

        if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
        }

        saveTimerRef.current = window.setTimeout(async () => {
            setSyncStatus('saving');
            try {
                const res = await axios.put('/grocery/pos/draft', {
                    workspace_key: workspaceKey,
                    expected_version: draftVersion > 0 ? draftVersion : undefined,
                    customer_id: customerId ? Number(customerId) : null,
                    pricing_mode: pricingMode,
                    invoice_discount_type: invoiceDiscount.invoice_discount_type,
                    invoice_discount_input: Number(invoiceDiscount.invoice_discount_input || 0),
                    invoice_discount_reason_id: invoiceDiscount.invoice_discount_reason_id,
                    invoice_discount_reason: invoiceDiscount.invoice_discount_reason || null,
                    invoice_discount_note: invoiceDiscount.invoice_discount_note || null,
                    discount_approval_id: invoiceDiscount.discount_approval_id,
                    notes: draftNotes || null,
                    items: cart.map((line) => ({
                        draft_line_id: line.draft_line_id,
                        variant_id: line.variant_id,
                        variant_unit_id: line.variant_unit_id ?? null,
                        barcode: line.barcode ?? null,
                        quantity: line.quantity,
                        numerator: line.numerator ?? '1',
                        denominator: line.denominator ?? '1',
                        unit_price: line.resolved_price,
                        original_unit_price: line.original_unit_price ?? line.resolved_price,
                        is_price_overridden: Boolean(line.is_price_overridden),
                        override_reason: line.override_reason ?? null,
                        override_by: line.override_by ?? null,
                        override_at: line.override_at ?? null,
                        pricing_tier: line.resolved_tier === 'wholesale' ? 'wholesale' : 'retail',
                        line_discount_type: line.line_discount_type ?? 'none',
                        line_discount_input: Number(line.line_discount_input ?? 0),
                        line_discount_reason_id: line.line_discount_reason_id ?? null,
                        line_discount_reason: line.line_discount_reason ?? null,
                        line_discount_note: line.line_discount_note ?? null,
                        discount_approval_id: line.discount_approval_id ?? null,
                        previous_tax_rate_version_id: line.tax_rate_version_id ?? null,
                        notes: line.notes || null,
                    })),
                });
                setDraftVersion(Number(res.data.version ?? 1));
                setTaxSummary(Array.isArray(res.data.tax_summary_json) ? res.data.tax_summary_json : []);
                setInvoiceDiscount((prev) => ({
                    ...prev,
                    invoice_discount_amount: String(res.data.invoice_discount_amount ?? '0.00'),
                    invoice_discount_error: res.data.invoice_discount_error ?? null,
                    invoice_requires_approval: Boolean(res.data.invoice_requires_approval),
                }));
                setSyncStatus('saved');
                setConflictMessage(null);
            } catch (err: any) {
                if (err?.response?.status === 409) {
                    setSyncStatus('conflict');
                    setConflictMessage(
                        err.response.data?.message ?? 'Draft modified in another tab. Reload to sync.',
                    );
                } else {
                    setSyncStatus('error');
                }
            }
        }, 450);

        return () => {
            if (saveTimerRef.current !== null) {
                window.clearTimeout(saveTimerRef.current);
            }
        };
    }, [cart, draftNotes, customerId, pricingMode, invoiceDiscount.invoice_discount_type, invoiceDiscount.invoice_discount_input, invoiceDiscount.invoice_discount_reason_id, invoiceDiscount.invoice_discount_note, invoiceDiscount.discount_approval_id, hydrated, workspaceKey]);

    const addItemWithUnitAndQty = useCallback(
        (item: PosCatalogItem, unit: PosUnitOption, qty: number): { ok: boolean; error?: string } => {
            const unitItem: PosCatalogItem = {
                ...item,
                variant_unit_id: unit.variant_unit_id,
                numerator: unit.numerator,
                denominator: unit.denominator,
                unit_conversion_factor: unit.conversion_factor,
                unit_short_name: unit.unit_short_name,
                allow_decimal: unit.allow_decimal,
                decimal_precision: unit.decimal_precision,
                resolved_price: unit.resolved_price ?? item.resolved_price,
                price_status: unit.price_status ?? item.price_status,
            };

            const availability = getEffectiveAvailability(unitItem);
            if (!warehouseId || !availability.canSell) {
                const msg = `${item.name}: ${availability.label} — cannot add to cart.`;
                setCartError(msg);
                return { ok: false, error: msg };
            }

            const factor = Number(unit.conversion_factor || 1);
            const eligibleBase = Number(item.eligible_base_quantity ?? item.eligible_quantity ?? 0);

            let result: { ok: boolean; error?: string } = { ok: true };
            setCart((prev) => {
                const compatible = prev.find(
                    (c) =>
                        !c.is_price_overridden &&
                        (c.line_discount_type ?? 'none') === 'none' &&
                        c.variant_id === item.id &&
                        (c.variant_unit_id ?? null) === (unit.variant_unit_id ?? null) &&
                        Number(c.unit_conversion_factor || 1) === factor &&
                        c.resolved_price === unitItem.resolved_price &&
                        c.resolved_tier === item.resolved_tier &&
                        c.validation_status !== 'price_changed',
                );

                const otherDemand = getVariantDemandExcluding(prev, item.id, compatible?.draft_line_id);
                const nextQty = compatible ? Number((compatible.quantity + qty).toFixed(6)) : qty;
                const nextBase = otherDemand + nextQty * factor;

                if (nextBase > eligibleBase + 1e-6) {
                    const remainingBase = Math.max(0, eligibleBase - otherDemand);
                    const msg = `${item.name}: Exceeds eligible stock (${remainingBase} ${item.base_unit_short_name ?? item.unit_short_name} remaining).`;
                    result = { ok: false, error: msg };
                    return prev;
                }

                setCartError(null);
                if (compatible) {
                    setActiveLineId(compatible.draft_line_id);
                    return prev.map((c) =>
                        c.draft_line_id === compatible.draft_line_id
                            ? {
                                  ...c,
                                  quantity: nextQty,
                                  base_quantity: Number((nextQty * factor).toFixed(6)),
                                  validation_status: 'valid',
                                  validation_message: null,
                              }
                            : c,
                    );
                }

                const newLineId = `ln_${item.id}_${unit.variant_unit_id ?? 'base'}_${Date.now().toString(36)}`;
                setActiveLineId(newLineId);
                return [
                    ...prev,
                    {
                        ...unitItem,
                        draft_line_id: newLineId,
                        variant_id: item.id,
                        barcode: null,
                        quantity: nextQty,
                        base_quantity: Number((nextQty * factor).toFixed(6)),
                        validation_status: 'valid',
                        validation_message: null,
                    },
                ];
            });

            if (!result.ok && result.error) setCartError(result.error);
            return result;
        },
        [warehouseId, getVariantDemandExcluding],
    );

    const addItem = useCallback(
        (item: PosCatalogItem, barcode?: string): { ok: boolean; error?: string } => {
            const availability = getEffectiveAvailability(item);
            if (!warehouseId || !availability.canSell) {
                const msg = `${item.name}: ${availability.label} — cannot add to cart.`;
                setCartError(msg);
                return { ok: false, error: msg };
            }

            const factor = Number(item.unit_conversion_factor || 1);
            const eligibleBase = Number(item.eligible_base_quantity ?? availability.eligible * factor);

            let result: { ok: boolean; error?: string } = { ok: true };

            setCart((prev) => {
                // Merge ONLY when variant, sales unit, conversion factor, price, and tier match
                const compatible = prev.find(
                    (c) =>
                        !c.is_price_overridden &&
                        (c.line_discount_type ?? 'none') === 'none' &&
                        c.variant_id === item.id &&
                        (c.variant_unit_id ?? null) === (item.variant_unit_id ?? null) &&
                        Number(c.unit_conversion_factor || 1) === factor &&
                        c.resolved_price === item.resolved_price &&
                        c.resolved_tier === item.resolved_tier &&
                        c.validation_status !== 'price_changed',
                );

                const otherDemand = getVariantDemandExcluding(prev, item.id, compatible?.draft_line_id);
                const nextQty = compatible ? Number((compatible.quantity + 1).toFixed(6)) : 1;
                const nextBaseDemand = otherDemand + nextQty * factor;

                if (nextBaseDemand > eligibleBase + 1e-6) {
                    const remainingBase = Math.max(0, eligibleBase - otherDemand);
                    const msg = `${item.name}: Exceeds eligible stock (${remainingBase} ${item.base_unit_short_name ?? item.unit_short_name} remaining across cart lines).`;
                    result = { ok: false, error: msg };
                    return prev;
                }

                setCartError(null);

                if (compatible) {
                    setActiveLineId(compatible.draft_line_id);
                    return prev.map((c) =>
                        c.draft_line_id === compatible.draft_line_id
                            ? {
                                  ...c,
                                  quantity: nextQty,
                                  base_quantity: Number((nextQty * factor).toFixed(6)),
                                  validation_status: 'valid',
                                  validation_message: null,
                              }
                            : c,
                    );
                }

                const newLineId = `ln_${item.id}_${item.variant_unit_id ?? 'base'}_${Date.now().toString(36)}`;
                setActiveLineId(newLineId);
                return [
                    ...prev,
                    {
                        ...item,
                        draft_line_id: newLineId,
                        variant_id: item.id,
                        barcode: barcode ?? null,
                        quantity: 1,
                        base_quantity: Number(factor.toFixed(6)),
                        validation_status: 'valid',
                        validation_message: null,
                    },
                ];
            });

            if (!result.ok && result.error) {
                setCartError(result.error);
            }

            return result;
        },
        [warehouseId, getVariantDemandExcluding],
    );

    const updateQuantity = useCallback(
        (lineId: string, rawValue: string | number): { ok: boolean; error?: string } => {
            const rawStr = String(rawValue).trim();
            const parsed = Number(rawStr);

            if (rawStr === '' || Number.isNaN(parsed) || parsed <= 0) {
                const msg = 'Quantity must be greater than zero.';
                setCartError(msg);
                return { ok: false, error: msg };
            }

            let outcome: { ok: boolean; error?: string } = { ok: true };

            setCart((prev) => {
                const line = prev.find((c) => c.draft_line_id === lineId);
                if (!line) return prev;

                const isPackaged = line.product_type === 'packaged';
                const allowDecimal = !isPackaged && Boolean(line.allow_decimal);
                const precision = allowDecimal ? Number(line.decimal_precision ?? 3) : 0;

                if (!allowDecimal && !Number.isInteger(parsed)) {
                    const msg = `${line.name}: Whole numbers only for packaged/integer units.`;
                    outcome = { ok: false, error: msg };
                    return prev.map((c) =>
                        c.draft_line_id === lineId
                            ? { ...c, validation_status: 'invalid_quantity', validation_message: msg }
                            : c,
                    );
                }

                if (allowDecimal && countDecimalPlaces(rawStr) > precision) {
                    const msg = `${line.name}: Maximum ${precision} decimal place(s) allowed.`;
                    outcome = { ok: false, error: msg };
                    return prev.map((c) =>
                        c.draft_line_id === lineId
                            ? { ...c, validation_status: 'invalid_quantity', validation_message: msg }
                            : c,
                    );
                }

                const factor = Number(line.unit_conversion_factor || 1);
                const eligibleBase = Number(line.eligible_base_quantity ?? Number(line.eligible_quantity ?? 0) * factor);
                const otherDemand = getVariantDemandExcluding(prev, line.variant_id, lineId);
                const nextBase = parsed * factor;

                if (otherDemand + nextBase > eligibleBase + 1e-6) {
                    const maxAllowed = Math.max(0, (eligibleBase - otherDemand) / factor);
                    const msg = `${line.name}: Exceeds eligible stock (max ${Number(maxAllowed.toFixed(precision))} ${line.unit_short_name}).`;
                    outcome = { ok: false, error: msg };
                    return prev.map((c) =>
                        c.draft_line_id === lineId
                            ? { ...c, validation_status: 'insufficient_stock', validation_message: msg }
                            : c,
                    );
                }

                setCartError(null);
                setActiveLineId(lineId);

                return prev.map((c) =>
                    c.draft_line_id === lineId
                        ? {
                              ...c,
                              quantity: parsed,
                              base_quantity: Number(nextBase.toFixed(6)),
                              validation_status: 'valid',
                              validation_message: null,
                          }
                        : c,
                );
            });

            if (!outcome.ok && outcome.error) setCartError(outcome.error);
            return outcome;
        },
        [getVariantDemandExcluding],
    );

    const stepQuantity = useCallback(
        (lineId: string, delta: number) => {
            const line = cart.find((c) => c.draft_line_id === lineId);
            if (!line) return;
            const next = Number((line.quantity + delta).toFixed(3));
            if (next <= 0) {
                setLastRemoved(line);
                setCart((prev) => prev.filter((c) => c.draft_line_id !== lineId));
                if (activeLineId === lineId) setActiveLineId(null);
                return;
            }
            updateQuantity(lineId, next);
        },
        [cart, activeLineId, updateQuantity],
    );

    const removeLine = useCallback(
        (lineId: string) => {
            const target = cart.find((c) => c.draft_line_id === lineId);
            if (target) setLastRemoved(target);
            setCart((prev) => prev.filter((c) => c.draft_line_id !== lineId));
            if (activeLineId === lineId) setActiveLineId(null);
        },
        [cart, activeLineId],
    );

    const undoRemove = useCallback(() => {
        if (!lastRemoved) return;
        setCart((prev) => [...prev, lastRemoved]);
        setActiveLineId(lastRemoved.draft_line_id);
        setLastRemoved(null);
    }, [lastRemoved]);

    const updateLineNotes = useCallback((lineId: string, notes: string) => {
        setCart((prev) =>
            prev.map((c) => (c.draft_line_id === lineId ? { ...c, notes: notes.slice(0, 500) } : c)),
        );
    }, []);

    const changeSalesUnit = useCallback(
        async (lineId: string, unit: PosUnitOption, nextCustomerId: string) => {
            const line = cart.find((c) => c.draft_line_id === lineId);
            if (!line) return;

            const factor = Number(unit.conversion_factor || 1);
            const nextQty = unit.allow_decimal ? line.quantity : Math.max(1, Math.floor(line.quantity));

            const candidateItems = cart.map((c) =>
                c.draft_line_id === lineId
                    ? {
                          draft_line_id: c.draft_line_id,
                          variant_id: c.variant_id,
                          variant_unit_id: unit.variant_unit_id,
                          barcode: c.barcode ?? null,
                          quantity: nextQty,
                          unit_price: null,
                          notes: c.notes ?? null,
                      }
                    : {
                          draft_line_id: c.draft_line_id,
                          variant_id: c.variant_id,
                          variant_unit_id: c.variant_unit_id ?? null,
                          barcode: c.barcode ?? null,
                          quantity: c.quantity,
                          unit_price: c.resolved_price,
                          notes: c.notes ?? null,
                      },
            );

            try {
                const res = await axios.post('/grocery/pos/draft/revalidate', {
                    customer_id: nextCustomerId ? Number(nextCustomerId) : null,
                    items: candidateItems,
                });
                const validated = res.data?.items ?? [];
                const updatedLine = validated.find((v: any) => v.draft_line_id === lineId);
                if (!updatedLine) return;

                setCart((prev) =>
                    prev.map((c) =>
                        c.draft_line_id === lineId
                            ? {
                                  ...c,
                                  variant_unit_id: unit.variant_unit_id,
                                  numerator: unit.numerator,
                                  denominator: unit.denominator,
                                  unit_conversion_factor: String(factor),
                                  unit_short_name: unit.unit_short_name,
                                  allow_decimal: unit.allow_decimal,
                                  decimal_precision: unit.decimal_precision,
                                  quantity: nextQty,
                                  base_quantity: Number((nextQty * factor).toFixed(6)),
                                  resolved_price: updatedLine.resolved_price,
                                  price_status: updatedLine.resolved_price !== null ? 'resolved' : 'price_not_configured',
                                  resolved_tier: updatedLine.pricing_tier ?? c.resolved_tier,
                                  validation_status: updatedLine.validation_status,
                                  validation_message: updatedLine.validation_message,
                              }
                            : c,
                    ),
                );
            } catch {
                setCartError('Failed to revalidate unit conversion and price.');
            }
        },
        [cart],
    );

    const buildServerItemsPayload = useCallback(
        (items: PosCartItem[]) =>
            items.map((c) => ({
                draft_line_id: c.draft_line_id,
                variant_id: c.variant_id,
                variant_unit_id: c.variant_unit_id ?? null,
                barcode: c.barcode ?? null,
                quantity: c.quantity,
                numerator: c.numerator ?? '1',
                denominator: c.denominator ?? '1',
                unit_price: c.resolved_price,
                original_unit_price: c.original_unit_price ?? c.resolved_price,
                is_price_overridden: Boolean(c.is_price_overridden),
                override_reason: c.override_reason ?? null,
                override_by: c.override_by ?? null,
                override_at: c.override_at ?? null,
                pricing_tier: c.resolved_tier === 'wholesale' ? 'wholesale' : 'retail',
                line_discount_type: c.line_discount_type ?? 'none',
                line_discount_input: Number(c.line_discount_input ?? 0),
                line_discount_reason_id: c.line_discount_reason_id ?? null,
                line_discount_reason: c.line_discount_reason ?? null,
                line_discount_note: c.line_discount_note ?? null,
                discount_approval_id: c.discount_approval_id ?? null,
                notes: c.notes ?? null,
            })),
        [],
    );

    const revalidateForCustomer = useCallback(
        async (nextCustomerId: string, nextPricingMode?: PosPricingMode) => {
            if (cart.length === 0) return;
            try {
                const res = await axios.post('/grocery/pos/draft/revalidate', {
                    customer_id: nextCustomerId ? Number(nextCustomerId) : null,
                    pricing_mode: nextPricingMode ?? pricingMode,
                    items: buildServerItemsPayload(cart),
                });
                const serverByLine = new Map<string, any>(
                    (res.data?.items ?? []).map((i: any) => [i.draft_line_id, i]),
                );

                // Never silently replace existing line prices; flag price_changed for explicit review
                setCart((prev) =>
                    prev.map((c) => {
                        const srv = serverByLine.get(c.draft_line_id);
                        if (!srv) return c;
                        if (srv.validation_status === 'price_changed') {
                            return {
                                ...c,
                                previous_price: c.resolved_price,
                                validation_status: 'price_changed',
                                validation_message: `New tier price ৳${srv.resolved_price} available (current ৳${c.resolved_price}). Click Apply to update.`,
                                notes: c.notes,
                            };
                        }
                        return {
                            ...c,
                            validation_status: srv.validation_status,
                            validation_message: srv.validation_message,
                        };
                    }),
                );
            } catch {
                setCartError('Could not revalidate cart for selected customer.');
            }
        },
        [cart, pricingMode, buildServerItemsPayload],
    );

    const applyLatestPrice = useCallback(
        async (lineId: string, activeCustomerId: string, activePricingMode?: PosPricingMode) => {
            const line = cart.find((c) => c.draft_line_id === lineId);
            if (!line) return;
            const res = await axios.post('/grocery/pos/draft/revalidate', {
                customer_id: activeCustomerId ? Number(activeCustomerId) : null,
                pricing_mode: activePricingMode ?? pricingMode,
                items: [
                    {
                        draft_line_id: line.draft_line_id,
                        variant_id: line.variant_id,
                        variant_unit_id: line.variant_unit_id ?? null,
                        quantity: line.quantity,
                        numerator: line.numerator ?? '1',
                        denominator: line.denominator ?? '1',
                        unit_price: null,
                    },
                ],
            });
            const srv = res.data?.items?.[0];
            if (!srv) return;
            setCart((prev) =>
                prev.map((c) =>
                    c.draft_line_id === lineId
                        ? {
                              ...c,
                              resolved_price: srv.resolved_price,
                              original_unit_price: srv.original_unit_price ?? srv.resolved_price,
                              previous_price: null,
                              is_price_overridden: false,
                              override_reason: null,
                              override_by: null,
                              override_at: null,
                              resolved_tier: srv.pricing_tier ?? c.resolved_tier,
                              price_source: srv.price_source ?? c.price_source,
                              validation_status: srv.validation_status,
                              validation_message: srv.validation_message,
                          }
                        : c,
                ),
            );
        },
        [cart, pricingMode],
    );

    const applyLinePriceOverride = useCallback(
        (
            lineId: string,
            data: {
                original_unit_price: string;
                overridden_unit_price: string;
                override_reason: string;
                override_by: number;
                override_at: string;
            },
        ) => {
            setCart((prev) =>
                prev.map((c) =>
                    c.draft_line_id === lineId
                        ? {
                              ...c,
                              original_unit_price: data.original_unit_price,
                              resolved_price: data.overridden_unit_price,
                              is_price_overridden: true,
                              override_reason: data.override_reason,
                              override_by: data.override_by,
                              override_at: data.override_at,
                              price_source: 'manual_override',
                              validation_status: 'valid',
                              validation_message: null,
                          }
                        : c,
                ),
            );
        },
        [],
    );

    const resetLinePriceOverride = useCallback(
        (lineId: string) => {
            void applyLatestPrice(lineId, customerId, pricingMode);
        },
        [applyLatestPrice, customerId, pricingMode],
    );

    const applyRepricedItems = useCallback(
        (serverItems: any[]) => {
            setCart(hydrateFromServerLines(serverItems));
        },
        [hydrateFromServerLines],
    );

    const reloadLatestDraft = useCallback(async () => {
        const res = await axios.get('/grocery/pos/draft', { params: { workspace_key: workspaceKey } });
        const draft = res.data?.draft;
        if (draft) {
            skipNextSaveRef.current = true;
            setCart(hydrateFromServerLines(draft.items ?? []));
            setDraftNotes(draft.notes ?? '');
            setDraftVersion(Number(draft.version ?? 1));
            setConflictMessage(null);
            setSyncStatus('saved');
        }
    }, [workspaceKey, hydrateFromServerLines]);

    const syncDiscountsWithServer = useCallback(
        async (
            nextCart: PosCartItem[],
            nextInvDiscount: PosInvoiceDiscountState,
        ): Promise<{ ok: boolean; error?: string }> => {
            try {
                const res = await axios.post('/grocery/pos/discounts/validate', {
                    customer_id: customerId ? Number(customerId) : null,
                    pricing_mode: pricingMode,
                    invoice_discount_type: nextInvDiscount.invoice_discount_type,
                    invoice_discount_input: Number(nextInvDiscount.invoice_discount_input || 0),
                    invoice_discount_reason_id: nextInvDiscount.invoice_discount_reason_id,
                    invoice_discount_reason: nextInvDiscount.invoice_discount_reason || null,
                    invoice_discount_note: nextInvDiscount.invoice_discount_note || null,
                    discount_approval_id: nextInvDiscount.discount_approval_id,
                    items: buildServerItemsPayload(nextCart),
                });
                const serverItems: any[] = res.data?.items ?? [];
                setCart(hydrateFromServerLines(serverItems));
                setTaxSummary(Array.isArray(res.data?.tax_summary_json) ? res.data.tax_summary_json : []);
                setInvoiceDiscount({
                    ...nextInvDiscount,
                    invoice_discount_amount: String(res.data?.invoice_discount_amount ?? '0.00'),
                    invoice_discount_error: res.data?.invoice_discount_error ?? null,
                    invoice_requires_approval: Boolean(res.data?.invoice_requires_approval),
                });
                return { ok: !res.data?.has_errors, error: res.data?.invoice_discount_error ?? undefined };
            } catch (err: any) {
                return { ok: false, error: err?.response?.data?.message ?? 'Failed to validate discount.' };
            }
        },
        [customerId, pricingMode, buildServerItemsPayload, hydrateFromServerLines],
    );

    const applyLineDiscount = useCallback(
        async (
            lineId: string,
            discount: {
                line_discount_type: PosDiscountType;
                line_discount_input: string;
                line_discount_reason_id: number | null;
                line_discount_reason: string | null;
                line_discount_note: string | null;
            },
        ): Promise<{ ok: boolean; error?: string }> => {
            const nextCart = cart.map((c) =>
                c.draft_line_id === lineId
                    ? {
                          ...c,
                          ...discount,
                          discount_approval_id: null,
                      }
                    : c,
            );
            setCart(nextCart);
            const res = await syncDiscountsWithServer(nextCart, invoiceDiscount);
            return res;
        },
        [cart, invoiceDiscount, syncDiscountsWithServer],
    );

    const applyInvoiceDiscount = useCallback(
        async (nextInv: Partial<PosInvoiceDiscountState>): Promise<{ ok: boolean; error?: string }> => {
            const merged: PosInvoiceDiscountState = {
                ...invoiceDiscount,
                ...nextInv,
                discount_approval_id: nextInv.discount_approval_id ?? null,
            };
            setInvoiceDiscount(merged);
            return syncDiscountsWithServer(cart, merged);
        },
        [cart, invoiceDiscount, syncDiscountsWithServer],
    );

    const bindDiscountApproval = useCallback(
        async (approvalId: number, target: DiscountApprovalTarget) => {
            if (target.scope === 'invoice') {
                const nextInv: PosInvoiceDiscountState = {
                    ...invoiceDiscount,
                    discount_approval_id: approvalId,
                };
                setInvoiceDiscount(nextInv);
                await syncDiscountsWithServer(cart, nextInv);
                return;
            }
            const nextCart = cart.map((c) =>
                c.draft_line_id === target.draft_line_id
                    ? { ...c, discount_approval_id: approvalId }
                    : c,
            );
            setCart(nextCart);
            await syncDiscountsWithServer(nextCart, invoiceDiscount);
        },
        [cart, invoiceDiscount, syncDiscountsWithServer],
    );

    const clearCart = useCallback(async () => {
        skipNextSaveRef.current = true;
        setCart([]);
        setDraftNotes('');
        setInvoiceDiscount(EMPTY_INVOICE_DISCOUNT);
        setTaxSummary([]);
        setActiveLineId(null);
        setLastRemoved(null);
        setCartError(null);
        setDraftVersion(0);
        setSyncStatus('idle');
        try {
            await axios.delete('/grocery/pos/draft', { params: { workspace_key: workspaceKey } });
        } catch {
            // Non-blocking
        }
    }, [workspaceKey]);

    const restoreCartSnapshot = useCallback(
        (snapshot: any, catalogItems: PosCatalogItem[]): number => {
            const rawItems = Array.isArray(snapshot?.items) ? snapshot.items : [];
            if (rawItems.length === 0) {
                return 0;
            }

            const restored: PosCartItem[] = rawItems.map((it: any, idx: number) => {
                const variantId = Number(it.variant_id || it.id || 0);
                const catalogMatch = catalogItems.find((c) => c.id === variantId);
                const base = catalogMatch ?? {
                    id: variantId,
                    variant_id: variantId,
                    product_id: Number(it.product_id || 0),
                    sku: String(it.sku || ''),
                    name: String(it.name || `Item #${variantId}`),
                    name_bn: it.name_bn ?? null,
                    variant_name: it.variant_name ?? '',
                    product_type: it.product_type ?? 'standard',
                    unit_short_name: it.unit_short_name ?? 'pcs',
                    base_unit_short_name: it.base_unit_short_name ?? it.unit_short_name ?? 'pcs',
                    allow_decimal: Boolean(it.allow_decimal),
                    unit_conversion_factor: String(it.unit_conversion_factor ?? '1'),
                    numerator: String(it.numerator ?? '1'),
                    denominator: String(it.denominator ?? '1'),
                    variant_unit_id: it.variant_unit_id ?? null,
                    resolved_price: String(it.unit_price ?? it.resolved_price ?? '0'),
                    base_price: String(it.base_price ?? it.unit_price ?? '0'),
                    price_source: it.price_source ?? 'held_snapshot',
                    eligible_quantity: Number(it.eligible_quantity ?? 999999),
                    eligible_base_quantity: Number(it.eligible_base_quantity ?? 999999),
                    tax_rate_percent: String(it.tax_rate_percent ?? '0'),
                    tax_inclusive: Boolean(it.tax_inclusive),
                    units: it.units ?? [],
                };

                const qty = Number(it.quantity || 1);
                const unitPrice = String(it.unit_price ?? it.resolved_price ?? base.resolved_price ?? '0');

                return {
                    ...base,
                    variant_id: variantId,
                    draft_line_id: String(it.draft_line_id || it.line_id || `held-${variantId}-${idx}-${Date.now()}`),
                    variant_unit_id: it.variant_unit_id ?? base.variant_unit_id ?? null,
                    unit_short_name: it.unit_short_name ?? base.unit_short_name ?? 'pcs',
                    unit_conversion_factor: String(it.unit_conversion_factor ?? base.unit_conversion_factor ?? '1'),
                    quantity: qty,
                    resolved_price: unitPrice,
                    base_price: String(it.base_price ?? unitPrice),
                    is_price_overridden: Boolean(it.is_price_overridden),
                    override_price: it.override_price ?? null,
                    line_discount_type: it.line_discount_type ?? 'none',
                    line_discount_input: String(it.line_discount_input ?? '0'),
                    line_discount_amount: String(it.line_discount_amount ?? '0'),
                    line_notes: it.line_notes ?? null,
                } as unknown as PosCartItem;
            });

            setCart(restored);
            setDraftNotes(String(snapshot?.draft_notes ?? ''));
            if (snapshot?.invoice_discount) {
                setInvoiceDiscount(snapshot.invoice_discount);
            } else {
                setInvoiceDiscount(EMPTY_INVOICE_DISCOUNT);
            }
            setActiveLineId(restored[0]?.draft_line_id ?? null);
            setCartError(null);
            return restored.length;
        },
        [],
    );

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + computeLineSubtotal(item.quantity, item.resolved_price), 0),
        [cart],
    );

    const totalProductDiscounts = useMemo(
        () => cart.reduce((sum, item) => sum + Number(item.line_discount_amount ?? 0), 0),
        [cart],
    );

    const subtotalAfterProductDiscounts = useMemo(
        () => Math.max(0, Math.round((subtotal - totalProductDiscounts) * 100) / 100),
        [subtotal, totalProductDiscounts],
    );

    const invoiceDiscountAmountNum = useMemo(
        () => Number(invoiceDiscount.invoice_discount_amount ?? 0),
        [invoiceDiscount.invoice_discount_amount],
    );

    const totalDiscountSavings = useMemo(
        () => Math.round((totalProductDiscounts + invoiceDiscountAmountNum) * 100) / 100,
        [totalProductDiscounts, invoiceDiscountAmountNum],
    );

    const finalBeforeTax = useMemo(
        () => Math.max(0, Math.round((subtotalAfterProductDiscounts - invoiceDiscountAmountNum) * 100) / 100),
        [subtotalAfterProductDiscounts, invoiceDiscountAmountNum],
    );

    const includedTaxTotal = useMemo(
        () => Math.round(cart.reduce((sum, item) => sum + Number(item.included_tax_amount ?? 0), 0) * 100) / 100,
        [cart],
    );

    const additionalTaxTotal = useMemo(
        () => Math.round(cart.reduce((sum, item) => sum + Number(item.additional_tax_amount ?? 0), 0) * 100) / 100,
        [cart],
    );

    const totalTax = useMemo(
        () => Math.round((includedTaxTotal + additionalTaxTotal) * 100) / 100,
        [includedTaxTotal, additionalTaxTotal],
    );

    const netSalesExcludingTax = useMemo(
        () => Math.max(0, Math.round((finalBeforeTax - includedTaxTotal) * 100) / 100),
        [finalBeforeTax, includedTaxTotal],
    );

    const finalPayableTotal = useMemo(
        () => Math.round((finalBeforeTax + additionalTaxTotal) * 100) / 100,
        [finalBeforeTax, additionalTaxTotal],
    );

    const hasValidationErrors = useMemo(
        () =>
            cart.some((item) => item.validation_status !== 'valid') ||
            Boolean(invoiceDiscount.invoice_discount_error),
        [cart, invoiceDiscount.invoice_discount_error],
    );

    return {
        workspaceKey,
        cart,
        activeLineId,
        setActiveLineId,
        draftNotes,
        setDraftNotes,
        invoiceDiscount,
        draftVersion,
        syncStatus,
        cartError,
        setCartError,
        lastRemoved,
        conflictMessage,
        subtotal,
        totalProductDiscounts,
        subtotalAfterProductDiscounts,
        invoiceDiscountAmount: invoiceDiscountAmountNum,
        totalDiscountSavings,
        finalBeforeTax,
        includedTaxTotal,
        additionalTaxTotal,
        totalTax,
        netSalesExcludingTax,
        finalPayableTotal,
        taxSummary,
        hasValidationErrors,
        applyLineDiscount,
        applyInvoiceDiscount,
        bindDiscountApproval,
        addItem,
        addItemWithUnitAndQty,
        updateQuantity,
        stepQuantity,
        removeLine,
        undoRemove,
        updateLineNotes,
        changeSalesUnit,
        revalidateForCustomer,
        applyLatestPrice,
        applyLinePriceOverride,
        resetLinePriceOverride,
        applyRepricedItems,
        buildServerItemsPayload,
        reloadLatestDraft,
        clearCart,
        restoreCartSnapshot,
    };
}
