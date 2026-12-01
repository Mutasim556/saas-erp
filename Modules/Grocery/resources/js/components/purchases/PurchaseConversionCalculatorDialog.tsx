import React, { useMemo, useState } from 'react';
import { Calculator, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
    unitName?: string;
    baseUnitName?: string;
    numerator?: number | string;
    denominator?: number | string;
    initialQuantity?: number | string;
    initialUnitPrice?: number | string;
    onApply?: (values: {
        quantity: string;
        unit_purchase_price: string;
        measured_weight_gross?: string;
        measured_weight_tare?: string;
    }) => void;
}

export function PurchaseConversionCalculatorDialog({
    unitName = 'Purchase Unit',
    baseUnitName = 'Base Unit',
    numerator = 1,
    denominator = 1,
    initialQuantity = '1',
    initialUnitPrice = '0',
    onApply,
}: Props) {
    const [open, setOpen] = useState(false);
    const [useMeasuredWeight, setUseMeasuredWeight] = useState(false);
    const [qty, setQty] = useState(String(initialQuantity || '1'));
    const [gross, setGross] = useState(String(initialQuantity || '1'));
    const [tare, setTare] = useState('0');
    const [unitPrice, setUnitPrice] = useState(String(initialUnitPrice || '0'));

    const num = Number(numerator) || 1;
    const den = Number(denominator) || 1;

    const computed = useMemo(() => {
        const effectiveQty = useMeasuredWeight
            ? Math.max(0, (Number(gross) || 0) - (Number(tare) || 0))
            : Math.max(0, Number(qty) || 0);
        const ratio = den > 0 ? num / den : 1;
        const baseQty = effectiveQty * ratio;
        const price = Math.max(0, Number(unitPrice) || 0);
        const lineTotal = effectiveQty * price;
        const normalizedBaseCost = baseQty > 0 ? lineTotal / baseQty : 0;

        return {
            effectiveQty,
            baseQty,
            lineTotal,
            normalizedBaseCost,
        };
    }, [useMeasuredWeight, gross, tare, qty, num, den, unitPrice]);

    const handleApply = () => {
        if (!onApply) return;
        onApply({
            quantity: computed.effectiveQty.toFixed(6),
            unit_purchase_price: (Number(unitPrice) || 0).toFixed(6),
            ...(useMeasuredWeight
                ? {
                      measured_weight_gross: (Number(gross) || 0).toFixed(6),
                      measured_weight_tare: (Number(tare) || 0).toFixed(6),
                  }
                : {}),
        });
        setOpen(false);
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="gap-1.5">
                    <Calculator className="h-3.5 w-3.5" />
                    <span>Calculator / ক্যালকুলেটর</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Scale className="h-4 w-4 text-primary" />
                        Purchase Conversion Calculator (ক্রয় রূপান্তর)
                    </DialogTitle>
                    <DialogDescription>
                        Exact ratio: {num} / {den} ({unitName} → {baseUnitName})
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2">
                    <div className="flex items-center justify-between rounded-md border p-2.5 text-sm">
                        <span>Measured Weight Mode (ওজন পরিমাপ)</span>
                        <Button
                            type="button"
                            variant={useMeasuredWeight ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setUseMeasuredWeight((v) => !v)}
                        >
                            {useMeasuredWeight ? 'On' : 'Off'}
                        </Button>
                    </div>

                    {useMeasuredWeight ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label>Gross Weight (মোট ওজন)</Label>
                                <Input
                                    type="number"
                                    step="0.000001"
                                    min="0"
                                    value={gross}
                                    onChange={(e) => setGross(e.target.value)}
                                />
                            </div>
                            <div>
                                <Label>Tare Weight (পাত্রের ওজন)</Label>
                                <Input
                                    type="number"
                                    step="0.000001"
                                    min="0"
                                    value={tare}
                                    onChange={(e) => setTare(e.target.value)}
                                />
                            </div>
                        </div>
                    ) : (
                        <div>
                            <Label>Quantity ({unitName})</Label>
                            <Input
                                type="number"
                                step="0.000001"
                                min="0"
                                value={qty}
                                onChange={(e) => setQty(e.target.value)}
                            />
                        </div>
                    )}

                    <div>
                        <Label>Unit Purchase Price (BDT / {unitName})</Label>
                        <Input
                            type="number"
                            step="0.000001"
                            min="0"
                            value={unitPrice}
                            onChange={(e) => setUnitPrice(e.target.value)}
                        />
                    </div>

                    <div className="space-y-1.5 rounded-md bg-muted/50 p-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Effective Qty:</span>
                            <span className="font-medium">{computed.effectiveQty.toFixed(6)} {unitName}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Base Quantity (বেস পরিমাণ):</span>
                            <span className="font-medium">{computed.baseQty.toFixed(6)} {baseUnitName}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Line Total (মোট মূল্য):</span>
                            <span className="font-medium">৳ {computed.lineTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-1.5">
                            <span className="text-muted-foreground">Normalized Base Cost (প্রতি {baseUnitName}):</span>
                            <span className="font-semibold text-primary">
                                ৳ {computed.normalizedBaseCost.toFixed(6)}
                            </span>
                        </div>
                    </div>

                    {onApply && (
                        <div className="flex justify-end">
                            <Button type="button" onClick={handleApply}>
                                Apply to Line
                            </Button>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
