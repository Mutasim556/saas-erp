import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Banknote, Building2, Plus, Receipt, Smartphone, Trash2 } from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatBdt } from '../../components/pos/PosTypes';

interface Props {
    categories: Array<{ id: number; name: string; code: string; expense_type: string }>;
    shops: Array<{ id: number; name: string }>;
    warehouses: Array<{ id: number; name: string }>;
    accounts: Array<{ id: number; name: string; account_type: string; current_balance: string | number }>;
    today: string;
}

interface LineItem {
    description: string;
    quantity: number;
    unit_amount: number;
    tax_amount: number;
}

export default function ExpensesCreate({ categories, shops, warehouses, accounts, today }: Props) {
    const [title, setTitle] = useState('');
    const [categoryId, setCategoryId] = useState<string>(categories[0] ? String(categories[0].id) : '');
    const [shopId, setShopId] = useState<string>(shops[0] ? String(shops[0].id) : '');
    const [warehouseId, setWarehouseId] = useState<string>('');
    const [payeeName, setPayeeName] = useState('');
    const [expenseDate, setExpenseDate] = useState(today);
    const [notes, setNotes] = useState('');

    const [lines, setLines] = useState<LineItem[]>([
        { description: '', quantity: 1, unit_amount: 0, tax_amount: 0 },
    ]);

    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'mobile_banking'>('cash');
    const [accountId, setAccountId] = useState<string>(accounts[0] ? String(accounts[0].id) : '');
    const [paymentAmount, setPaymentAmount] = useState<string>('0');
    const [submitting, setSubmitting] = useState(false);

    const totalRecognizable = useMemo(() => {
        return lines.reduce((sum, l) => {
            const qty = Number(l.quantity) || 1;
            const unit = Number(l.unit_amount) || 0;
            const tax = Number(l.tax_amount) || 0;
            return sum + qty * unit + tax;
        }, 0);
    }, [lines]);

    const proposedPayment = useMemo(() => {
        const val = Number(paymentAmount) || 0;
        return Math.max(0, Math.min(val, totalRecognizable));
    }, [paymentAmount, totalRecognizable]);

    const expectedOutstanding = Math.max(0, totalRecognizable - proposedPayment);
    const paidPercent = totalRecognizable > 0 ? Math.round((proposedPayment / totalRecognizable) * 100) : 0;
    const duePercent = 100 - paidPercent;

    const addLine = () => {
        setLines((prev) => [...prev, { description: '', quantity: 1, unit_amount: 0, tax_amount: 0 }]);
    };

    const removeLine = (index: number) => {
        if (lines.length === 1) return;
        setLines((prev) => prev.filter((_, i) => i !== index));
    };

    const updateLine = (index: number, patch: Partial<LineItem>) => {
        setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
    };

    const submitForm = (action: 'draft' | 'post') => {
        setSubmitting(true);
        const payments =
            proposedPayment > 0 && accountId
                ? [
                      {
                          account_id: Number(accountId),
                          payment_method: paymentMethod,
                          amount: proposedPayment,
                      },
                  ]
                : [];

        router.post(
            '/grocery/expenses',
            {
                title,
                category_id: Number(categoryId),
                expense_date: expenseDate,
                shop_id: shopId ? Number(shopId) : null,
                warehouse_id: warehouseId ? Number(warehouseId) : null,
                payee_name: payeeName || null,
                notes: notes || null,
                action,
                lines,
                payments,
            },
            {
                onFinish: () => setSubmitting(false),
            }
        );
    };

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Expenses', href: '/grocery/expenses' },
                { title: 'New Expense', href: '/grocery/expenses/create' },
            ]}
        >
            <Head title="New Expense" />

            <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                            <Receipt className="h-5 w-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl font-bold">New Expense</h1>
                                <Badge variant="secondary">Draft</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">Record and allocate a business expense</p>
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        {/* 1. Expense Information */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">1. Expense Information</CardTitle>
                            </CardHeader>
                            <CardContent className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Expense Title *</Label>
                                    <Input
                                        placeholder="e.g. Equipment Maintenance"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Category *</Label>
                                    <SearchableSelect
                                        value={categoryId}
                                        onValueChange={setCategoryId}
                                        options={categories.map((c) => ({
                                            value: String(c.id),
                                            label: `${c.name} (${c.code})`,
                                        }))}
                                        placeholder="Select category"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Location (Shop)</Label>
                                    <SearchableSelect
                                        value={shopId}
                                        onValueChange={setShopId}
                                        options={[
                                            { value: '', label: 'All / Business-wide' },
                                            ...shops.map((s) => ({ value: String(s.id), label: s.name })),
                                        ]}
                                        placeholder="Select shop"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Payee</Label>
                                    <Input
                                        placeholder="e.g. Service Provider"
                                        value={payeeName}
                                        onChange={(e) => setPayeeName(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Expense Date *</Label>
                                    <Input
                                        type="date"
                                        value={expenseDate}
                                        onChange={(e) => setExpenseDate(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Warehouse (Optional)</Label>
                                    <SearchableSelect
                                        value={warehouseId}
                                        onValueChange={setWarehouseId}
                                        options={[
                                            { value: '', label: 'None' },
                                            ...warehouses.map((w) => ({ value: String(w.id), label: w.name })),
                                        ]}
                                        placeholder="Select warehouse"
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        {/* 2. Expense Items */}
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle className="text-base">2. Expense Items</CardTitle>
                                <Button type="button" variant="ghost" size="sm" onClick={addLine}>
                                    <Plus className="mr-1 h-4 w-4" />
                                    Add Line
                                </Button>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {lines.map((line, idx) => (
                                    <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
                                        <div className="sm:col-span-6">
                                            <Input
                                                placeholder="Description (e.g. Equipment repair)"
                                                value={line.description}
                                                onChange={(e) => updateLine(idx, { description: e.target.value })}
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Input
                                                type="number"
                                                min="1"
                                                step="1"
                                                placeholder="Qty"
                                                value={line.quantity}
                                                onChange={(e) =>
                                                    updateLine(idx, { quantity: Number(e.target.value) || 1 })
                                                }
                                            />
                                        </div>
                                        <div className="sm:col-span-3">
                                            <Input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                placeholder="Amount (BDT)"
                                                value={line.unit_amount || ''}
                                                onChange={(e) =>
                                                    updateLine(idx, { unit_amount: Number(e.target.value) || 0 })
                                                }
                                            />
                                        </div>
                                        <div className="flex justify-end sm:col-span-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={lines.length === 1}
                                                onClick={() => removeLine(idx)}
                                            >
                                                <Trash2 className="h-4 w-4 text-muted-foreground" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                                <div className="flex items-center justify-between border-t pt-3 font-semibold">
                                    <span>Total</span>
                                    <span>{formatBdt(totalRecognizable)}</span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 3. Payment Information */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">3. Payment Information</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-3 gap-3">
                                    {[
                                        { id: 'cash', label: 'Cash', icon: Banknote },
                                        { id: 'bank', label: 'Bank', icon: Building2 },
                                        { id: 'mobile_banking', label: 'Mobile Banking', icon: Smartphone },
                                    ].map((m) => {
                                        const Icon = m.icon;
                                        const active = paymentMethod === m.id;
                                        return (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => setPaymentMethod(m.id as 'cash' | 'bank' | 'mobile_banking')}
                                                className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-sm font-medium transition ${
                                                    active
                                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                                        : 'border-border bg-background hover:bg-muted'
                                                }`}
                                            >
                                                <Icon className="h-4 w-4" />
                                                <span>{m.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label>Paying Account</Label>
                                        <SearchableSelect
                                            value={accountId}
                                            onValueChange={setAccountId}
                                            options={accounts.map((a) => ({
                                                value: String(a.id),
                                                label: `${a.name} (${formatBdt(Number(a.current_balance))})`,
                                            }))}
                                            placeholder="Select account"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Payment Amount (BDT)</Label>
                                        <Input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={paymentAmount}
                                            onChange={(e) => setPaymentAmount(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Live Expense Summary Sidebar */}
                    <div className="lg:col-span-4">
                        <Card className="sticky top-6">
                            <CardHeader>
                                <CardTitle className="text-base">Live Expense Summary</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-700 p-4 text-white">
                                    <div className="text-xs opacity-90">Total Recognizable Expense</div>
                                    <div className="mt-1 text-2xl font-bold">{formatBdt(totalRecognizable)}</div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 p-3 text-white">
                                        <div className="text-xs opacity-90">Proposed Payment</div>
                                        <div className="mt-1 text-lg font-bold">{formatBdt(proposedPayment)}</div>
                                    </div>
                                    <div className="rounded-xl bg-gradient-to-br from-rose-600 to-rose-700 p-3 text-white">
                                        <div className="text-xs opacity-90">Expected Outstanding</div>
                                        <div className="mt-1 text-lg font-bold">{formatBdt(expectedOutstanding)}</div>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                                        <div className="bg-emerald-600" style={{ width: `${paidPercent}%` }} />
                                        <div className="bg-rose-600" style={{ width: `${duePercent}%` }} />
                                    </div>
                                    <div className="flex justify-between text-xs text-muted-foreground">
                                        <span>{paidPercent}% proposed payment</span>
                                        <span>{duePercent}% outstanding</span>
                                    </div>
                                </div>

                                <div className="space-y-2 border-t pt-3 text-xs">
                                    <div className="font-semibold text-foreground">Expected financial impact</div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Operating expense recognition</span>
                                        <span className="font-medium">{formatBdt(totalRecognizable)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Account outflow</span>
                                        <span className="font-medium">{formatBdt(proposedPayment)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Remaining obligation</span>
                                        <span className="font-medium">{formatBdt(expectedOutstanding)}</span>
                                    </div>
                                    <p className="pt-1 text-[11px] text-muted-foreground">
                                        Preview only. No financial effects until authorized posting.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Permanent Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
                    <Button variant="outline" asChild>
                        <Link href="/grocery/expenses">Cancel</Link>
                    </Button>
                    <Button
                        variant="outline"
                        disabled={submitting || !title || !categoryId}
                        onClick={() => submitForm('draft')}
                    >
                        Save Draft
                    </Button>
                    <Button
                        disabled={submitting || !title || !categoryId || totalRecognizable <= 0}
                        onClick={() => submitForm('post')}
                    >
                        Review & Submit
                    </Button>
                </div>
            </div>
        </GroceryLayout>
    );
}
