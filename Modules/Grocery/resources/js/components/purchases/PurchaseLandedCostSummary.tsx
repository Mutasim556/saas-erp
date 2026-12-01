import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
    grossMerchandise: string | number;
    lineDiscounts: string | number;
    invoiceDiscount: string | number;
    netMerchandise: string | number;
    recoverableTax: string | number;
    nonrecoverableTax: string | number;
    capitalizableExpenses: string | number;
    operatingExpenses: string | number;
    supplierObligation: string | number;
    thirdPartyObligation: string | number;
    landedAcquisitionValue: string | number;
}

const fmt = (v: string | number) => `৳ ${Number(v || 0).toFixed(2)}`;

export function PurchaseLandedCostSummary(props: Props) {
    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-base">Landed Cost & Financial Summary (ক্রয় ব্যয় সারসংক্ষেপ)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Gross Merchandise:</span>
                    <span>{fmt(props.grossMerchandise)}</span>
                </div>
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Line Discounts:</span>
                    <span>- {fmt(props.lineDiscounts)}</span>
                </div>
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Invoice Discount:</span>
                    <span>- {fmt(props.invoiceDiscount)}</span>
                </div>
                <div className="flex justify-between font-medium border-t pt-1.5">
                    <span>Net Merchandise:</span>
                    <span>{fmt(props.netMerchandise)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Recoverable Tax:</span>
                    <span>{fmt(props.recoverableTax)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Nonrecoverable Tax:</span>
                    <span>{fmt(props.nonrecoverableTax)}</span>
                </div>
                <div className="flex justify-between text-blue-600 dark:text-blue-400">
                    <span>Capitalizable Expenses:</span>
                    <span>{fmt(props.capitalizableExpenses)}</span>
                </div>
                <div className="flex justify-between text-amber-600 dark:text-amber-400">
                    <span>Operating Expenses (Excluded from Stock):</span>
                    <span>{fmt(props.operatingExpenses)}</span>
                </div>
                <div className="flex justify-between font-semibold border-t pt-2">
                    <span>Supplier Invoice Obligation:</span>
                    <span>{fmt(props.supplierObligation)}</span>
                </div>
                <div className="flex justify-between font-medium text-muted-foreground">
                    <span>Third-Party Obligation:</span>
                    <span>{fmt(props.thirdPartyObligation)}</span>
                </div>
                <div className="flex justify-between font-bold text-teal-600 dark:text-teal-400 border-t pt-2">
                    <span>Total Landed Acquisition Value:</span>
                    <span>{fmt(props.landedAcquisitionValue)}</span>
                </div>
            </CardContent>
        </Card>
    );
}
