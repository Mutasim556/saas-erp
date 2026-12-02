import axios from 'axios';
import { Calculator, Layers, Package, Scale } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { getCategoryColor, getCategoryIcon } from '../../lib/category-icons';
import {
    computeLineSubtotal,
    getDisplayVariant,
    type PosCatalogItem,
    type PosUnitOption,
} from './PosTypes';

interface POSSalesUnitDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    item: PosCatalogItem | null;
    customerId: string;
    initialVariantUnitId?: number | null;
    initialQuantity?: number;
    isEditingExistingLine?: boolean;
    onConfirm: (selectedUnit: PosUnitOption, quantity: number) => void;
}

export function POSSalesUnitDialog({
    open,
    onOpenChange,
    item,
    customerId,
    initialVariantUnitId = null,
    initialQuantity = 1,
    isEditingExistingLine = false,
    onConfirm,
}: POSSalesUnitDialogProps) {
    const units = useMemo<PosUnitOption[]>(() => {
        if (!item) return [];
        if (item.available_units && item.available_units.length > 0) {
            return item.available_units;
        }
        return [
            {
                variant_unit_id: item.variant_unit_id ?? null,
                unit_id: 0,
                unit_short_name: item.unit_short_name,
                unit_name: item.unit_short_name,
                numerator: item.numerator ?? '1',
                denominator: item.denominator ?? '1',
                conversion_factor: item.unit_conversion_factor ?? '1',
                allow_decimal: Boolean(item.allow_decimal),
                decimal_precision: Number(item.decimal_precision ?? 0),
                resolved_price: item.resolved_price,
                price_status: item.price_status,
            },
        ];
    }, [item]);

    const [selectedUnitKey, setSelectedUnitKey] = useState<string>('base');
    const [quantity, setQuantity] = useState<string>(String(initialQuantity));
    const [amountInput, setAmountInput] = useState<string>('');
    const [amountResult, setAmountResult] = useState<any>(null);
    const [amountError, setAmountError] = useState<string | null>(null);
    const [calculatingAmount, setCalculatingAmount] = useState(false);

    useEffect(() => {
        if (!open || !item) return;
        setSelectedUnitKey(initialVariantUnitId ? String(initialVariantUnitId) : 'base');
        setQuantity(String(initialQuantity));
        setAmountInput('');
        setAmountResult(null);
        setAmountError(null);
    }, [open, item, initialVariantUnitId, initialQuantity]);

    const selectedUnit = useMemo(
        () => units.find((u) => (u.variant_unit_id ? String(u.variant_unit_id) : 'base') === selectedUnitKey) ?? units[0],
        [units, selectedUnitKey],
    );

    if (!item || !selectedUnit) return null;

    const factor = Number(selectedUnit.conversion_factor || 1);
    const eligibleBase = Number(item.eligible_base_quantity ?? item.eligible_quantity ?? 0);
    const maxWholeInUnit = Math.floor(eligibleBase / factor);
    const remainderBase = Number((eligibleBase - maxWholeInUnit * factor).toFixed(3));
    const unitPrice = selectedUnit.resolved_price ?? item.resolved_price;
    const hasUnitPrice = (selectedUnit.price_status ?? item.price_status) === 'resolved' && unitPrice !== null;
    const isLooseDecimal = item.product_type === 'loose' && selectedUnit.allow_decimal;
    const numericQty = Number(quantity) || 0;
    const baseEquivalent = Number((numericQty * factor).toFixed(selectedUnit.allow_decimal ? 3 : 0));
    const lineSubtotal = computeLineSubtotal(numericQty, hasUnitPrice ? unitPrice : null);
    const exceedsStock = baseEquivalent > eligibleBase + 1e-6;

    const quickQuantities = isLooseDecimal
        ? selectedUnit.unit_type === 'weight' || selectedUnit.unit_type === 'volume'
            ? [0.25, 0.5, 1, 2, 5]
            : [1, 2, 4, 6, 12]
        : [1, 2, 4, 6, 12];

    const handleUnitSelect = async (unit: PosUnitOption) => {
        const nextKey = unit.variant_unit_id ? String(unit.variant_unit_id) : 'base';
        setSelectedUnitKey(nextKey);
        setAmountResult(null);
        setAmountError(null);

        if (isEditingExistingLine && selectedUnit) {
            try {
                const res = await axios.post('/grocery/pos/units/convert-line', {
                    variant_id: item.id,
                    from_variant_unit_id: selectedUnit.variant_unit_id,
                    to_variant_unit_id: unit.variant_unit_id,
                    quantity: numericQty > 0 ? numericQty : 1,
                    customer_id: customerId ? Number(customerId) : null,
                });
                if (res.data?.representable && res.data?.equivalent_quantity) {
                    setQuantity(String(res.data.equivalent_quantity));
                    return;
                }
            } catch {
                // Fallback to manual entry
            }
        }
        if (!unit.allow_decimal && !Number.isInteger(numericQty)) {
            setQuantity('1');
        }
    };

    const handleCalculateByAmount = async () => {
        const amt = Number(amountInput);
        if (!amt || amt <= 0) {
            setAmountError('Enter a positive BDT amount.');
            return;
        }
        setCalculatingAmount(true);
        setAmountError(null);
        try {
            const res = await axios.post('/grocery/pos/units/calculate-by-amount', {
                variant_id: item.id,
                variant_unit_id: selectedUnit.variant_unit_id,
                requested_amount: amt,
                customer_id: customerId ? Number(customerId) : null,
            });
            if (!res.data?.allowed) {
                setAmountError(res.data?.message || 'Sell-by-amount is not available for this unit.');
                setAmountResult(null);
                return;
            }
            setAmountResult(res.data);
            setQuantity(String(res.data.rounded_quantity));
        } catch (err: any) {
            setAmountError(err?.response?.data?.message || 'Failed to calculate quantity by amount.');
        } finally {
            setCalculatingAmount(false);
        }
    };

    const CategoryIcon = getCategoryIcon(item.category_icon);
    const colorScheme = getCategoryColor(item.category_color);
    const variantLabel = getDisplayVariant(item);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={isEditingExistingLine ? 'Change Sales Unit & Quantity' : 'Select Sales Unit & Quantity'}
            subtitle={`${item.name}${item.name_bn ? ` (${item.name_bn})` : ''} · ${item.sku}`}
            icon={
                item.image_path ? (
                    <img src={`/storage/${item.image_path}`} alt={item.name} className="h-8 w-8 rounded-lg object-cover" />
                ) : (
                    <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg', colorScheme.iconClass)}>
                        <CategoryIcon className="h-4 w-4" />
                    </div>
                )
            }
            footer={
                <div className="flex w-full items-center justify-between gap-3">
                    <div className="text-xs text-muted-foreground">
                        Base equiv: <span className="font-mono font-semibold text-foreground">{baseEquivalent} {item.base_unit_short_name ?? item.unit_short_name}</span>
                    </div>
                    <div className="flex gap-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={!hasUnitPrice || numericQty <= 0 || exceedsStock}
                            onClick={() => {
                                onConfirm(selectedUnit, numericQty);
                                onOpenChange(false);
                            }}
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                            {isEditingExistingLine ? 'Update Line' : 'Add to Cart'} · ৳{lineSubtotal.toLocaleString()}
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="space-y-4">
                {/* Product Context Pills */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    {variantLabel && <Badge variant="secondary">{variantLabel}</Badge>}
                    <Badge variant="outline" className="capitalize">{item.product_type}</Badge>
                    <Badge variant="outline" className="capitalize">{item.resolved_tier} tier</Badge>
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        {factor > 1
                            ? `${maxWholeInUnit} full ${selectedUnit.unit_short_name} (+${remainderBase} ${item.base_unit_short_name ?? 'unit'} equiv)`
                            : `${eligibleBase} ${item.base_unit_short_name ?? item.unit_short_name} eligible`}
                    </Badge>
                </div>

                {/* Sales Unit Cards */}
                <div className="space-y-1.5">
                    <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Layers className="h-3.5 w-3.5" /> Authorized Sales Units
                    </Label>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {units.map((u) => {
                            const key = u.variant_unit_id ? String(u.variant_unit_id) : 'base';
                            const active = key === selectedUnitKey;
                            const uPrice = u.resolved_price ?? null;
                            const uHasPrice = u.price_status === 'resolved' && uPrice !== null;
                            const uFactor = Number(u.conversion_factor || 1);
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => handleUnitSelect(u)}
                                    className={cn(
                                        'flex flex-col items-start rounded-xl border p-3 text-left transition-all',
                                        active
                                            ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/30'
                                            : 'border-border hover:border-emerald-500/40 hover:bg-muted/40',
                                    )}
                                >
                                    <div className="flex w-full items-center justify-between">
                                        <span className="font-semibold text-sm">{u.unit_name} ({u.unit_short_name})</span>
                                        <Package className="h-3.5 w-3.5 text-muted-foreground" />
                                    </div>
                                    <div className="mt-1 text-[11px] text-muted-foreground">
                                        {uFactor === 1 ? 'Base unit' : `1 ${u.unit_short_name} = ${uFactor} ${item.base_unit_short_name ?? 'base'}`}
                                    </div>
                                    <div className="mt-2 font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                        {uHasPrice ? `৳${Number(uPrice).toLocaleString()}` : 'Price not set'}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Quantity & Quick Chips */}
                <div className="grid gap-4 rounded-xl border bg-muted/20 p-3.5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label className="flex items-center gap-1.5 text-xs font-semibold">
                            <Scale className="h-3.5 w-3.5 text-indigo-500" />
                            Quantity ({selectedUnit.unit_short_name})
                        </Label>
                        <Input
                            type="number"
                            step={selectedUnit.allow_decimal ? `0.${'0'.repeat(Math.max(0, selectedUnit.decimal_precision - 1))}1` : '1'}
                            min="0.001"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            className="h-10 bg-background font-mono text-base font-semibold"
                        />
                        {exceedsStock && (
                            <p className="text-[11px] font-medium text-rose-600">
                                Exceeds eligible warehouse stock ({eligibleBase} {item.base_unit_short_name ?? 'base'}).
                            </p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs font-semibold">Quick Quantities</Label>
                        <div className="flex flex-wrap gap-1.5">
                            {quickQuantities.map((q) => {
                                const disabled = q * factor > eligibleBase + 1e-6;
                                return (
                                    <Button
                                        key={q}
                                        type="button"
                                        size="sm"
                                        variant={Number(quantity) === q ? 'default' : 'outline'}
                                        disabled={disabled}
                                        onClick={() => setQuantity(String(q))}
                                        className="h-8 px-2.5 font-mono text-xs"
                                    >
                                        {q} {selectedUnit.unit_short_name}
                                    </Button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Sell by Monetary Amount (Loose Decimal Products Only) */}
                {isLooseDecimal && hasUnitPrice && (
                    <div className="space-y-2.5 rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5">
                        <div className="flex items-center justify-between">
                            <Label className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                                <Calculator className="h-3.5 w-3.5" />
                                Sell by Monetary Amount (BDT)
                            </Label>
                            <span className="text-[11px] text-muted-foreground">Rounds down to permitted increment</span>
                        </div>
                        <div className="flex gap-2">
                            <Input
                                type="number"
                                step="1"
                                min="1"
                                placeholder="e.g. 100"
                                value={amountInput}
                                onChange={(e) => setAmountInput(e.target.value)}
                                className="h-9 bg-background font-mono text-sm"
                            />
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={calculatingAmount}
                                onClick={handleCalculateByAmount}
                                className="h-9 shrink-0"
                            >
                                {calculatingAmount ? 'Calculating...' : 'Calculate Qty'}
                            </Button>
                        </div>
                        {amountError && <p className="text-xs text-rose-600">{amountError}</p>}
                        {amountResult && (
                            <div className="grid grid-cols-3 gap-2 rounded-lg border bg-background p-2.5 text-[11px]">
                                <div>
                                    <span className="text-muted-foreground">Rounded Qty</span>
                                    <div className="font-mono font-bold">{amountResult.rounded_quantity} {amountResult.unit_short_name}</div>
                                </div>
                                <div>
                                    <span className="text-muted-foreground">Actual Amount</span>
                                    <div className="font-mono font-bold text-emerald-600">৳{amountResult.actual_amount}</div>
                                </div>
                                <div>
                                    <span className="text-muted-foreground">Rounding Diff</span>
                                    <div className="font-mono font-semibold">৳{amountResult.rounding_difference}</div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </FinancialWorkspaceDialog>
    );
}
