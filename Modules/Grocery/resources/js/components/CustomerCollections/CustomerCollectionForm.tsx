import { Link } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight, CreditCard, FileText, Plus, Save, ShieldCheck, Trash2, Users, Wallet } from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface TenderRow {
    payment_method_id: string;
    financial_account_id: string;
    amount: string;
    reference: string;
}

export interface AllocationRow {
    obligation_id: number;
    allocated_amount: string;
}

export interface CustomerCollectionFormData {
    [key: string]: any;
    customer_id: string;
    shop_id: string;
    collection_type: string;
    collection_date: string;
    applied_advance_amount: string;
    notes: string;
    tenders: TenderRow[];
    allocations: AllocationRow[];
}

interface Props {
    data: CustomerCollectionFormData;
    setData: <K extends keyof CustomerCollectionFormData>(key: K, value: CustomerCollectionFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    referenceNumber: string;
    customers: { id: number; customer_code: string; name: string }[];
    shops: { id: number; name: string }[];
    paymentMethods: { id: number; name: string; code: string }[];
    financialAccounts: { id: number; name: string; account_type: string; current_balance: string }[];
    obligations: { id: number; customer_id: number; reference_number: string; remaining_amount: string; due_date?: string | null }[];
    advances: { id: number; customer_id: number; remaining_amount: string }[];
    isEdit?: boolean;
    mode?: 'page' | 'dialog';
    formId?: string;
    lockCustomer?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
    onPost?: () => void;
}

const PURPOSES = [
    { value: 'due_collection', label: 'Collect Outstanding Due', sub: 'বাকি আদায়', desc: 'Settle open receivables via cash/bank/mobile', icon: ArrowUpRight },
    { value: 'advance_receipt', label: 'Receive Customer Advance', sub: 'অগ্রিম টাকা গ্রহণ', desc: 'Record new advance payment from customer', icon: ArrowDownLeft },
    { value: 'advance_application', label: 'Apply Existing Advance', sub: 'অগ্রিম টাকা সমন্বয়', desc: 'Settle dues using available advance (no cash)', icon: Wallet },
];

export function CustomerCollectionForm({
    data,
    setData,
    errors,
    processing,
    referenceNumber,
    customers = [],
    shops = [],
    paymentMethods = [],
    financialAccounts = [],
    obligations = [],
    advances = [],
    isEdit = false,
    mode = 'page',
    formId,
    lockCustomer = false,
    cancelHref,
    submitLabel,
    onSubmit,
    onPost,
}: Props) {
    const customerObligations = obligations.filter((o) => String(o.customer_id) === String(data.customer_id));
    const customerAdvances = advances.filter((a) => String(a.customer_id) === String(data.customer_id));

    const grossOutstanding = customerObligations.reduce((sum, o) => sum + Number(o.remaining_amount), 0);
    const availableAdvance = customerAdvances.reduce((sum, a) => sum + Number(a.remaining_amount), 0);

    const totalTender = data.collection_type === 'advance_application'
        ? 0
        : data.tenders.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const appliedAdvance = data.collection_type === 'advance_receipt' ? 0 : Number(data.applied_advance_amount || 0);
    const totalFunds = totalTender + appliedAdvance;

    const allocatedManual = data.allocations.reduce((sum, a) => sum + Number(a.allocated_amount || 0), 0);
    const effectiveAllocated = data.collection_type === 'advance_receipt'
        ? 0
        : allocatedManual > 0
            ? allocatedManual
            : Math.min(totalFunds, grossOutstanding);
    const excessToAdvance = data.collection_type === 'advance_receipt'
        ? totalTender
        : Math.max(0, totalTender - Math.max(0, effectiveAllocated - appliedAdvance));

    const addTender = () => {
        setData('tenders', [
            ...data.tenders,
            {
                payment_method_id: paymentMethods[0]?.id ? String(paymentMethods[0].id) : '',
                financial_account_id: financialAccounts[0]?.id ? String(financialAccounts[0].id) : '',
                amount: '',
                reference: '',
            },
        ]);
    };

    const removeTender = (idx: number) => {
        setData('tenders', data.tenders.filter((_, i) => i !== idx));
    };

    const updateTender = (idx: number, field: keyof TenderRow, value: string) => {
        const next = [...data.tenders];
        next[idx] = { ...next[idx], [field]: value };
        setData('tenders', next);
    };

    const setAllocation = (obligationId: number, amount: string) => {
        const existing = data.allocations.filter((a) => a.obligation_id !== obligationId);
        if (amount !== '' && Number(amount) > 0) {
            existing.push({ obligation_id: obligationId, allocated_amount: amount });
        }
        setData('allocations', existing);
    };

    return (
        <form id={formId} onSubmit={onSubmit} className={mode === 'dialog' ? 'flex flex-col gap-5' : 'erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6'}>
            {mode !== 'dialog' && (
                <PageHeader
                    title={isEdit ? `Edit ${referenceNumber}` : 'New Customer Collection'}
                    description="Collect customer receivables, receive advance payments, or apply existing advances."
                    icon={Wallet}
                    accent="emerald"
                    meta={<Badge variant="secondary" className="font-mono text-xs">{referenceNumber}</Badge>}
                    actions={
                        <>
                            <Button type="button" variant="outline" size="sm" asChild>
                                <Link href={cancelHref}>Cancel</Link>
                            </Button>
                            <Button type="submit" variant={onPost ? 'outline' : 'default'} size="sm" disabled={processing}>
                                <Save className="mr-2 h-4 w-4" />
                                {processing ? 'Saving...' : submitLabel}
                            </Button>
                            {onPost && (
                                <Button type="button" size="sm" disabled={processing} onClick={onPost} className="bg-emerald-600 text-white hover:bg-emerald-700">
                                    <ShieldCheck className="mr-2 h-4 w-4" />
                                    {processing ? 'Posting...' : 'Review & Post'}
                                </Button>
                            )}
                        </>
                    }
                />
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard title="1. Customer & Collection Context" icon={Users}>
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-2 sm:col-span-2">
                                <Label>Customer *</Label>
                                <Select
                                    value={data.customer_id}
                                    disabled={isEdit}
                                    onValueChange={(v) => {
                                        setData('customer_id', v);
                                        setData('allocations', []);
                                    }}
                                >
                                    <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                                    <SelectContent>
                                        {customers.map((c) => (
                                            <SelectItem key={c.id} value={String(c.id)}>
                                                {c.customer_code} — {c.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.customer_id} />
                            </div>
                            <div className="space-y-2">
                                <Label>Collection Date *</Label>
                                <Input type="date" value={data.collection_date} onChange={(e) => setData('collection_date', e.target.value)} />
                                <InputError message={errors.collection_date} />
                            </div>
                            <div className="space-y-2 sm:col-span-3">
                                <Label>Collection Shop (Optional)</Label>
                                <Select value={data.shop_id || 'none'} onValueChange={(v) => setData('shop_id', v === 'none' ? '' : v)}>
                                    <SelectTrigger><SelectValue placeholder="Business-wide" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Business-wide</SelectItem>
                                        {shops.map((s) => (
                                            <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="2. Collection Purpose" icon={CreditCard}>
                        <div className="grid gap-3 sm:grid-cols-3">
                            {PURPOSES.map((p) => {
                                const Icon = p.icon;
                                const active = data.collection_type === p.value;
                                return (
                                    <button
                                        key={p.value}
                                        type="button"
                                        onClick={() => setData('collection_type', p.value)}
                                        className={`rounded-xl border p-3 text-left transition-colors ${
                                            active ? 'border-emerald-600 bg-emerald-500/10' : 'hover:bg-muted/50'
                                        }`}
                                    >
                                        <Icon className="mb-2 h-4 w-4 text-emerald-600" />
                                        <div className="text-sm font-medium">{p.label}</div>
                                        <div className="text-xs text-muted-foreground">{p.sub}</div>
                                        <div className="mt-1 text-[11px] text-muted-foreground">{p.desc}</div>
                                    </button>
                                );
                            })}
                        </div>
                    </ErpSectionCard>

                    {data.collection_type !== 'advance_application' && (
                        <ErpSectionCard title="3. Payment Methods & Financial Accounts" icon={Wallet}>
                            <div className="space-y-3">
                                {data.tenders.map((t, idx) => (
                                    <div key={idx} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-12">
                                        <div className="sm:col-span-3">
                                            <Label className="text-xs">Method</Label>
                                            <Select value={t.payment_method_id} onValueChange={(v) => updateTender(idx, 'payment_method_id', v)}>
                                                <SelectTrigger><SelectValue placeholder="Method" /></SelectTrigger>
                                                <SelectContent>
                                                    {paymentMethods.map((m) => (
                                                        <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="sm:col-span-4">
                                            <Label className="text-xs">Account</Label>
                                            <Select value={t.financial_account_id} onValueChange={(v) => updateTender(idx, 'financial_account_id', v)}>
                                                <SelectTrigger><SelectValue placeholder="Account" /></SelectTrigger>
                                                <SelectContent>
                                                    {financialAccounts.map((a) => (
                                                        <SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Label className="text-xs">Amount</Label>
                                            <Input type="number" min="0.01" step="0.01" value={t.amount} onChange={(e) => updateTender(idx, 'amount', e.target.value)} />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Label className="text-xs">Reference</Label>
                                            <Input value={t.reference} onChange={(e) => updateTender(idx, 'reference', e.target.value)} placeholder="TrxID" />
                                        </div>
                                        <div className="flex items-end sm:col-span-1">
                                            {data.tenders.length > 1 && (
                                                <Button type="button" variant="ghost" size="icon" onClick={() => removeTender(idx)}>
                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                <Button type="button" variant="outline" size="sm" onClick={addTender}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Payment Method
                                </Button>
                            </div>
                        </ErpSectionCard>
                    )}

                    {data.collection_type !== 'advance_receipt' && (
                        <ErpSectionCard title="4. Outstanding Obligations & Advance Application" description="Leave allocations blank for automatic oldest-first settlement">
                            {availableAdvance > 0 && (
                                <div className="mb-4 max-w-xs space-y-2">
                                    <Label>Apply Available Advance (Max: BDT {availableAdvance.toLocaleString()})</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        max={availableAdvance}
                                        step="0.01"
                                        value={data.applied_advance_amount}
                                        onChange={(e) => setData('applied_advance_amount', e.target.value)}
                                    />
                                </div>
                            )}

                            {customerObligations.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No open receivable obligations for this customer.</p>
                            ) : (
                                <div className="space-y-2">
                                    {customerObligations.map((ob) => {
                                        const alloc = data.allocations.find((a) => a.obligation_id === ob.id)?.allocated_amount ?? '';
                                        return (
                                            <div key={ob.id} className="flex items-center justify-between gap-4 rounded-lg border p-3 text-sm">
                                                <div>
                                                    <div className="font-mono font-medium">{ob.reference_number}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Remaining: BDT {Number(ob.remaining_amount).toLocaleString()} {ob.due_date ? `· Due ${ob.due_date}` : ''}
                                                    </div>
                                                </div>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    max={ob.remaining_amount}
                                                    step="0.01"
                                                    placeholder="Auto"
                                                    value={alloc}
                                                    onChange={(e) => setAllocation(ob.id, e.target.value)}
                                                    className="w-32"
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </ErpSectionCard>
                    )}

                    <ErpSectionCard title="5. Notes" icon={FileText}>
                        <textarea
                            rows={3}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Collection remarks..."
                            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                        />
                    </ErpSectionCard>
                </div>

                <div className="lg:col-span-4">
                    <div className="sticky top-6">
                        <ErpSectionCard title="Live Financial Summary" description="Drafts do not post until reviewed" icon={ShieldCheck}>
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between"><dt className="text-muted-foreground">Gross Outstanding</dt><dd className="font-mono text-rose-600">BDT {grossOutstanding.toLocaleString()}</dd></div>
                                <div className="flex justify-between"><dt className="text-muted-foreground">Available Advance</dt><dd className="font-mono text-emerald-600">BDT {availableAdvance.toLocaleString()}</dd></div>
                                <div className="flex justify-between border-t pt-2"><dt className="text-muted-foreground">Cash/Bank/Mobile</dt><dd className="font-mono font-medium">BDT {totalTender.toLocaleString()}</dd></div>
                                <div className="flex justify-between"><dt className="text-muted-foreground">Advance Applied</dt><dd className="font-mono">BDT {appliedAdvance.toLocaleString()}</dd></div>
                                <div className="flex justify-between"><dt className="text-muted-foreground">Allocated to Dues</dt><dd className="font-mono font-semibold">BDT {effectiveAllocated.toLocaleString()}</dd></div>
                                <div className="flex justify-between"><dt className="text-muted-foreground">New Advance</dt><dd className="font-mono text-emerald-600">BDT {excessToAdvance.toLocaleString()}</dd></div>
                                <div className="flex justify-between border-t pt-2"><dt className="font-medium">Remaining Due</dt><dd className="font-mono font-bold">BDT {Math.max(0, grossOutstanding - effectiveAllocated).toLocaleString()}</dd></div>
                            </dl>
                        </ErpSectionCard>
                    </div>
                </div>
            </div>
        </form>
    );
}
