import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Plus, Save, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { PurchaseConversionCalculatorDialog } from '../../components/purchases/PurchaseConversionCalculatorDialog';
import { PurchaseLandedCostSummary } from '../../components/purchases/PurchaseLandedCostSummary';

interface VariantUnitOption {
    id: number;
    unit_id: number;
    numerator: string;
    denominator: string;
    is_default_purchase_unit?: boolean;
    unit?: { id: number; short_name: string } | null;
}

interface VariantOption {
    id: number;
    name: string;
    sku: string;
    product?: { id: number; name: string; code?: string } | null;
    base_unit?: { short_name: string } | null;
    variant_units?: VariantUnitOption[];
}

interface ExpenseCategoryOption {
    id: number;
    code: string;
    name: string;
    default_cost_treatment: string;
    default_allocation_method: string;
}

interface Props {
    suppliers: { id: number; name: string; supplier_code: string }[];
    shops: { id: number; name: string }[];
    warehouses: { id: number; name: string; code: string }[];
    variants: VariantOption[];
    expenseCategories?: ExpenseCategoryOption[];
    nextInvoiceNumber: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Purchase List', href: '/grocery/purchases' },
    { title: 'New Purchase', href: '/grocery/purchases/create' },
];

export default function PurchaseCreate({
    suppliers,
    shops = [],
    warehouses,
    variants = [],
    expenseCategories = [],
    nextInvoiceNumber,
}: Props) {
    const [variantSearch, setVariantSearch] = useState('');

    const filteredVariants = useMemo(() => {
        const q = variantSearch.trim().toLowerCase();
        if (!q) return variants;
        return variants.filter(
            (v) =>
                v.sku.toLowerCase().includes(q) ||
                v.name.toLowerCase().includes(q) ||
                (v.product?.name ?? '').toLowerCase().includes(q),
        );
    }, [variants, variantSearch]);

    const { data, setData, post, processing } = useForm({
        supplier_id: suppliers[0]?.id ? String(suppliers[0].id) : '',
        supplier_invoice_number: '',
        purchasing_shop_id: shops[0]?.id ? String(shops[0].id) : '',
        receiving_warehouse_id: warehouses[0]?.id ? String(warehouses[0].id) : '',
        invoice_date: new Date().toISOString().slice(0, 10),
        due_date: '',
        payment_arrangement: 'credit',
        notes: '',
        invoice_discount_type: 'none',
        invoice_discount_input: '0',
        tax_calculation_mode: 'exclusive',
        tax_rate_percent: '0',
        tax_recoverability: 'nonrecoverable',
        items: [] as {
            variant_id: string;
            variant_unit_id: string;
            quantity: string;
            bonus_quantity: string;
            unit_purchase_price: string;
            discount_type: string;
            discount_input: string;
            batch_number: string;
            expiry_date: string;
        }[],
        expenses: [] as {
            expense_category_id: string;
            amount: string;
            billing_source_type: string;
            cost_treatment: string;
            allocation_method: string;
        }[],
    });

    const addLine = () => {
        const first = filteredVariants[0] ?? variants[0];
        if (!first) return;
        const defaultVu = first.variant_units?.find((u) => u.is_default_purchase_unit) ?? first.variant_units?.[0];
        setData('items', [
            ...data.items,
            {
                variant_id: String(first.id),
                variant_unit_id: defaultVu ? String(defaultVu.id) : '',
                quantity: '1',
                bonus_quantity: '0',
                unit_purchase_price: '0',
                discount_type: 'none',
                discount_input: '0',
                batch_number: '',
                expiry_date: '',
            },
        ]);
    };

    const removeLine = (idx: number) => {
        setData('items', data.items.filter((_, i) => i !== idx));
    };

    const updateLine = (idx: number, field: string, value: string) => {
        const next = [...data.items];
        next[idx] = { ...next[idx], [field]: value };
        if (field === 'variant_id') {
            const v = variants.find((item) => String(item.id) === value);
            const defaultVu = v?.variant_units?.find((u) => u.is_default_purchase_unit) ?? v?.variant_units?.[0];
            next[idx].variant_unit_id = defaultVu ? String(defaultVu.id) : '';
        }
        setData('items', next);
    };

    const addExpense = () => {
        if (expenseCategories.length === 0) return;
        const cat = expenseCategories[0];
        setData('expenses', [
            ...data.expenses,
            {
                expense_category_id: String(cat.id),
                amount: '0',
                billing_source_type: 'third_party',
                cost_treatment: cat.default_cost_treatment || 'capitalizable',
                allocation_method: cat.default_allocation_method || 'proportional_net_value',
            },
        ]);
    };

    const removeExpense = (idx: number) => {
        setData('expenses', data.expenses.filter((_, i) => i !== idx));
    };

    const updateExpense = (idx: number, field: string, value: string) => {
        const next = [...data.expenses];
        next[idx] = { ...next[idx], [field]: value };
        setData('expenses', next);
    };

    const liveTotals = useMemo(() => {
        let gross = 0;
        let lineDisc = 0;
        for (const item of data.items) {
            const qty = Number(item.quantity) || 0;
            const rate = Number(item.unit_purchase_price) || 0;
            const g = qty * rate;
            const dIn = Number(item.discount_input) || 0;
            let d = 0;
            if (item.discount_type === 'fixed') d = dIn;
            else if (item.discount_type === 'percentage') d = (g * dIn) / 100;
            else if (item.discount_type === 'per_unit') d = qty * dIn;
            gross += g;
            lineDisc += Math.min(g, d);
        }
        const afterLine = Math.max(0, gross - lineDisc);
        const invDIn = Number(data.invoice_discount_input) || 0;
        const invDisc =
            data.invoice_discount_type === 'fixed'
                ? Math.min(afterLine, invDIn)
                : data.invoice_discount_type === 'percentage'
                  ? Math.min(afterLine, (afterLine * invDIn) / 100)
                  : 0;
        const net = Math.max(0, afterLine - invDisc);
        const ratePct = Number(data.tax_rate_percent) || 0;
        let recTax = 0;
        let nonRecTax = 0;
        let netBase = net;
        if (ratePct > 0 && data.tax_recoverability !== 'exempt') {
            const tax =
                data.tax_calculation_mode === 'inclusive'
                    ? net - net / (1 + ratePct / 100)
                    : (net * ratePct) / 100;
            if (data.tax_calculation_mode === 'inclusive') netBase = net - tax;
            if (data.tax_recoverability === 'recoverable') recTax = tax;
            else nonRecTax = tax;
        }
        let capExp = 0;
        let opExp = 0;
        let supExp = 0;
        let thirdExp = 0;
        for (const exp of data.expenses) {
            const amt = Number(exp.amount) || 0;
            if (exp.billing_source_type === 'supplier_billed') supExp += amt;
            else if (exp.billing_source_type === 'third_party') thirdExp += amt;
            if (exp.cost_treatment === 'operating') opExp += amt;
            else capExp += amt;
        }
        return {
            gross,
            lineDisc,
            invDisc,
            net: netBase,
            recTax,
            nonRecTax,
            capExp,
            opExp,
            supplierObligation: netBase + recTax + nonRecTax + supExp,
            thirdPartyObligation: thirdExp,
            landedValue: netBase + nonRecTax + capExp,
        };
    }, [data]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/purchases');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Purchase" />

            <form onSubmit={submit} className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="New Purchase Invoice"
                    description="Record supplier invoice header, unit conversions, batch/expiry layers, discounts, tax, and landed cost expenses."
                    icon={ShoppingBag}
                    accent="amber"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            {nextInvoiceNumber}
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" type="button" asChild>
                                <Link href="/grocery/purchases">
                                    <ArrowLeft className="mr-2 h-4 w-4" />
                                    Cancel
                                </Link>
                            </Button>
                            <Button type="submit" size="sm" disabled={processing} className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <Save className="mr-2 h-4 w-4" />
                                {processing ? 'Saving...' : 'Save Draft'}
                            </Button>
                        </>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">1. Supplier & Invoice Information</CardTitle>
                                <CardDescription>Select supplier, receiving warehouse, dates, and payment terms.</CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label>Supplier</Label>
                                    <Select value={data.supplier_id} onValueChange={(v) => setData('supplier_id', v)}>
                                        <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                                        <SelectContent>
                                            {suppliers.map((s) => (
                                                <SelectItem key={s.id} value={String(s.id)}>
                                                    {s.name} ({s.supplier_code})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Receiving Warehouse</Label>
                                    <Select value={data.receiving_warehouse_id} onValueChange={(v) => setData('receiving_warehouse_id', v)}>
                                        <SelectTrigger><SelectValue placeholder="Select warehouse" /></SelectTrigger>
                                        <SelectContent>
                                            {warehouses.map((w) => (
                                                <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                {shops.length > 0 && (
                                    <div>
                                        <Label>Purchasing Shop</Label>
                                        <Select value={data.purchasing_shop_id} onValueChange={(v) => setData('purchasing_shop_id', v)}>
                                            <SelectTrigger><SelectValue placeholder="Select shop" /></SelectTrigger>
                                            <SelectContent>
                                                {shops.map((sh) => (
                                                    <SelectItem key={sh.id} value={String(sh.id)}>{sh.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                <div>
                                    <Label>Intended Payment Arrangement</Label>
                                    <Select value={data.payment_arrangement} onValueChange={(v) => setData('payment_arrangement', v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="credit">Credit (Pay Later)</SelectItem>
                                            <SelectItem value="cash">Cash</SelectItem>
                                            <SelectItem value="partial">Partial Payment</SelectItem>
                                            <SelectItem value="advance_application">Advance Application</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Invoice Date</Label>
                                    <Input type="date" value={data.invoice_date} onChange={(e) => setData('invoice_date', e.target.value)} />
                                </div>
                                <div>
                                    <Label>Due Date (Optional)</Label>
                                    <Input type="date" value={data.due_date} onChange={(e) => setData('due_date', e.target.value)} />
                                </div>
                                <div>
                                    <Label>Supplier Invoice # (Optional)</Label>
                                    <Input value={data.supplier_invoice_number} onChange={(e) => setData('supplier_invoice_number', e.target.value)} />
                                </div>
                                <div>
                                    <Label>Notes (Optional)</Label>
                                    <Input value={data.notes} onChange={(e) => setData('notes', e.target.value)} />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <CardTitle className="text-base">2. Purchase Items & Unit Conversions ({data.items.length})</CardTitle>
                                    <CardDescription>Search products, pick purchase units, view exact base conversions, and enter line discounts.</CardDescription>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="relative">
                                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            placeholder="Filter SKU / name..."
                                            className="pl-8 w-44"
                                            value={variantSearch}
                                            onChange={(e) => setVariantSearch(e.target.value)}
                                        />
                                    </div>
                                    <Button type="button" size="sm" onClick={addLine}>
                                        <Plus className="mr-1 h-4 w-4" /> Add Item
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {data.items.length === 0 ? (
                                    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                        No items added yet. Click <strong>Add Item</strong> to begin.
                                    </div>
                                ) : (
                                    data.items.map((item, idx) => {
                                        const selectedVariant = variants.find((v) => String(v.id) === item.variant_id);
                                        const selectedVu = selectedVariant?.variant_units?.find((u) => String(u.id) === item.variant_unit_id);
                                        const num = Number(selectedVu?.numerator ?? 1) || 1;
                                        const den = Number(selectedVu?.denominator ?? 1) || 1;
                                        const baseQty = (Number(item.quantity) || 0) * (num / den);
                                        const baseUnitName = selectedVariant?.base_unit?.short_name ?? 'unit';
                                        const purchaseUnitName = selectedVu?.unit?.short_name ?? baseUnitName;

                                        return (
                                            <div key={idx} className="space-y-3 rounded-lg border p-3">
                                                <div className="grid gap-3 sm:grid-cols-12 items-end">
                                                    <div className="sm:col-span-4">
                                                        <Label>Product / Variant</Label>
                                                        <Select value={item.variant_id} onValueChange={(v) => updateLine(idx, 'variant_id', v)}>
                                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                                            <SelectContent>
                                                                {filteredVariants.map((v) => (
                                                                    <SelectItem key={v.id} value={String(v.id)}>
                                                                        {v.product?.name ?? v.name} ({v.sku})
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="sm:col-span-2">
                                                        <Label>Purchase Unit</Label>
                                                        <select
                                                            className="w-full rounded-md border bg-background px-2.5 py-2 text-sm"
                                                            value={item.variant_unit_id}
                                                            onChange={(e) => updateLine(idx, 'variant_unit_id', e.target.value)}
                                                        >
                                                            <option value="">{baseUnitName} (Base 1:1)</option>
                                                            {(selectedVariant?.variant_units ?? []).map((vu) => (
                                                                <option key={vu.id} value={String(vu.id)}>
                                                                    {vu.unit?.short_name ?? 'Unit'} ({vu.numerator}/{vu.denominator} {baseUnitName})
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="sm:col-span-2">
                                                        <Label>Qty ({purchaseUnitName})</Label>
                                                        <Input type="number" step="0.000001" min="0.000001" value={item.quantity} onChange={(e) => updateLine(idx, 'quantity', e.target.value)} />
                                                    </div>
                                                    <div className="sm:col-span-3">
                                                        <Label>Rate (BDT / {purchaseUnitName})</Label>
                                                        <Input type="number" step="0.000001" min="0" value={item.unit_purchase_price} onChange={(e) => updateLine(idx, 'unit_purchase_price', e.target.value)} />
                                                    </div>
                                                    <div className="sm:col-span-1 flex justify-end">
                                                        <Button type="button" variant="ghost" size="icon" onClick={() => removeLine(idx)}>
                                                            <Trash2 className="h-4 w-4 text-destructive" />
                                                        </Button>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/40 rounded px-2.5 py-1.5">
                                                    <span>
                                                        Converted Base: <strong className="text-foreground">{baseQty.toFixed(4)} {baseUnitName}</strong>
                                                        {' · '}Gross: <strong className="text-foreground">৳ {((Number(item.quantity) || 0) * (Number(item.unit_purchase_price) || 0)).toFixed(2)}</strong>
                                                    </span>
                                                    <PurchaseConversionCalculatorDialog
                                                        unitName={purchaseUnitName}
                                                        baseUnitName={baseUnitName}
                                                        numerator={num}
                                                        denominator={den}
                                                        initialQuantity={item.quantity}
                                                        initialUnitPrice={item.unit_purchase_price}
                                                        onApply={(vals) => {
                                                            updateLine(idx, 'quantity', vals.quantity);
                                                            updateLine(idx, 'unit_purchase_price', vals.unit_purchase_price);
                                                        }}
                                                    />
                                                </div>

                                                <div className="grid gap-3 sm:grid-cols-5">
                                                    <div>
                                                        <Label className="text-xs">Line Discount Type</Label>
                                                        <select className="w-full rounded-md border bg-background px-2 py-1.5 text-xs" value={item.discount_type} onChange={(e) => updateLine(idx, 'discount_type', e.target.value)}>
                                                            <option value="none">None</option>
                                                            <option value="fixed">Fixed (BDT)</option>
                                                            <option value="percentage">Percentage (%)</option>
                                                            <option value="per_unit">Per Unit</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">Discount Value</Label>
                                                        <Input className="h-8 text-xs" type="number" step="0.01" min="0" value={item.discount_input} onChange={(e) => updateLine(idx, 'discount_input', e.target.value)} />
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">Bonus Qty ({purchaseUnitName})</Label>
                                                        <Input className="h-8 text-xs" type="number" step="0.000001" min="0" value={item.bonus_quantity} onChange={(e) => updateLine(idx, 'bonus_quantity', e.target.value)} />
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">Batch # (Optional)</Label>
                                                        <Input className="h-8 text-xs" value={item.batch_number} onChange={(e) => updateLine(idx, 'batch_number', e.target.value)} placeholder="LOT-..." />
                                                    </div>
                                                    <div>
                                                        <Label className="text-xs">Expiry Date</Label>
                                                        <Input className="h-8 text-xs" type="date" value={item.expiry_date} onChange={(e) => updateLine(idx, 'expiry_date', e.target.value)} />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-base">3. Invoice Discounts, Tax & Acquisition Expenses</CardTitle>
                                    <CardDescription>Configure invoice-level discount, tax treatment, and capitalizable/operating expenses.</CardDescription>
                                </div>
                                {expenseCategories.length > 0 && (
                                    <Button type="button" variant="outline" size="sm" onClick={addExpense}>
                                        <Plus className="mr-1 h-4 w-4" /> Add Expense
                                    </Button>
                                )}
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-3 sm:grid-cols-5">
                                    <div>
                                        <Label>Invoice Discount</Label>
                                        <select className="w-full rounded-md border bg-background px-2.5 py-2 text-sm" value={data.invoice_discount_type} onChange={(e) => setData('invoice_discount_type', e.target.value)}>
                                            <option value="none">None</option>
                                            <option value="fixed">Fixed (BDT)</option>
                                            <option value="percentage">Percentage (%)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label>Discount Input</Label>
                                        <Input type="number" step="0.01" min="0" value={data.invoice_discount_input} onChange={(e) => setData('invoice_discount_input', e.target.value)} />
                                    </div>
                                    <div>
                                        <Label>Tax Mode</Label>
                                        <select className="w-full rounded-md border bg-background px-2.5 py-2 text-sm" value={data.tax_calculation_mode} onChange={(e) => setData('tax_calculation_mode', e.target.value)}>
                                            <option value="exclusive">Exclusive</option>
                                            <option value="inclusive">Inclusive</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label>Tax Rate (%)</Label>
                                        <Input type="number" step="0.01" min="0" value={data.tax_rate_percent} onChange={(e) => setData('tax_rate_percent', e.target.value)} />
                                    </div>
                                    <div>
                                        <Label>Recoverability</Label>
                                        <select className="w-full rounded-md border bg-background px-2.5 py-2 text-sm" value={data.tax_recoverability} onChange={(e) => setData('tax_recoverability', e.target.value)}>
                                            <option value="nonrecoverable">Nonrecoverable</option>
                                            <option value="recoverable">Recoverable</option>
                                            <option value="exempt">Exempt</option>
                                        </select>
                                    </div>
                                </div>

                                {data.expenses.map((exp, idx) => (
                                    <div key={idx} className="grid gap-2 sm:grid-cols-12 items-end rounded-md border p-2.5">
                                        <div className="sm:col-span-3">
                                            <Label className="text-xs">Category</Label>
                                            <select className="w-full rounded-md border bg-background px-2 py-1.5 text-xs" value={exp.expense_category_id} onChange={(e) => updateExpense(idx, 'expense_category_id', e.target.value)}>
                                                {expenseCategories.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
                                            </select>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Label className="text-xs">Amount (BDT)</Label>
                                            <Input className="h-8 text-xs" type="number" step="0.01" min="0" value={exp.amount} onChange={(e) => updateExpense(idx, 'amount', e.target.value)} />
                                        </div>
                                        <div className="sm:col-span-3">
                                            <Label className="text-xs">Billing Source</Label>
                                            <select className="w-full rounded-md border bg-background px-2 py-1.5 text-xs" value={exp.billing_source_type} onChange={(e) => updateExpense(idx, 'billing_source_type', e.target.value)}>
                                                <option value="third_party">Third-Party</option>
                                                <option value="supplier_billed">Supplier-Billed</option>
                                                <option value="internal">Internal</option>
                                            </select>
                                        </div>
                                        <div className="sm:col-span-3">
                                            <Label className="text-xs">Treatment</Label>
                                            <select className="w-full rounded-md border bg-background px-2 py-1.5 text-xs" value={exp.cost_treatment} onChange={(e) => updateExpense(idx, 'cost_treatment', e.target.value)}>
                                                <option value="capitalizable">Capitalizable</option>
                                                <option value="operating">Operating (Excluded)</option>
                                            </select>
                                        </div>
                                        <div className="sm:col-span-1 flex justify-end">
                                            <Button type="button" variant="ghost" size="icon" onClick={() => removeExpense(idx)}>
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>

                    <div className="space-y-4 lg:col-span-4">
                        <PurchaseLandedCostSummary
                            grossMerchandise={liveTotals.gross}
                            lineDiscounts={liveTotals.lineDisc}
                            invoiceDiscount={liveTotals.invDisc}
                            netMerchandise={liveTotals.net}
                            recoverableTax={liveTotals.recTax}
                            nonrecoverableTax={liveTotals.nonRecTax}
                            capitalizableExpenses={liveTotals.capExp}
                            operatingExpenses={liveTotals.opExp}
                            supplierObligation={liveTotals.supplierObligation}
                            thirdPartyObligation={liveTotals.thirdPartyObligation}
                            landedAcquisitionValue={liveTotals.landedValue}
                        />
                        <Card>
                            <CardContent className="pt-4 text-xs text-muted-foreground space-y-1">
                                <Badge variant="outline">Draft Preview</Badge>
                                <p>Saving creates an editable draft. After saving, click <strong>Review & Post Purchase</strong> on the Purchase Details page to commit stock and supplier payables.</p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
