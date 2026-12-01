import { Head, router, useForm } from '@inertiajs/react';
import { Banknote, CheckCircle2, Clock, CreditCard, Plus, Printer, RotateCcw, Search, Wallet } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { ErpFilterBar, ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';

interface PaymentRow {
    id: number;
    payment_number: string;
    payment_date: string;
    payment_purpose: string;
    total_payment_amount: string;
    status: string;
    supplier?: { name: string; supplier_code: string };
}

interface Props {
    payments: { data: PaymentRow[] };
    summary: { total: number; posted_amount: string; draft: number; unapplied_advance: string };
    filters: { search: string; status: string };
    suppliers: Array<{ id: number; name: string; supplier_code: string }>;
    paymentMethods: Array<{ id: number; name: string }>;
    financialAccounts: Array<{ id: number; name: string; current_balance: string }>;
}

export default function SupplierPaymentsIndex({ payments, summary, filters, suppliers, paymentMethods, financialAccounts }: Props) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');

    const form = useForm({
        supplier_id: suppliers[0]?.id ? String(suppliers[0].id) : '',
        payment_method_id: paymentMethods[0]?.id ? String(paymentMethods[0].id) : '',
        financial_account_id: financialAccounts[0]?.id ? String(financialAccounts[0].id) : '',
        amount: '1000',
        payment_purpose: 'advance',
    });

    const applyFilters = (nextSearch = search, nextStatus = status) => {
        router.get('/grocery/suppliers/payments', { search: nextSearch, status: nextStatus }, { preserveState: true, replace: true });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/grocery/suppliers/payments', { onSuccess: () => setOpen(false) });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Suppliers', href: '/grocery/suppliers' }, { title: 'Supplier Payments', href: '/grocery/suppliers/payments' }]}>
            <Head title="Supplier Payments" />
            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title="Supplier Payments"
                    description="Record supplier invoice settlements and advance payments from authorized financial accounts."
                    icon={CreditCard}
                    accent="emerald"
                    meta={
                        <Badge variant="secondary" className="font-mono text-xs">
                            সরবরাহকারী পেমেন্ট
                        </Badge>
                    }
                    actions={
                        <Dialog open={open} onOpenChange={setOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700">
                                    <Plus className="h-4 w-4" /> New Supplier Payment
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>New Supplier Payment</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={submit} className="space-y-3">
                                    <div className="space-y-1">
                                        <Label>Supplier</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.supplier_id}
                                            onChange={(e) => form.setData('supplier_id', e.target.value)}
                                        >
                                            {suppliers.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.supplier_code} — {s.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Payment Method</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.payment_method_id}
                                            onChange={(e) => form.setData('payment_method_id', e.target.value)}
                                        >
                                            {paymentMethods.map((m) => (
                                                <option key={m.id} value={m.id}>
                                                    {m.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Financial Account</Label>
                                        <select
                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                            value={form.data.financial_account_id}
                                            onChange={(e) => form.setData('financial_account_id', e.target.value)}
                                        >
                                            {financialAccounts.map((a) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.name} (৳ {Number(a.current_balance).toFixed(2)})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>Amount (BDT)</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            min="1"
                                            value={form.data.amount}
                                            onChange={(e) => form.setData('amount', e.target.value)}
                                        />
                                    </div>
                                    <Button type="submit" disabled={form.processing} className="w-full">
                                        Save Payment Draft
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    }
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard title="Total Vouchers" value={summary.total} subtitle="All payment vouchers" icon={CreditCard} color="blue" />
                    <StatCard
                        title="Posted Payments"
                        value={`৳ ${Number(summary.posted_amount || 0).toFixed(2)}`}
                        subtitle="Disbursed to suppliers"
                        icon={CheckCircle2}
                        color="emerald"
                    />
                    <StatCard title="Draft Vouchers" value={summary.draft} subtitle="Pending posting" icon={Clock} color="amber" />
                    <StatCard
                        title="Unapplied Advances"
                        value={`৳ ${Number(summary.unapplied_advance || 0).toFixed(2)}`}
                        subtitle="Available credit"
                        icon={Wallet}
                        color="indigo"
                    />
                </div>

                <ErpFilterBar>
                    <div className="flex flex-1 flex-wrap items-center gap-3">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search Voucher #..."
                                className="pl-9"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                            />
                        </div>
                        <select
                            className="h-9 rounded-md border bg-background px-3 text-sm"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                applyFilters(search, e.target.value);
                            }}
                        >
                            <option value="">All Statuses</option>
                            <option value="draft">Draft</option>
                            <option value="posted">Posted</option>
                            <option value="reversed">Reversed</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" onClick={() => applyFilters()}>
                            Filter
                        </Button>
                        {(search || status) && (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-9 w-9"
                                onClick={() => {
                                    setSearch('');
                                    setStatus('');
                                    applyFilters('', '');
                                }}
                                title="Reset filters"
                            >
                                <RotateCcw className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </ErpFilterBar>

                <ErpSectionCard
                    title={`Payment Vouchers (${payments.data.length})`}
                    description="Post draft vouchers or reverse erroneous posted payments safely."
                    icon={Banknote}
                    accent="emerald"
                    contentClassName="p-0"
                >
                    {payments.data.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={CreditCard}
                                title="No supplier payments yet"
                                description="Record supplier invoice settlements or advance payments."
                                action={
                                    <Button size="sm" onClick={() => setOpen(true)}>
                                        <Plus className="mr-1.5 h-4 w-4" /> New Supplier Payment
                                    </Button>
                                }
                            />
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Voucher #</th>
                                        <th className="px-4 py-3 font-medium">Supplier</th>
                                        <th className="px-4 py-3 font-medium">Date</th>
                                        <th className="px-4 py-3 font-medium">Purpose</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Amount</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {payments.data.map((p) => (
                                        <tr key={p.id} className="transition-colors hover:bg-muted/35">
                                            <td className="px-4 py-3 font-mono text-xs font-semibold">{p.payment_number}</td>
                                            <td className="px-4 py-3 font-medium">{p.supplier?.name ?? '-'}</td>
                                            <td className="px-4 py-3 text-muted-foreground">{p.payment_date}</td>
                                            <td className="px-4 py-3 capitalize text-muted-foreground">{p.payment_purpose.replace(/_/g, ' ')}</td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    className={
                                                        p.status === 'posted'
                                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 capitalize'
                                                            : p.status === 'reversed'
                                                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 capitalize'
                                                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 capitalize'
                                                    }
                                                >
                                                    {p.status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                                ৳ {Number(p.total_payment_amount || 0).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right space-x-1">
                                                {p.status === 'draft' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.post(`/grocery/suppliers/payments/${p.id}/post`)}
                                                    >
                                                        Post Payment
                                                    </Button>
                                                )}
                                                {p.status === 'posted' && (
                                                    <>
                                                        <Button type="button" size="sm" variant="ghost" onClick={() => window.print()}>
                                                            <Printer className="mr-1 h-3.5 w-3.5" /> Print
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => router.post(`/grocery/suppliers/payments/${p.id}/reverse`)}
                                                        >
                                                            Reverse
                                                        </Button>
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </ErpSectionCard>
            </div>
        </AppLayout>
    );
}
