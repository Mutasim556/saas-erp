import { Link } from '@inertiajs/react';
import { Calendar, CreditCard, FileText, Save, ShieldCheck } from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface OpeningBalanceFormData {
    [key: string]: any;
    customer_id: string;
    shop_id: string;
    opening_type: string;
    amount: string;
    opening_date: string;
    due_date: string;
    source_reference: string;
    notes: string;
}

interface Props {
    data: OpeningBalanceFormData;
    setData: <K extends keyof OpeningBalanceFormData>(key: K, value: OpeningBalanceFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    referenceNumber: string;
    customers: { id: number; customer_code: string; name: string; name_bn?: string | null }[];
    shops: { id: number; name: string }[];
    isEdit?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
}

export function CustomerOpeningBalanceForm({
    data,
    setData,
    errors,
    processing,
    referenceNumber,
    customers = [],
    shops = [],
    isEdit = false,
    cancelHref,
    submitLabel,
    onSubmit,
}: Props) {
    const selectedCustomer = customers.find((c) => String(c.id) === String(data.customer_id));
    const numericAmount = data.opening_type === 'confirmed_zero' ? 0 : Number(data.amount || 0);
    const signedPreview =
        data.opening_type === 'advance' ? -numericAmount : data.opening_type === 'receivable' ? numericAmount : 0;

    return (
        <form onSubmit={onSubmit} className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title={isEdit ? `Edit ${referenceNumber}` : 'New Customer Opening Balance'}
                description="Initialize historical customer receivables (আগের বাকি), advances, or confirmed zero balances."
                icon={CreditCard}
                accent="emerald"
                meta={<Badge variant="secondary" className="font-mono text-xs">{referenceNumber}</Badge>}
                actions={
                    <>
                        <Button type="button" variant="outline" size="sm" asChild>
                            <Link href={cancelHref}>Cancel</Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={processing} className="bg-emerald-600 text-white hover:bg-emerald-700">
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    </>
                }
            />

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard title="Customer & Opening Type" description="Select customer and historical balance direction.">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="customer_id">Customer *</Label>
                                <Select
                                    value={data.customer_id}
                                    disabled={isEdit}
                                    onValueChange={(v) => setData('customer_id', v)}
                                >
                                    <SelectTrigger id="customer_id"><SelectValue placeholder="Select customer" /></SelectTrigger>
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
                                <Label htmlFor="opening_type">Opening Type *</Label>
                                <Select value={data.opening_type} onValueChange={(v) => setData('opening_type', v)}>
                                    <SelectTrigger id="opening_type"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="receivable">Opening Receivable (Customer Owes)</SelectItem>
                                        <SelectItem value="advance">Opening Advance (Customer Credit)</SelectItem>
                                        <SelectItem value="confirmed_zero">Confirmed Zero Balance</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.opening_type} />
                            </div>

                            {data.opening_type !== 'confirmed_zero' && (
                                <div className="space-y-2">
                                    <Label htmlFor="amount">Exact Amount (BDT) *</Label>
                                    <Input
                                        id="amount"
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        value={data.amount}
                                        onChange={(e) => setData('amount', e.target.value)}
                                        placeholder="e.g. 12500"
                                    />
                                    <InputError message={errors.amount} />
                                </div>
                            )}
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="Dates & Historical Reference" description="Effective opening date and source khata/ledger reference." icon={Calendar}>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="opening_date">Effective Opening Date *</Label>
                                <Input
                                    id="opening_date"
                                    type="date"
                                    value={data.opening_date}
                                    onChange={(e) => setData('opening_date', e.target.value)}
                                />
                                <InputError message={errors.opening_date} />
                            </div>
                            {data.opening_type === 'receivable' && (
                                <div className="space-y-2">
                                    <Label htmlFor="due_date">Known Due Date (Optional)</Label>
                                    <Input
                                        id="due_date"
                                        type="date"
                                        value={data.due_date}
                                        onChange={(e) => setData('due_date', e.target.value)}
                                    />
                                    <InputError message={errors.due_date} />
                                </div>
                            )}
                            <div className="space-y-2">
                                <Label htmlFor="shop_id">Historical Shop Attribution (Optional)</Label>
                                <Select value={data.shop_id || 'none'} onValueChange={(v) => setData('shop_id', v === 'none' ? '' : v)}>
                                    <SelectTrigger id="shop_id"><SelectValue placeholder="Business-wide" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Business-wide</SelectItem>
                                        {shops.map((s) => (
                                            <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="source_reference">Source / Khata Reference</Label>
                                <Input
                                    id="source_reference"
                                    value={data.source_reference}
                                    onChange={(e) => setData('source_reference', e.target.value)}
                                    placeholder="e.g. Baki Khata Page 14"
                                />
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="Notes" icon={FileText}>
                        <textarea
                            rows={3}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Migration notes..."
                            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                        />
                    </ErpSectionCard>
                </div>

                <div className="lg:col-span-4">
                    <div className="sticky top-6">
                        <ErpSectionCard title="Live Financial Preview" description="Signed account convention" icon={ShieldCheck}>
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <dt className="text-muted-foreground">Customer</dt>
                                    <dd className="font-medium">{selectedCustomer?.name || 'Not selected'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-muted-foreground">Type</dt>
                                    <dd className="capitalize">{data.opening_type.replace('_', ' ')}</dd>
                                </div>
                                <div className="flex justify-between border-t pt-3">
                                    <dt className="text-muted-foreground">Net Position Impact</dt>
                                    <dd className={`font-mono font-semibold ${signedPreview > 0 ? 'text-rose-600' : signedPreview < 0 ? 'text-emerald-600' : 'text-blue-600'}`}>
                                        BDT {signedPreview.toLocaleString()}
                                    </dd>
                                </div>
                            </dl>
                            <p className="mt-4 text-xs text-muted-foreground">
                                Positive = customer owes business. Negative = business holds customer advance. Drafts have no financial effect until posted.
                            </p>
                        </ErpSectionCard>
                    </div>
                </div>
            </div>
        </form>
    );
}
